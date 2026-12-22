// quick lil note: this controller catches api calls and sends them to the right backend logic.
using LinguaCoach.Api.Models.Practice;
using LinguaCoach.Domain.Entities;
using LinguaCoach.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Controllers;

// This marks the class as an API controller.
[ApiController]

// This sets the base route to /api/practice
[Route("api/[controller]")]
public class PracticeController : ControllerBase
{
    // This private field stores the database context.
    private readonly AppDbContext _context;

    // This constructor receives the database context automatically.
    public PracticeController(AppDbContext context)
    {
        // Save the injected database context in the private field.
        _context = context;
    }

    // This endpoint starts a tracked practice session.
    // Route: POST /api/practice/start
    [HttpPost("start")]
    public async Task<ActionResult<StartPracticeResponse>> Start(StartPracticeRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Check that the scenario ID was provided.
        if (request.ScenarioId == Guid.Empty)
        {
            return BadRequest("Scenario ID is required.");
        }

        // Look for an active session that matches the token.
        var authSession = await _context.AuthSessions
            .Include(s => s.User)
            .FirstOrDefaultAsync(s =>
                s.SessionToken == request.SessionToken &&
                !s.IsRevoked &&
                s.ExpiresAtUtc > DateTime.UtcNow);

        // If no valid learner session is found, return Unauthorized.
        if (authSession == null)
        {
            return Unauthorized("Invalid or expired session token.");
        }

        // Look for the selected scenario.
        var scenario = await _context.Scenarios.FirstOrDefaultAsync(s =>
            s.Id == request.ScenarioId && !s.IsArchived);

        // If the scenario does not exist or is archived, return BadRequest.
        if (scenario == null)
        {
            return BadRequest("Scenario not found or archived.");
        }

        // Keep at most one unfinished session for this learner and scenario.
        // Older unfinished duplicates can happen during demos if the app is
        // refreshed or a request is repeated, so we close them before moving on.
        var incompleteSessions = await _context.PracticeSessions
            .Include(p => p.Utterances)
            .Include(p => p.Corrections)
            .Where(p =>
                p.UserId == authSession.UserId &&
                p.ScenarioId == scenario.Id &&
                !p.IsCompleted)
            .OrderByDescending(p => p.StartedAt)
            .ToListAsync();

        if (incompleteSessions.Count > 0 && !request.ForceNewAttempt)
        {
            var existingPracticeSession = incompleteSessions[0];
            var olderDuplicates = incompleteSessions.Skip(1).ToList();

            if (olderDuplicates.Count > 0)
            {
                CloseIncompleteSessions(olderDuplicates);
                await _context.SaveChangesAsync();
            }

            var existingResponse = new StartPracticeResponse
            {
                SessionId = existingPracticeSession.Id,
                ScenarioId = existingPracticeSession.ScenarioId,
                Message = "Existing practice session resumed successfully.",
                StartedAt = existingPracticeSession.StartedAt
            };

            return Ok(existingResponse);
        }

        if (incompleteSessions.Count > 0 && request.ForceNewAttempt)
        {
            // A forced fresh attempt should not leave the previous attempt
            // active in the operator portal. Close it first, then create a new
            // in-progress session below.
            CloseIncompleteSessions(incompleteSessions);
            await _context.SaveChangesAsync();
        }

        // Create a new tracked practice session.
        var practiceSession = new PracticeSession
        {
            // Generate a unique ID for the session.
            Id = Guid.NewGuid(),

            // Link the session to the authenticated learner.
            UserId = authSession.UserId,

            // Link the session to the selected scenario.
            ScenarioId = scenario.Id,

            // Store when the session started.
            StartedAt = DateTime.UtcNow,

            // The session has not ended yet.
            EndedAt = null,

            // No overall score exists yet.
            OverallScore = null,

            // The session is not completed at the start.
            IsCompleted = false
        };

        // Add the new practice session to EF Core tracking.
        _context.PracticeSessions.Add(practiceSession);

        // Save the new practice session into the database.
        await _context.SaveChangesAsync();

        // Build the response returned to the client.
        var response = new StartPracticeResponse
        {
            // Return the created session ID.
            SessionId = practiceSession.Id,

            // Return the selected scenario ID.
            ScenarioId = practiceSession.ScenarioId,

            // Return a start message.
            Message = "Practice session started successfully.",

            // Return the session start time.
            StartedAt = practiceSession.StartedAt
        };

        // Return HTTP 200 OK with the response.
        return Ok(response);
    }

