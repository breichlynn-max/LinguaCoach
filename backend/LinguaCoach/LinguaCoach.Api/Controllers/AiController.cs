// quick lil note: this controller catches api calls and sends them to the right backend logic.
using LinguaCoach.Api.Models.Ai;
using LinguaCoach.Api.Services.Ai;
using LinguaCoach.Domain.Entities;
using LinguaCoach.Domain.Enums;
using LinguaCoach.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LinguaCoach.Api.Controllers;

// This controller exposes AI endpoints to Swagger and the frontend.
// Route will be: /api/ai
[ApiController]
[Route("api/ai")]
public sealed class AiController : ControllerBase
{
    private const int MaxActiveCustomPracticeScenariosForLearnerScenario = 7;
    private const string ExistingScenarioMessage =
        "This practice scenario already exists. You can start it from Available Lessons.";
    private const string ScenarioGenerationFallbackFailedMessage =
        "Lina could not generate this right now. Use a starter lesson and try again later.";

    private static readonly string[] BasicScenarioTitleKeywords =
    [
        "restaurant",
        "hotel",
        "pharmacy",
        "medicine"
    ];

    // This service handles the actual AI work.
    private readonly IAiScenarioService _aiScenarioService;

    // This database context lets us save AI-generated scenarios.
    private readonly AppDbContext _context;

    // ASP.NET Core automatically injects both services here.
    public AiController(
        IAiScenarioService aiScenarioService,
        AppDbContext context)
    {
        _aiScenarioService = aiScenarioService;
        _context = context;
    }

    // Endpoint:
    // POST /api/ai/generate-scenario
    // This only generates a scenario preview. It does not save to the database.
    [HttpPost("generate-scenario")]
    public async Task<ActionResult<GenerateScenarioResponse>> GenerateScenario(
        [FromBody] GenerateScenarioRequest request,
        CancellationToken cancellationToken)
    {
        // These checks make the API safer and clearer in Swagger.
        if (string.IsNullOrWhiteSpace(request.TargetLanguage))
        {
            return BadRequest(new { message = "Target language is required." });
        }

        if (string.IsNullOrWhiteSpace(request.Level))
        {
            return BadRequest(new { message = "Level is required." });
        }

        if (string.IsNullOrWhiteSpace(request.Topic))
        {
            return BadRequest(new { message = "Topic is required." });
        }

        try
        {
            // Ask the AI service to generate the scenario.
            var result = await _aiScenarioService.GenerateScenarioAsync(
                request,
                cancellationToken);

            // Return the generated scenario to Swagger/frontend.
            return Ok(result);
        }
        catch (Exception ex)
        {
            // If Ollama fails or returns invalid data, return a clear error.
            return StatusCode(
                StatusCodes.Status500InternalServerError,
                new
                {
                    message = "AI scenario generation failed.",
                    details = ex.Message
                });
        }
    }

    // Endpoint:
    // POST /api/ai/generate-and-save-scenario
    // This generates a scenario with AI and saves it into the scenarios table.
    [HttpPost("generate-and-save-scenario")]
    public async Task<ActionResult<GenerateAndSaveScenarioResponse>> GenerateAndSaveScenario(
        [FromBody] GenerateAndSaveScenarioRequest request,
        CancellationToken cancellationToken)
    {
        // Check admin session token.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest(new { message = "Session token is required." });
        }

        // Check topic.
        if (string.IsNullOrWhiteSpace(request.Topic))
        {
            return BadRequest(new { message = "Topic is required." });
        }

        // Look for a valid active operator/admin session.
        var authSession = await _context.AuthSessions
            .Include(s => s.User)
            .FirstOrDefaultAsync(s =>
                s.SessionToken == request.SessionToken &&
                !s.IsRevoked &&
                s.ExpiresAtUtc > DateTime.UtcNow,
                cancellationToken);

        // If session is invalid or user cannot manage scenarios, reject.
        if (authSession == null ||
            (authSession.User.Role != Role.Operator && authSession.User.Role != Role.Admin))
        {
            return Unauthorized(new { message = "Invalid operator session." });
        }

        try
        {
            // Convert enum values to strings for the AI prompt.
            // Example: Language.French becomes "French".
            var aiRequest = new GenerateScenarioRequest
            {
                TargetLanguage = request.Language.ToString(),
                Level = request.CefrLevel.ToString(),
                Topic = request.Topic,
                Goal = request.Goal
            };

            // Generate the scenario using Ollama.
            var generated = await _aiScenarioService.GenerateScenarioAsync(
                aiRequest,
                cancellationToken);

            var existingScenario = await FindExistingSimilarScenarioAsync(
                request.Language,
                request.CefrLevel,
                generated.Title,
                request.Topic,
                request.Goal,
                cancellationToken);

            if (existingScenario != null)
            {
                return Ok(BuildGeneratedScenarioResponse(
                    existingScenario,
                    generated,
                    ExistingScenarioMessage));
            }

            var scenario = await SaveGeneratedScenarioAsync(
                generated,
                request.Language,
                request.CefrLevel,
                request.Topic,
                request.Goal,
                cancellationToken);

            // Return a clean success response.
            var response = BuildGeneratedScenarioResponse(
                scenario,
                generated,
                "AI scenario generated and saved successfully.");

            return Ok(response);
        }
        catch (Exception ex)
        {
            return StatusCode(
                StatusCodes.Status500InternalServerError,
                new
                {
                    message = "AI scenario generation and saving failed.",
                    details = ex.Message
                });
        }
    }

    // endpoint:
    // POST /api/ai/generate-learner-scenario
    // this lets a learner make a custom practice from a simple idea.
    [HttpPost("generate-learner-scenario")]
    public async Task<ActionResult<GenerateAndSaveScenarioResponse>> GenerateLearnerScenario(
        [FromBody] GenerateLearnerScenarioRequest request,
        CancellationToken cancellationToken)
    {
        // mobile sends both, web still sends body, so we accept either one.
        var sessionToken = FirstNonEmpty(
            request.SessionToken,
            Request.Headers["X-Session-Token"].FirstOrDefault());

        if (string.IsNullOrWhiteSpace(sessionToken))
        {
            return BadRequest(new { message = "Session token is required." });
        }

        if (string.IsNullOrWhiteSpace(request.TargetLanguage))
        {
            return BadRequest(new { message = "Target language is required." });
        }

        if (string.IsNullOrWhiteSpace(request.Level))
        {
            return BadRequest(new { message = "CEFR level is required." });
        }

        if (string.IsNullOrWhiteSpace(request.Topic))
        {
            return BadRequest(new { message = "Topic is required." });
        }

        var authSession = await _context.AuthSessions
            .Include(s => s.User)
            .FirstOrDefaultAsync(s =>
                s.SessionToken == sessionToken &&
                !s.IsRevoked &&
                s.ExpiresAtUtc > DateTime.UtcNow,
                cancellationToken);

        if (authSession == null || authSession.User.Role != Role.Learner)
        {
            return Unauthorized(new { message = "Invalid learner session." });
        }

        // count unique active custom scenarios, not raw sessions.
        // starter lessons are their own thing, so they should not block custom generation.
        var activeScenarioRows = await _context.PracticeSessions
            .Where(session =>
                session.UserId == authSession.UserId &&
                !session.IsCompleted)
            .Select(session => new
            {
                session.ScenarioId,
                session.Scenario.Title
            })
            .Distinct()
            .ToListAsync(cancellationToken);

        var activeCustomPracticeScenarios = activeScenarioRows
            .Where(session => !IsBasicScenarioTitle(session.Title))
            .Select(session => session.ScenarioId)
            .Distinct()
            .Count();

        if (activeCustomPracticeScenarios >= MaxActiveCustomPracticeScenariosForLearnerScenario)
        {
            return StatusCode(
                StatusCodes.Status403Forbidden,
                new
                {
                    message = "You have 7 active custom scenarios. Complete one before creating a new custom scenario.",
                    activeCustomPracticeScenarios,
                    maxActiveCustomPracticeScenarios = MaxActiveCustomPracticeScenariosForLearnerScenario
                });
        }

        if (!TryParseLanguage(request.TargetLanguage, out var language))
        {
            return BadRequest(new { message = "Unsupported target language." });
        }

        if (!TryParseCefrLevel(request.Level, out var cefrLevel))
        {
            return BadRequest(new { message = "Unsupported CEFR level." });
        }

        try
        {
            // ask the ai service first. if ollama is slow or messy, the service returns a fallback.
            var generated = await _aiScenarioService.GenerateScenarioAsync(
                new GenerateScenarioRequest
                {
                    TargetLanguage = language.ToString(),
                    Level = cefrLevel.ToString(),
                    Topic = request.Topic,
                    Goal = request.Goal
                },
                cancellationToken);

            var generatedTitle = string.IsNullOrWhiteSpace(generated.Title)
                ? request.Topic.Trim()
                : generated.Title.Trim();

            // no duplicate lesson spam: same language + level + similar idea reuses the old one.
            var existingScenario = await FindExistingSimilarScenarioAsync(
                language,
                cefrLevel,
                generatedTitle,
                request.Topic,
                request.Goal,
                cancellationToken);

            if (existingScenario != null)
            {
                return Ok(BuildGeneratedScenarioResponse(
                    existingScenario,
                    generated,
                    ExistingScenarioMessage));
            }

            // save the normal or fallback scenario using the same response shape.
            var scenario = await SaveGeneratedScenarioAsync(
                generated,
                language,
                cefrLevel,
                request.Topic,
                request.Goal,
                cancellationToken);

            return Ok(BuildGeneratedScenarioResponse(
                scenario,
                generated,
                "Practice scenario generated and saved successfully."));
        }
        catch (Exception)
        {
            // if even the fallback/save path breaks, keep the learner message friendly.
            return StatusCode(
                StatusCodes.Status503ServiceUnavailable,
                new
                {
                    message = ScenarioGenerationFallbackFailedMessage
                });
        }
    }

    // Endpoint:
    // POST /api/ai/practice-reply
    // This lets the learner send a message and receive an AI roleplay reply.
    [HttpPost("practice-reply")]
    public async Task<ActionResult<PracticeReplyResponse>> PracticeReply(
        [FromBody] PracticeReplyRequest request,
        CancellationToken cancellationToken)
    {
        // Check session token.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest(new { message = "Session token is required." });
        }

        // Check learner message.
        if (string.IsNullOrWhiteSpace(request.LearnerMessage))
        {
            return BadRequest(new { message = "Learner message is required." });
        }

        // Look for a valid active session.
        var authSession = await _context.AuthSessions
            .Include(s => s.User)
            .FirstOrDefaultAsync(s =>
                s.SessionToken == request.SessionToken &&
                !s.IsRevoked &&
                s.ExpiresAtUtc > DateTime.UtcNow,
                cancellationToken);

        // If the token is invalid, reject.
        if (authSession == null)
        {
            return Unauthorized(new { message = "Invalid or expired session token." });
        }

        // Find the scenario.
        var scenario = await _context.Scenarios
            .FirstOrDefaultAsync(s =>
                s.Id == request.ScenarioId &&
                !s.IsArchived,
                cancellationToken);

        // If scenario does not exist, return 404.
        if (scenario == null)
        {
            return NotFound(new { message = "Scenario not found." });
        }

        PracticeSession? practiceSession = null;
        List<Utterance> recentUtterances = new();

        if (request.PracticeSessionId != Guid.Empty)
        {
            practiceSession = await _context.PracticeSessions
                .FirstOrDefaultAsync(session =>
                    session.Id == request.PracticeSessionId &&
                    session.UserId == authSession.UserId &&
                    session.ScenarioId == request.ScenarioId,
                    cancellationToken);

            if (practiceSession == null)
            {
                return BadRequest(new { message = "Practice session does not match this learner and scenario." });
            }

            if (practiceSession.IsCompleted)
            {
                return BadRequest(new { message = "Cannot reply to a completed practice session." });
            }

            if (request.LearnerUtteranceId.HasValue)
            {
                var learnerUtteranceExists = await _context.Utterances.AnyAsync(utterance =>
                    utterance.Id == request.LearnerUtteranceId.Value &&
                    utterance.PracticeSessionId == practiceSession.Id &&
                    utterance.Speaker.ToLower() == "learner",
                    cancellationToken);

                if (!learnerUtteranceExists)
                {
                    return BadRequest(new { message = "Learner turn was not found in this practice session." });
                }
            }

            recentUtterances = await _context.Utterances
                .Where(utterance => utterance.PracticeSessionId == practiceSession.Id)
                .OrderByDescending(utterance => utterance.SequenceNumber)
                .Take(6)
                .ToListAsync(cancellationToken);
        }

        try
        {
            // Ask Ollama to generate the AI reply.
            var result = await _aiScenarioService.GeneratePracticeReplyAsync(
                scenario,
                request.LearnerMessage,
                recentUtterances
                    .OrderBy(utterance => utterance.SequenceNumber)
                    .ToList(),
                cancellationToken);

            if (practiceSession != null)
            {
                result.ReviewCardCreated = await TryCreateCorrectionAndSrsCardAsync(
                    authSession.UserId,
                    practiceSession.Id,
                    request.LearnerUtteranceId,
                    request.LearnerMessage,
                    result,
                    cancellationToken);
                result.ReviewCardAdded = result.ReviewCardCreated;
            }

            return Ok(result);
        }
        catch (Exception ex)
        {
            return StatusCode(
                StatusCodes.Status500InternalServerError,
                new
                {
                    message = "Lina Coach reply generation failed.",
                    details = ex.Message
                });
        }
    }

    // Endpoint:
    // POST /api/ai/chatbot
    // This lets a learner chat with the general LinguaCoach AI coach.
    [HttpPost("chatbot")]
    public async Task<ActionResult<ChatbotResponse>> Chatbot(
        [FromBody] ChatbotRequest request,
        CancellationToken cancellationToken)
    {
        // Check session token.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest(new { message = "Session token is required." });
        }

        // Check learner message.
        if (string.IsNullOrWhiteSpace(request.Message))
        {
            return BadRequest(new { message = "Message is required." });
        }

        // Look for a valid active learner session.
        var authSession = await _context.AuthSessions
            .Include(s => s.User)
            .FirstOrDefaultAsync(s =>
                s.SessionToken == request.SessionToken &&
                !s.IsRevoked &&
                s.ExpiresAtUtc > DateTime.UtcNow,
                cancellationToken);

        if (authSession == null)
        {
            return Unauthorized(new { message = "Invalid or expired session token." });
        }

        if (authSession.User.Role != Role.Learner)
        {
            return Forbid();
        }

        try
        {
            // Ask Ollama llama3 to generate the chatbot reply.
            var result = await _aiScenarioService.GenerateChatbotReplyAsync(
                request,
                authSession.User,
                cancellationToken);

            return Ok(result);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return StatusCode(504, new { message = "Lina took too long to answer. Make sure Ollama is running, then try again." });
        }
        catch (HttpRequestException)
        {
            return StatusCode(503, new { message = "Lina cannot reach or use the configured Ollama model. Check that Ollama is running and the model is installed." });
        }
        catch (InvalidOperationException)
        {
            return StatusCode(502, new { message = "Lina could not produce a usable reply in the learning language. Please try again." });
        }
    }

    private async Task<Scenario> SaveGeneratedScenarioAsync(
        GenerateScenarioResponse generated,
        Language language,
        CefrLevel cefrLevel,
        string fallbackTopic,
        string? requestedGoal,
        CancellationToken cancellationToken)
    {
        // The database has no role columns yet, so we store role metadata in
        // beginner-readable structured text inside the existing fields.
        var generatedTitle = string.IsNullOrWhiteSpace(generated.Title)
            ? fallbackTopic.Trim()
            : generated.Title.Trim();

        var learnerRole = string.IsNullOrWhiteSpace(generated.LearnerRole)
            ? "learner"
            : generated.LearnerRole.Trim();

        var aiRole = string.IsNullOrWhiteSpace(generated.AiRole)
            ? "conversation partner"
            : generated.AiRole.Trim();

        var generatedGoal = FirstNonEmpty(
            requestedGoal,
            generated.Goal,
            generated.Goals,
            generated.Description,
            $"Practice {fallbackTopic.Trim()}");

        var openingPrompt = FirstNonEmpty(
            generated.OpeningPrompt,
            "Hello, how can I help you?");

        var situation = FirstNonEmpty(
            generated.Description,
            generated.Instructions,
            fallbackTopic);

        var possibleIntents = FirstNonEmpty(
            generated.PossibleIntents,
            generated.Hints,
            "ask relevant questions, give details, change direction, confirm, clarify, say yes or no, thank Lina Coach");

        var vocabularyText = generated.SuggestedVocabulary is { Count: > 0 }
            ? string.Join(", ", generated.SuggestedVocabulary)
            : string.Empty;

        var instructionsText = $"""
        TargetLanguage: {language}
        CEFR: {cefrLevel}
        LearnerRole: {learnerRole}
        LinaRole: {aiRole}
        Situation: {situation}
        Goal: {generatedGoal}
        UsefulPhrases: {vocabularyText}
        PossibleIntents: {possibleIntents}
        ConversationRules:
        - Learner should speak in {language}.
        - Lina Coach should reply only in {language}.
        - Lina Coach should stay as {aiRole}.
        - Lina Coach must be the natural other speaker, never the learner.
        - Lina Coach should keep replies short and appropriate for {cefrLevel}.
        - Lina Coach should respond to unexpected but relevant learner input.
        - Lina Coach should not force one fixed conversation path.
        - Lina Coach should provide correction metadata separately, not inside the roleplay reply.
        OpeningPrompt: {openingPrompt}
        """;

        var hintsText = $"""
        LearnerRole: {learnerRole}
        LinaRole: {aiRole}
        PossibleIntents: {possibleIntents}
        Start with: {openingPrompt}
        """;

        var scenario = new Scenario
        {
            Id = Guid.NewGuid(),
            Title = generatedTitle,
            Language = language,
            CefrLevel = cefrLevel,
            Goals = generatedGoal,
            Hints = hintsText,
            Vocabulary = vocabularyText,
            Instructions = instructionsText,
            IsArchived = false,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.Scenarios.Add(scenario);
        await _context.SaveChangesAsync(cancellationToken);

        return scenario;
    }

    private async Task<Scenario?> FindExistingSimilarScenarioAsync(
        Language language,
        CefrLevel cefrLevel,
        string? generatedTitle,
        string requestedTopic,
        string? requestedGoal,
        CancellationToken cancellationToken)
    {
        var requestedTexts = new[]
            {
                generatedTitle,
                requestedTopic,
                requestedGoal
            }
            .Where(text => !string.IsNullOrWhiteSpace(text))
            .Select(text => NormalizeScenarioMatchText(text!))
            .Where(text => !string.IsNullOrWhiteSpace(text))
            .Distinct()
            .ToList();

        if (requestedTexts.Count == 0)
        {
            return null;
        }

        var activeScenarios = await _context.Scenarios
            .Where(scenario =>
                !scenario.IsArchived &&
                scenario.Language == language &&
                scenario.CefrLevel == cefrLevel)
            .OrderBy(scenario => scenario.CreatedAt)
            .ToListAsync(cancellationToken);

        return activeScenarios.FirstOrDefault(scenario =>
        {
            var existingTexts = new[]
                {
                    scenario.Title,
                    scenario.Goals,
                    scenario.Instructions
                }
                .Where(text => !string.IsNullOrWhiteSpace(text))
                .Select(NormalizeScenarioMatchText)
                .Where(text => !string.IsNullOrWhiteSpace(text))
                .ToList();

            return requestedTexts.Any(requestedText =>
                existingTexts.Any(existingText =>
                    AreScenarioTextsSimilar(requestedText, existingText)));
        });
    }

    private static string NormalizeScenarioMatchText(string value)
    {
        var words = value
            .ToLowerInvariant()
            .Select(character => char.IsLetterOrDigit(character) ? character : ' ')
            .ToArray();

        var ignoredWords = new HashSet<string>
        {
            "a", "an", "the", "at", "in", "on", "for", "to", "with",
            "and", "or", "of", "practice", "scenario", "roleplay",
            "role", "play", "lesson", "new", "basic"
        };

        var meaningfulWords = new string(words)
            .Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Where(word => !ignoredWords.Contains(word));

        return string.Join(" ", meaningfulWords);
    }

    private static bool AreScenarioTextsSimilar(string left, string right)
    {
        if (left == right)
        {
            return true;
        }

        if (left.Length >= 5 &&
            right.Length >= 5 &&
            (left.Contains(right) || right.Contains(left)))
        {
            return true;
        }

        var leftWords = left.Split(' ', StringSplitOptions.RemoveEmptyEntries).ToHashSet();
        var rightWords = right.Split(' ', StringSplitOptions.RemoveEmptyEntries).ToHashSet();

        if (leftWords.Count == 0 || rightWords.Count == 0)
        {
            return false;
        }

        var sharedWordCount = leftWords.Intersect(rightWords).Count();
        var smallerWordCount = Math.Min(leftWords.Count, rightWords.Count);

        return smallerWordCount >= 2 &&
               sharedWordCount >= smallerWordCount * 0.75;
    }

    private async Task<bool> TryCreateCorrectionAndSrsCardAsync(
        Guid learnerId,
        Guid practiceSessionId,
        Guid? learnerUtteranceId,
        string learnerMessage,
        PracticeReplyResponse aiReply,
        CancellationToken cancellationToken)
    {
        if (aiReply.IsLanguageWarning ||
            string.IsNullOrWhiteSpace(aiReply.CorrectedLearnerText) ||
            string.IsNullOrWhiteSpace(aiReply.CorrectionNote))
        {
            return false;
        }

        var now = DateTime.UtcNow;
        var sourceText = learnerMessage.Trim();
        var correctedText = aiReply.CorrectedLearnerText.Trim();
        var correctionNote = aiReply.CorrectionNote.Trim();
        var correctionType = NormalizeCorrectionType(aiReply.CorrectionType);

        var existingCorrection = await _context.Corrections
            .FirstOrDefaultAsync(correction =>
                correction.PracticeSessionId == practiceSessionId &&
                correction.SourceText.ToLower() == sourceText.ToLower() &&
                correction.CorrectedText.ToLower() == correctedText.ToLower(),
                cancellationToken);

        if (existingCorrection == null)
        {
            existingCorrection = new Correction
            {
                Id = Guid.NewGuid(),
                PracticeSessionId = practiceSessionId,
                UtteranceId = learnerUtteranceId,
                SourceText = sourceText,
                CorrectedText = correctedText,
                Explanation = correctionNote,
                CorrectionType = correctionType,
                IsApproved = true,
                ApprovalNote = "Auto-generated by Lina Coach during practice.",
                CreatedAt = now,
                ApprovedAt = now
            };

            _context.Corrections.Add(existingCorrection);
        }

        var backText = $"{correctedText}{Environment.NewLine}Tip: {correctionNote}";
        var duplicateCardExists = await _context.SrsCards.AnyAsync(card =>
            card.UserId == learnerId &&
            card.IsActive &&
            card.FrontText.ToLower() == sourceText.ToLower() &&
            card.BackText.ToLower() == backText.ToLower(),
            cancellationToken);

        if (duplicateCardExists)
        {
            await _context.SaveChangesAsync(cancellationToken);
            return false;
        }

        var srsCard = new SrsCard
        {
            Id = Guid.NewGuid(),
            UserId = learnerId,
            CorrectionId = existingCorrection.Id,
            FrontText = sourceText,
            BackText = backText,
            IntervalDays = 1,
            EaseFactor = 2.50m,
            NextReviewAtUtc = now,
            ReviewCount = 0,
            IsActive = true,
            CreatedAt = now,
            UpdatedAt = now
        };

        _context.SrsCards.Add(srsCard);
        await _context.SaveChangesAsync(cancellationToken);

        return true;
    }

    private static GenerateAndSaveScenarioResponse BuildGeneratedScenarioResponse(
        Scenario scenario,
        GenerateScenarioResponse generated,
        string message)
    {
        return new GenerateAndSaveScenarioResponse
        {
            ScenarioId = scenario.Id,
            Message = message,
            Title = scenario.Title,
            LearnerRole = generated.LearnerRole,
            AiRole = generated.AiRole,
            Goal = scenario.Goals,
            Instructions = scenario.Instructions,
            CreatedAt = scenario.CreatedAt
        };
    }

    private static string FirstNonEmpty(params string?[] values)
    {
        foreach (var value in values)
        {
            if (!string.IsNullOrWhiteSpace(value))
            {
                return value.Trim();
            }
        }

        return string.Empty;
    }

    private static string NormalizeCorrectionType(string? correctionType)
    {
        var normalized = correctionType?.Trim().ToLowerInvariant();

        return normalized switch
        {
            "grammar" => "grammar",
            "spelling" => "spelling",
            "accent" => "accent",
            "vocabulary" => "vocabulary",
            "word_order" => "word_order",
            "word order" => "word_order",
            _ => "grammar"
        };
    }

    private static bool IsBasicScenarioTitle(string? title)
    {
        if (string.IsNullOrWhiteSpace(title))
        {
            return false;
        }

        var normalizedTitle = title.Trim().ToLowerInvariant();

        return BasicScenarioTitleKeywords.Any(normalizedTitle.Contains);
    }

    private static bool TryParseLanguage(string value, out Language language)
    {
        if (Enum.TryParse(value.Trim(), ignoreCase: true, out language))
        {
            return true;
        }

        if (int.TryParse(value, out var numericValue) &&
            Enum.IsDefined(typeof(Language), numericValue))
        {
            language = (Language)numericValue;
            return true;
        }

        return false;
    }

    private static bool TryParseCefrLevel(string value, out CefrLevel cefrLevel)
    {
        if (Enum.TryParse(value.Trim(), ignoreCase: true, out cefrLevel))
        {
            return true;
        }

        if (int.TryParse(value, out var numericValue) &&
            Enum.IsDefined(typeof(CefrLevel), numericValue))
        {
            cefrLevel = (CefrLevel)numericValue;
            return true;
        }

        return false;
    }
}