    // This endpoint returns the learner's practice history.
    // Route: POST /api/practice/history
    [HttpPost("history")]
    public async Task<ActionResult<IEnumerable<PracticeHistoryItemResponse>>> History(PracticeHistoryRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Look for an active session that matches the token.
        var authSession = await _context.AuthSessions
            .FirstOrDefaultAsync(s =>
                s.SessionToken == request.SessionToken &&
                !s.IsRevoked &&
                s.ExpiresAtUtc > DateTime.UtcNow);

        // If no valid learner session is found, return Unauthorized.
        if (authSession == null)
        {
            return Unauthorized("Invalid or expired session token.");
        }

        // Query the learner's practice sessions from newest to oldest.
        var sessions = await _context.PracticeSessions
            .Include(p => p.Scenario)
            .Include(p => p.Utterances)
            .Include(p => p.Corrections)
            .Where(p => p.UserId == authSession.UserId)
            .OrderByDescending(p => p.StartedAt)
            .ToListAsync();

        var scoreWasComputed = false;

        foreach (var session in sessions.Where(session => session.IsCompleted))
        {
            var calculatedScore = CalculateOverallScore(session);

            if (session.OverallScore != calculatedScore)
            {
                session.OverallScore = calculatedScore;
                scoreWasComputed = true;
            }
        }

        if (scoreWasComputed)
        {
            await _context.SaveChangesAsync();
        }

        var history = sessions.Select(p => new PracticeHistoryItemResponse
            {
                // Return the practice session ID.
                SessionId = p.Id,

                // Return the scenario ID.
                ScenarioId = p.ScenarioId,

                // Return the scenario title.
                ScenarioTitle = p.Scenario.Title,

                // Return the session start time.
                StartedAt = p.StartedAt,

                // Return the session end time.
                EndedAt = p.EndedAt,

                // Return the overall score.
                OverallScore = p.OverallScore,

                // Return whether the session is completed.
                IsCompleted = p.IsCompleted
            })
            .ToList();

        // Return HTTP 200 OK with the learner's practice history.
        return Ok(history);
    }
    // This endpoint returns the details of one practice session.
    // Route: POST /api/practice/details
    [HttpPost("details")]
    public async Task<ActionResult<PracticeDetailsResponse>> Details(PracticeDetailsRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Check that the practice session ID was provided.
        if (request.SessionId == Guid.Empty)
        {
            return BadRequest("Practice session ID is required.");
        }

        // Look for an active auth session that matches the token.
        var authSession = await _context.AuthSessions.FirstOrDefaultAsync(s =>
            s.SessionToken == request.SessionToken &&
            !s.IsRevoked &&
            s.ExpiresAtUtc > DateTime.UtcNow);

        // If no valid auth session is found, return Unauthorized.
        if (authSession == null)
        {
            return Unauthorized("Invalid or expired session token.");
        }

        // Look for the requested practice session,
        // but only if it belongs to the authenticated learner.
        var practiceSession = await _context.PracticeSessions
            .Include(p => p.Scenario)
            .Include(p => p.Utterances)
            .Include(p => p.Corrections)
            .FirstOrDefaultAsync(p =>
                p.Id == request.SessionId &&
                p.UserId == authSession.UserId);

        // If the session was not found, return 404 Not Found.
        if (practiceSession == null)
        {
            return NotFound("Practice session not found.");
        }

        if (practiceSession.IsCompleted)
        {
            var calculatedScore = CalculateOverallScore(practiceSession);

            if (practiceSession.OverallScore != calculatedScore)
            {
                practiceSession.OverallScore = calculatedScore;
                await _context.SaveChangesAsync();
            }
        }

        // Convert the session entity into a response model.
        var response = new PracticeDetailsResponse
        {
            // Return the practice session ID.
            SessionId = practiceSession.Id,

            // Return the learner user ID.
            UserId = practiceSession.UserId,

            // Return the selected scenario ID.
            ScenarioId = practiceSession.ScenarioId,

            // Return the scenario title.
            ScenarioTitle = practiceSession.Scenario.Title,

            // Return the scenario language.
            Language = practiceSession.Scenario.Language,

            // Return the scenario CEFR level.
            CefrLevel = practiceSession.Scenario.CefrLevel,

            // Return when the session started.
            StartedAt = practiceSession.StartedAt,

            // Return when the session ended.
            EndedAt = practiceSession.EndedAt,

            // Return the overall score.
            OverallScore = practiceSession.OverallScore,

            // Return whether the session is completed.
            IsCompleted = practiceSession.IsCompleted
        };

        // Return HTTP 200 OK with the practice session details.
        return Ok(response);
    }
    // This endpoint completes a tracked practice session.
    // Route: POST /api/practice/complete
    [HttpPost("complete")]
    public async Task<ActionResult<CompletePracticeResponse>> Complete(CompletePracticeRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Check that the practice session ID was provided.
        if (request.SessionId == Guid.Empty)
        {
            return BadRequest("Practice session ID is required.");
        }

        // Look for an active auth session that matches the token.
        var authSession = await _context.AuthSessions.FirstOrDefaultAsync(s =>
            s.SessionToken == request.SessionToken &&
            !s.IsRevoked &&
            s.ExpiresAtUtc > DateTime.UtcNow);

        // If no valid auth session is found, return Unauthorized.
        if (authSession == null)
        {
            return Unauthorized("Invalid or expired session token.");
        }

        // Look for the requested practice session,
        // but only if it belongs to the authenticated learner.
        var practiceSession = await _context.PracticeSessions
            .Include(p => p.Utterances)
            .Include(p => p.Corrections)
            .FirstOrDefaultAsync(p =>
                p.Id == request.SessionId &&
                p.UserId == authSession.UserId);

        // If the practice session was not found, return 404 Not Found.
        if (practiceSession == null)
        {
            return NotFound("Practice session not found.");
        }

        // If the session is already completed, return BadRequest.
        if (practiceSession.IsCompleted)
        {
            return BadRequest("Practice session is already completed.");
        }

        // Set the end time to the current UTC date/time.
        practiceSession.EndedAt = DateTime.UtcNow;

        // Mark the session as completed.
        practiceSession.IsCompleted = true;

        // Use one clear scoring rule for every completed practice session.
        practiceSession.OverallScore = CalculateOverallScore(practiceSession);

        // Save the updated session to the database.
        await _context.SaveChangesAsync();

        // Build the response returned to the client.
        var response = new CompletePracticeResponse
        {
            // Return the completed session ID.
            SessionId = practiceSession.Id,

            // Return the end time.
            EndedAt = practiceSession.EndedAt.Value,

            // Return the saved score.
            OverallScore = practiceSession.OverallScore,

            // Return the completed status.
            IsCompleted = practiceSession.IsCompleted,

            // Return a success message.
            Message = "Practice session completed successfully."
        };

        // Return HTTP 200 OK with the response.
        return Ok(response);
    }
    // This endpoint saves one utterance inside a practice session.
    // 1. Is the session token valid?
    //2. Is the learner logged in?
    //3. Does the practice session exist?
    //4. Does this session belong to this learner?
    //5. What scenario is linked to this session?
    // The learner message becomes part of the transcript.
    [HttpPost("submit-turn")]
    public async Task<ActionResult<SubmitTurnResponse>> SubmitTurn(SubmitTurnRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Check that the practice session ID was provided.
        if (request.SessionId == Guid.Empty)
        {
            return BadRequest("Practice session ID is required.");
        }

        // Check that the speaker was provided.
        if (string.IsNullOrWhiteSpace(request.Speaker))
        {
            return BadRequest("Speaker is required.");
        }

        // Check that the text was provided.
        if (string.IsNullOrWhiteSpace(request.Text))
        {
            return BadRequest("Text is required.");
        }

        // Look for an active auth session that matches the token.
        var authSession = await _context.AuthSessions.FirstOrDefaultAsync(s =>
            s.SessionToken == request.SessionToken &&
            !s.IsRevoked &&
            s.ExpiresAtUtc > DateTime.UtcNow);

        // If no valid auth session is found, return Unauthorized.
        if (authSession == null)
        {
            return Unauthorized("Invalid or expired session token.");
        }

        // Look for the requested practice session,
        // but only if it belongs to the authenticated learner.
        var practiceSession = await _context.PracticeSessions.FirstOrDefaultAsync(p =>
            p.Id == request.SessionId &&
            p.UserId == authSession.UserId);

        // If the practice session was not found, return 404.
        if (practiceSession == null)
        {
            return NotFound("Practice session not found.");
        }

        // If the session is already completed, do not allow more turns.
        if (practiceSession.IsCompleted)
        {
            return BadRequest("Cannot add turns to a completed practice session.");
        }

        // Find the current highest sequence number in this session.
        var lastSequenceNumber = await _context.Utterances
            .Where(u => u.PracticeSessionId == request.SessionId)
            .Select(u => (int?)u.SequenceNumber)
            .MaxAsync() ?? 0;

        // Create the new utterance.
        var utterance = new Utterance
        {
            // Generate a unique ID for the utterance.
            Id = Guid.NewGuid(),

            // Link the utterance to the practice session.
            PracticeSessionId = request.SessionId,

            // Save the speaker.
            Speaker = request.Speaker.Trim(),

            // Save the utterance text.
            Text = request.Text.Trim(),

            // Set the next sequence number.
            SequenceNumber = lastSequenceNumber + 1,

            // Save the creation time.
            CreatedAt = DateTime.UtcNow
        };

        // Add the utterance to EF Core tracking.
        _context.Utterances.Add(utterance);

        // Save the utterance into the database.
        await _context.SaveChangesAsync();

        // Build the response.
        var response = new SubmitTurnResponse
        {
            // Return the utterance ID.
            UtteranceId = utterance.Id,

            // Return the session ID.
            SessionId = utterance.PracticeSessionId,

            // Return the saved sequence number.
            SequenceNumber = utterance.SequenceNumber,

            // Return a success message.
            Message = "Turn submitted successfully.",

            // Return the creation time.
            CreatedAt = utterance.CreatedAt
        };

        // Return HTTP 200 OK with the response.
        return Ok(response);
    }
    // This endpoint returns all utterances of one practice session.
    // Route: POST /api/practice/transcript
    [HttpPost("transcript")]
    public async Task<ActionResult<IEnumerable<TranscriptItemResponse>>> Transcript(TranscriptRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Check that the practice session ID was provided.
        if (request.SessionId == Guid.Empty)
        {
            return BadRequest("Practice session ID is required.");
        }

        // Look for an active auth session that matches the token.
        var authSession = await _context.AuthSessions.FirstOrDefaultAsync(s =>
            s.SessionToken == request.SessionToken &&
            !s.IsRevoked &&
            s.ExpiresAtUtc > DateTime.UtcNow);

        // If no valid auth session is found, return Unauthorized.
        if (authSession == null)
        {
            return Unauthorized("Invalid or expired session token.");
        }

        // Make sure the practice session belongs to the authenticated learner.
        var practiceSessionExists = await _context.PracticeSessions.AnyAsync(p =>
            p.Id == request.SessionId &&
            p.UserId == authSession.UserId);

        // If the session does not exist for this learner, return 404.
        if (!practiceSessionExists)
        {
            return NotFound("Practice session not found.");
        }

        // Query all utterances of the session ordered by sequence number.
        var transcript = await _context.Utterances
            .Where(u => u.PracticeSessionId == request.SessionId)
            .OrderBy(u => u.SequenceNumber)
            .Select(u => new TranscriptItemResponse
            {
                // Return the utterance ID.
                UtteranceId = u.Id,

                // Return the speaker.
                Speaker = u.Speaker,

                // Return the text.
                Text = u.Text,

                // Return the order inside the session.
                SequenceNumber = u.SequenceNumber,

                // Return the creation time.
                CreatedAt = u.CreatedAt
            })
            .ToListAsync();

        // Return HTTP 200 OK with the transcript.
        return Ok(transcript);
    }
    // This endpoint creates a correction for a practice session.
    // Route: POST /api/practice/create-correction
    [HttpPost("create-correction")]
    public async Task<ActionResult<CreateCorrectionResponse>> CreateCorrection(CreateCorrectionRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Check that the practice session ID was provided.
        if (request.SessionId == Guid.Empty)
        {
            return BadRequest("Practice session ID is required.");
        }

        // Check that the source text was provided.
        if (string.IsNullOrWhiteSpace(request.SourceText))
        {
            return BadRequest("Source text is required.");
        }

        // Check that the corrected text was provided.
        if (string.IsNullOrWhiteSpace(request.CorrectedText))
        {
            return BadRequest("Corrected text is required.");
        }

        // Check that the explanation was provided.
        if (string.IsNullOrWhiteSpace(request.Explanation))
        {
            return BadRequest("Explanation is required.");
        }

        // Check that the correction type was provided.
        if (string.IsNullOrWhiteSpace(request.CorrectionType))
        {
            return BadRequest("Correction type is required.");
        }

        // Look for an active auth session that matches the token.
        var authSession = await _context.AuthSessions.FirstOrDefaultAsync(s =>
            s.SessionToken == request.SessionToken &&
            !s.IsRevoked &&
            s.ExpiresAtUtc > DateTime.UtcNow);

        // If no valid auth session is found, return Unauthorized.
        if (authSession == null)
        {
            return Unauthorized("Invalid or expired session token.");
        }

        // Make sure the practice session belongs to the authenticated learner.
        var practiceSessionExists = await _context.PracticeSessions.AnyAsync(p =>
            p.Id == request.SessionId &&
            p.UserId == authSession.UserId);

        // If the session does not exist for this learner, return 404.
        if (!practiceSessionExists)
        {
            return NotFound("Practice session not found.");
        }

        // If an utterance ID was provided, make sure it belongs to this session.
        if (request.UtteranceId.HasValue)
        {
            var utteranceExists = await _context.Utterances.AnyAsync(u =>
                u.Id == request.UtteranceId.Value &&
                u.PracticeSessionId == request.SessionId);

            if (!utteranceExists)
            {
                return BadRequest("Utterance not found in the given practice session.");
            }
        }

        // Create the correction entity.
        var correction = new Correction
        {
            // Generate a unique ID.
            Id = Guid.NewGuid(),

            // Link to the practice session.
            PracticeSessionId = request.SessionId,

            // Optionally link to an utterance.
            UtteranceId = request.UtteranceId,

            // Save the original text.
            SourceText = request.SourceText.Trim(),

            // Save the corrected text.
            CorrectedText = request.CorrectedText.Trim(),

            // Save the explanation.
            Explanation = request.Explanation.Trim(),

            // Save the correction type.
            CorrectionType = request.CorrectionType.Trim(),

            // New corrections are not approved by default.
            IsApproved = false,

            // No approval note yet.
            ApprovalNote = null,

            // Save the creation date/time.
            CreatedAt = DateTime.UtcNow,

            // Not approved yet.
            ApprovedAt = null
        };

        // Add the correction to EF Core tracking.
        _context.Corrections.Add(correction);

        // Save it to the database.
        await _context.SaveChangesAsync();

        // Build the response.
        var response = new CreateCorrectionResponse
        {
            CorrectionId = correction.Id,
            SessionId = correction.PracticeSessionId,
            Message = "Correction created successfully.",
            CreatedAt = correction.CreatedAt
        };

        // Return HTTP 200 OK with the response.
        return Ok(response);
    }
    // This endpoint returns all corrections of one practice session.
    // Route: POST /api/practice/corrections
    [HttpPost("corrections")]
    public async Task<ActionResult<IEnumerable<SessionCorrectionItemResponse>>> Corrections(SessionCorrectionsRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Check that the practice session ID was provided.
        if (request.SessionId == Guid.Empty)
        {
            return BadRequest("Practice session ID is required.");
        }

        // Look for an active auth session that matches the token.
        var authSession = await _context.AuthSessions.FirstOrDefaultAsync(s =>
            s.SessionToken == request.SessionToken &&
            !s.IsRevoked &&
            s.ExpiresAtUtc > DateTime.UtcNow);

        // If no valid auth session is found, return Unauthorized.
        if (authSession == null)
        {
            return Unauthorized("Invalid or expired session token.");
        }

        // Make sure the practice session belongs to the authenticated learner.
        var practiceSessionExists = await _context.PracticeSessions.AnyAsync(p =>
            p.Id == request.SessionId &&
            p.UserId == authSession.UserId);

        // If the session does not exist for this learner, return 404.
        if (!practiceSessionExists)
        {
            return NotFound("Practice session not found.");
        }

        // Query the corrections ordered by creation time.
        var corrections = await _context.Corrections
            .Where(c => c.PracticeSessionId == request.SessionId)
            .OrderBy(c => c.CreatedAt)
            .Select(c => new SessionCorrectionItemResponse
            {
                CorrectionId = c.Id,
                UtteranceId = c.UtteranceId,
                SourceText = c.SourceText,
                CorrectedText = c.CorrectedText,
                Explanation = c.Explanation,
                CorrectionType = c.CorrectionType,
                IsApproved = c.IsApproved,
                ApprovalNote = c.ApprovalNote,
                CreatedAt = c.CreatedAt,
                ApprovedAt = c.ApprovedAt
            })
            .ToListAsync();

        // Return HTTP 200 OK with the corrections.
        return Ok(corrections);
    }

    private static decimal CalculateOverallScore(PracticeSession practiceSession)
    {
        var learnerTurnCount = practiceSession.Utterances.Count(utterance =>
            utterance.Speaker.Equals("learner", StringComparison.OrdinalIgnoreCase));

        if (learnerTurnCount == 0)
        {
            return 0;
        }

        var languageWarningCount = practiceSession.Utterances.Count(utterance =>
            !utterance.Speaker.Equals("learner", StringComparison.OrdinalIgnoreCase) &&
            IsLanguageWarningText(utterance.Text));

        var correctionCount = practiceSession.Corrections.Count;
        var score = 100 - (correctionCount * 15) - (languageWarningCount * 10);

        return Math.Clamp(score, 50, 100);
    }

    private static void CloseIncompleteSessions(IEnumerable<PracticeSession> sessions)
    {
        var now = DateTime.UtcNow;

        foreach (var session in sessions)
        {
            if (session.IsCompleted)
            {
                continue;
            }

            session.EndedAt = now;
            session.IsCompleted = true;
            session.OverallScore = CalculateOverallScore(session);
        }
    }

    private static bool IsLanguageWarningText(string text)
    {
        var normalized = text.ToLowerInvariant();

        return normalized.Contains("try to answer in") ||
               normalized.Contains("this session is in") ||
               normalized.Contains("cette séance est en français") ||
               normalized.Contains("cette seance est en francais") ||
               normalized.Contains("répondre en français") ||
               normalized.Contains("repondre en francais");
    }
}
