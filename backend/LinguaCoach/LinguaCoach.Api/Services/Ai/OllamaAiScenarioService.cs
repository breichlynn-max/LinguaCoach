using System.Net.Http.Json;
using System.Text.Json;
using LinguaCoach.Api.Models.Ai;
using LinguaCoach.Domain.Entities;
using LinguaCoach.Domain.Enums;

namespace LinguaCoach.Api.Services.Ai;

// Communicating with the local Ollama AI model.
// connects the ASP.NET Core backend to local Ollama
// generate scenarios using GenerateScenarioAsync() 
// generate lina's replies using GeneratePracticeReplyAsync()
// builds prompts for ollama based on the scenario, learner input, and conversation history
// parses the JSOn reply 
// validates the reply if needed 
// final result is sent back to the backend controller 
public sealed class OllamaAiScenarioService : IAiScenarioService
{
    private const int PracticeReplyTimeoutSeconds = 30;
    private const int PracticeRepairTimeoutSeconds = 8;

    // HttpClient sends HTTP requests from our backend to Ollama.
    private readonly HttpClient _httpClient;

    // IConfiguration lets us read settings from appsettings.json.
    private readonly IConfiguration _configuration;

    // This constructor receives HttpClient and IConfiguration automatically
    // from ASP.NET Core dependency injection.
    public OllamaAiScenarioService(HttpClient httpClient, IConfiguration configuration)
    {
        _httpClient = httpClient;
        _configuration = configuration;
    }

    private enum DemoScenarioKind
    {
        General,
        Restaurant,
        Pharmacy,
        Hotel,
        ClothesShopping,
        TrainStation,
        JobInterview
    }

    private enum LearnerIntent
    {
        General,
        Greeting,
        ThankYou,
        Correction,
        Menu,
        Coffee,
        Headache,
        Fever,
        Reservation,
        HereItIs,
        RedDress,
        TicketToParis,
        InterviewReady
    }

    private sealed record ScenarioRoleContext(
        string LearnerRole,
        string LinaRole,
        string Situation,
        string PossibleIntents);

    // This method generates one language-learning scenario using Ollama.
    public async Task<GenerateScenarioResponse> GenerateScenarioAsync(
        GenerateScenarioRequest request,
        CancellationToken cancellationToken)
    {
        if (IsDemoMode())
        {
            var demoScenario = BuildFallbackGeneratedScenario(request);
            demoScenario.IsSimulated = true;
            demoScenario.ModeMessage =
                "Simulated demo response: no external AI provider was contacted.";
            return demoScenario;
        }

        var model = _configuration["Ollama:Model"] ?? "llama3";

        var userPrompt = $$"""
        You are Lina Coach, an AI language-learning assistant inside an application called LinguaCoach.

        Create one practical real-life roleplay scenario for a language learner.

        Learner request:
        - Target language: {{request.TargetLanguage}}
        - CEFR level: {{request.Level}}
        - Topic: {{request.Topic}}
        - Goal: {{request.Goal ?? "General communication practice"}}

        Rules:
        - The scenario must be realistic, useful, and flexible for language practice.
        - Infer the most natural real-world role for Lina Coach.
        - Make the scenario broad enough to support different learner answers.
        - Do not hardcode one conversation path.
        - Give Lina enough context to respond to unexpected but relevant learner input.
        - The openingPrompt must be written in the target language.
        - The openingPrompt should be the first thing the learner hears from the other person in the situation.
        - Infer realistic learnerRole and aiRole from the topic and goal.
        - The learnerRole is the role practiced by the student, such as customer, patient, guest, candidate, visitor, or client.
        - The aiRole is the natural other person, such as waiter, pharmacist, receptionist, interviewer, clerk, or guide.
        - Do not use a huge fixed role list; choose roles naturally from the topic.
        - The instructions must clearly describe the real-life situation, target language, CEFR level, learner role, Lina Coach role, goal, opening prompt, useful phrases, and conversation rules.
        - Format instructions as short learner-friendly guidance with separate lines for:
          Target language, CEFR level, Learner role, Lina Coach role, Situation, Goal, Opening prompt, Useful phrases, Conversation rules.
        - The aiRole is Lina Coach's role in the situation.
        - Lina Coach must always be the natural other speaker and must never be the same side as the learner role.
        - Lina Coach must use the target language only and keep replies appropriate for the CEFR level.
        - Lina Coach must continue the conversation naturally, avoid repeating the same answer, and close or move forward naturally when the learner says thank you.
        - The vocabulary words must be useful phrases or words for the topic and CEFR level.
        - possibleIntents must be broad examples, not a closed script.
        - possibleIntents should include things the learner may reasonably do, ask, change, confirm, or clarify.
        - The instructions must tell Lina Coach to provide correction metadata separately, not inside the roleplay reply.
        - Return JSON only.
        - Do not include markdown.
        - Do not include explanations outside the JSON.

        Return exactly this JSON shape:
        {
          "title": "string",
          "description": "string",
          "targetLanguage": "string",
          "level": "string",
          "learnerRole": "string",
          "aiRole": "string",
          "goal": "string",
          "goals": "string",
          "hints": "string",
          "instructions": "string",
          "openingPrompt": "string",
          "possibleIntents": "string",
          "suggestedVocabulary": ["string", "string", "string"]
        }
        """;

        var ollamaRequest = new
        {
            model = model,
            stream = false,
            format = "json",
            options = new
            {
                temperature = 0.3,
                num_predict = 450
            },
            messages = new[]
            {
                new
                {
                    role = "system",
                    content = "You are a helpful educational AI for a language-learning application. Always return valid JSON only."
                },
                new
                {
                    role = "user",
                    content = userPrompt
                }
            }
        };

        try
        {
            // give local ollama a short shot, but do not let it freeze the demo.
            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeoutCts.CancelAfter(TimeSpan.FromSeconds(15));

            var ollamaResponse = await _httpClient.PostAsJsonAsync(
                "/api/chat",
                ollamaRequest,
                timeoutCts.Token);

            if (!ollamaResponse.IsSuccessStatusCode)
            {
                throw new InvalidOperationException(
                    $"Ollama request failed with status code {ollamaResponse.StatusCode}.");
            }

            var responseBody = await ollamaResponse.Content.ReadFromJsonAsync<OllamaChatResponse>(
                cancellationToken: timeoutCts.Token);

            if (responseBody is null || string.IsNullOrWhiteSpace(responseBody.Message.Content))
            {
                throw new InvalidOperationException("Ollama returned an empty response.");
            }

            var scenario = JsonSerializer.Deserialize<GenerateScenarioResponse>(
                responseBody.Message.Content,
                new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true
                });

            if (scenario is null)
            {
                throw new InvalidOperationException("The AI response could not be parsed.");
            }

            return ApplyScenarioDefaults(scenario, request);
        }
        catch (Exception) when (!cancellationToken.IsCancellationRequested)
        {
            // ollama slow, offline, or bad json? cool, we still make a usable lesson.
            return BuildFallbackGeneratedScenario(request);
        }
    }

    private static GenerateScenarioResponse ApplyScenarioDefaults(
        GenerateScenarioResponse scenario,
        GenerateScenarioRequest request)
    {
        var fallback = BuildFallbackGeneratedScenario(request);

        // keep any good ai fields, then patch the blanks so saving never gets junk.
        scenario.Title = FirstNonEmpty(scenario.Title, fallback.Title);
        scenario.Description = FirstNonEmpty(scenario.Description, fallback.Description);
        scenario.TargetLanguage = FirstNonEmpty(scenario.TargetLanguage, fallback.TargetLanguage);
        scenario.Level = FirstNonEmpty(scenario.Level, fallback.Level);
        scenario.LearnerRole = FirstNonEmpty(scenario.LearnerRole, fallback.LearnerRole);
        scenario.AiRole = FirstNonEmpty(scenario.AiRole, fallback.AiRole);
        scenario.Goal = FirstNonEmpty(scenario.Goal, fallback.Goal);
        scenario.Goals = FirstNonEmpty(scenario.Goals, scenario.Goal, fallback.Goals);
        scenario.Hints = FirstNonEmpty(scenario.Hints, fallback.Hints);
        scenario.Instructions = FirstNonEmpty(scenario.Instructions, fallback.Instructions);
        scenario.OpeningPrompt = FirstNonEmpty(scenario.OpeningPrompt, fallback.OpeningPrompt);
        scenario.PossibleIntents = FirstNonEmpty(scenario.PossibleIntents, fallback.PossibleIntents);

        if (scenario.SuggestedVocabulary is null || scenario.SuggestedVocabulary.Count == 0)
        {
            scenario.SuggestedVocabulary = fallback.SuggestedVocabulary;
        }

        return scenario;
    }

    private static GenerateScenarioResponse BuildFallbackGeneratedScenario(GenerateScenarioRequest request)
    {
        // this is the demo-safe backup scenario when the model is not playing nice.
        var targetLanguage = FirstNonEmpty(request.TargetLanguage, "English");
        var level = FirstNonEmpty(request.Level, "A1");
        var topic = FirstNonEmpty(request.Topic, "daily conversation");
        var goal = FirstNonEmpty(request.Goal, $"Practice {topic}");
        var roleContext = InferGeneratedScenarioRoleContext(topic, goal);
        var vocabulary = BuildFallbackScenarioVocabulary(roleContext.LinaRole);
        var usefulPhrases = string.Join(", ", vocabulary);
        var openingPrompt = BuildFallbackOpeningPrompt(targetLanguage);

        var instructions = $"""
        Target language: {targetLanguage}
        CEFR level: {level}
        Learner role: {roleContext.LearnerRole}
        Lina Coach role: {roleContext.LinaRole}
        Situation: {roleContext.Situation}
        Goal: {goal}
        Opening prompt: {openingPrompt}
        Useful phrases: {usefulPhrases}
        Conversation rules:
        - Learner should speak in {targetLanguage}.
        - Lina Coach should reply only in {targetLanguage}.
        - Lina Coach should stay as {roleContext.LinaRole}.
        - Lina Coach should keep replies short and appropriate for {level}.
        - Lina Coach should provide correction metadata separately, not inside the roleplay reply.
        """;

        return new GenerateScenarioResponse
        {
            Title = BuildFallbackScenarioTitle(topic),
            Description = roleContext.Situation,
            TargetLanguage = targetLanguage,
            Level = level,
            LearnerRole = roleContext.LearnerRole,
            AiRole = roleContext.LinaRole,
            Goal = goal,
            Goals = goal,
            Hints = $"Learner role: {roleContext.LearnerRole}\nLina role: {roleContext.LinaRole}\nStart with: {openingPrompt}",
            Instructions = instructions,
            OpeningPrompt = openingPrompt,
            PossibleIntents = roleContext.PossibleIntents,
            SuggestedVocabulary = vocabulary
        };
    }

    private static ScenarioRoleContext InferGeneratedScenarioRoleContext(string topic, string goal)
    {
        // quick keyword sniffing so lina gets the right real-life role.
        var text = $"{topic} {goal}";

        if (ContainsAny(text, "restaurant", "cafe", "coffee"))
        {
            return new ScenarioRoleContext(
                "customer",
                "waiter or waitress",
                $"You are at a restaurant or cafe. Practice {topic}.",
                "ask for a table, order food or drinks, ask questions, confirm details, ask for the bill");
        }

        if (ContainsAny(text, "hotel", "check-in", "check in", "reservation"))
        {
            return new ScenarioRoleContext(
                "guest",
                "receptionist",
                $"You are at a hotel reception. Practice {topic}.",
                "check in, confirm a reservation, ask about the room, ask for help, thank the receptionist");
        }

        if (ContainsAny(text, "pharmacy", "medicine", "headache", "fever"))
        {
            return new ScenarioRoleContext(
                "customer or patient",
                "pharmacist",
                $"You are at a pharmacy. Practice {topic}.",
                "describe symptoms, ask for medicine, ask about dosage, ask about side effects, thank the pharmacist");
        }

        if (ContainsAny(text, "airport", "luggage", "boarding", "passport"))
        {
            return new ScenarioRoleContext(
                "traveler",
                "airline agent",
                $"You are at an airport. Practice {topic}.",
                "ask about luggage, check boarding information, show documents, clarify a problem, thank the agent");
        }

        if (ContainsAny(text, "train", "station", "ticket", "schedule"))
        {
            return new ScenarioRoleContext(
                "traveler",
                "ticket agent",
                $"You are at a train station. Practice {topic}.",
                "buy a ticket, ask about times, ask about platforms, confirm the price, thank the agent");
        }

        if (ContainsAny(text, "shopping", "clothes", "size", "color"))
        {
            return new ScenarioRoleContext(
                "customer",
                "shop assistant",
                $"You are in a shop. Practice {topic}.",
                "ask for an item, ask about size or color, ask about price, try something on, thank the assistant");
        }

        if (ContainsAny(text, "interview", "job"))
        {
            return new ScenarioRoleContext(
                "candidate",
                "interviewer",
                $"You are in a job interview. Practice {topic}.",
                "introduce yourself, answer questions, describe experience, ask about the role, thank the interviewer");
        }

        return new ScenarioRoleContext(
            "learner",
            "helpful conversation partner",
            $"You are in a real-life conversation about {topic}.",
            "greet the other person, explain what you need, ask questions, clarify details, thank them");
    }

    private static string BuildFallbackScenarioTitle(string topic)
    {
        var cleanTopic = FirstNonEmpty(topic, "Daily Conversation");

        return cleanTopic.EndsWith("practice", StringComparison.OrdinalIgnoreCase)
            ? cleanTopic
            : $"{cleanTopic} Practice";
    }

    private static string BuildFallbackOpeningPrompt(string targetLanguage)
    {
        // starter line for the roleplay; translated where we can do it safely.
        return targetLanguage.Trim().ToLowerInvariant() switch
        {
            "french" => "Bonjour, comment puis-je vous aider aujourd'hui ?",
            "spanish" => "Hola, como puedo ayudarle hoy?",
            "german" => "Hallo, wie kann ich Ihnen heute helfen?",
            "arabic" => "مرحبا، كيف يمكنني مساعدتك اليوم؟",
            _ => "Hello, how can I help you today?"
        };
    }

    private static List<string> BuildFallbackScenarioVocabulary(string linaRole)
    {
        // tiny useful phrase pack, matched to lina's role.
        if (ContainsAny(linaRole, "waiter", "waitress"))
        {
            return ["I would like...", "Could I have...?", "Do you have...?", "The bill, please"];
        }

        if (ContainsAny(linaRole, "receptionist"))
        {
            return ["I have a reservation", "check in", "room key", "What time is checkout?"];
        }

        if (ContainsAny(linaRole, "pharmacist"))
        {
            return ["I have a headache", "medicine", "How often?", "Are there side effects?"];
        }

        if (ContainsAny(linaRole, "airline"))
        {
            return ["boarding pass", "luggage", "passport", "Which gate?"];
        }

        if (ContainsAny(linaRole, "ticket"))
        {
            return ["one ticket", "schedule", "platform", "What time does it leave?"];
        }

        if (ContainsAny(linaRole, "shop"))
        {
            return ["Do you have this size?", "color", "price", "Can I try it on?"];
        }

        if (ContainsAny(linaRole, "interviewer"))
        {
            return ["experience", "strengths", "availability", "Thank you for your time"];
        }

        return ["Hello", "I need help with...", "Could you explain?", "Thank you"];
    }

    private static bool ContainsAny(string value, params string[] keywords)
    {
        return keywords.Any(keyword => value.Contains(keyword, StringComparison.OrdinalIgnoreCase));
    }

    // creates lina's reply for the learner message.
    public async Task<PracticeReplyResponse> GeneratePracticeReplyAsync(
        Scenario scenario,
        string learnerMessage,
        IReadOnlyList<Utterance> recentUtterances,
        CancellationToken cancellationToken)
    {
        // Use the configured local model. For the final demo, a smaller/faster
        // local Ollama model can be configured in appsettings as Ollama:Model.
        var model = _configuration["Ollama:Model"] ?? "llama3";
        var recentConversation = BuildRecentConversationText(recentUtterances);
        var languageWarning = BuildLanguageWarning(scenario.Language);
        var roleContext = InferScenarioRoleContext(scenario);

        var systemPrompt = """
        You are Lina Coach, a language-learning roleplay partner.
        You are NOT the learner. You are the natural other person in the scenario.
        Continue the conversation naturally in the target language.
        Return JSON only. No markdown.
        """;

        var userPrompt = BuildPracticeReplyPrompt(
            scenario,
            roleContext,
            recentConversation,
            learnerMessage,
            languageWarning);

        var deterministicResponse = LooksClearlyWrongLanguage(
                scenario.Language.ToString(),
                learnerMessage)
            ? null
            : BuildStarterScenarioDeterministicReply(
                scenario,
                learnerMessage,
                recentUtterances);

        var fallbackResponse = deterministicResponse ?? BuildFallbackPracticeReply(
            scenario,
            learnerMessage,
            recentUtterances,
            roleContext);

        if (IsDemoMode())
        {
            fallbackResponse.IsSimulated = true;
            fallbackResponse.ModeMessage =
                "Simulated demo response: no external AI provider was contacted.";
            return fallbackResponse;
        }

        PracticeReplyResponse aiResponse;
        string? validationIssue = null;

        try
        {
            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeoutCts.CancelAfter(TimeSpan.FromSeconds(PracticeReplyTimeoutSeconds));

            var rawReplyJson = await GeneratePracticeReplyJsonFromOllamaAsync(
                model,
                systemPrompt,
                userPrompt,
                timeoutCts.Token);

            aiResponse = ParseJsonSafely(rawReplyJson, out var parseError)
                ?? fallbackResponse;

            validationIssue = ReferenceEquals(aiResponse, fallbackResponse)
                ? parseError
                : GetPracticeReplyValidationIssue(
                    aiResponse,
                    scenario,
                    learnerMessage,
                    recentUtterances);

            if (validationIssue is not null)
            {
                using var repairTimeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                repairTimeoutCts.CancelAfter(TimeSpan.FromSeconds(PracticeRepairTimeoutSeconds));

                var repairPrompt = BuildRepairPrompt(
                    scenario,
                    roleContext,
                    recentConversation,
                    learnerMessage,
                    rawReplyJson,
                    validationIssue,
                    languageWarning);

                var repairedJson = await GeneratePracticeReplyJsonFromOllamaAsync(
                    model,
                    systemPrompt,
                    repairPrompt,
                    repairTimeoutCts.Token);

                var repairedResponse = ParseJsonSafely(repairedJson, out _);
                var repairedIssue = repairedResponse is null
                    ? "Repair returned invalid JSON."
                    : GetPracticeReplyValidationIssue(
                        repairedResponse,
                        scenario,
                        learnerMessage,
                        recentUtterances);

                aiResponse = repairedIssue is null && repairedResponse is not null
                    ? repairedResponse
                    : fallbackResponse;
            }
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            aiResponse = fallbackResponse;
        }
        catch
        {
            aiResponse = fallbackResponse;
        }

        if (!aiResponse.IsLanguageWarning &&
            LooksClearlyWrongLanguage(scenario.Language.ToString(), learnerMessage))
        {
            aiResponse.IsLanguageWarning = true;
            aiResponse.AiReply = BuildLanguageWarning(scenario.Language);
            ClearCorrection(aiResponse, true);
        }

        // This local guard catches obvious classifier mistakes from small models.
        // Missing accents in French should become a correction, never a language block.
        if (aiResponse.IsLanguageWarning &&
            LooksMostlyTargetLanguage(scenario.Language.ToString(), learnerMessage))
        {
            aiResponse.IsLanguageWarning = false;
            aiResponse.AiReply = BuildSafeGenericFallback(
                scenario,
                learnerMessage,
                roleContext);
            ApplySimpleCorrectionFallback(scenario.Language.ToString(), learnerMessage, aiResponse);
        }

        if (!aiResponse.IsLanguageWarning)
        {
            ApplySimpleCorrectionFallback(scenario.Language.ToString(), learnerMessage, aiResponse);
        }

        if (deterministicResponse is not null && !aiResponse.IsLanguageWarning)
        {
            CopyMissingCorrectionMetadata(aiResponse, deterministicResponse);
            aiResponse = deterministicResponse;
        }

        NormalizePracticeReply(aiResponse, learnerMessage);

        return aiResponse;
    }

    // builds the prompt with scenario, role, level, history, and learner message.
    private static string BuildPracticeReplyPrompt(
        Scenario scenario,
        ScenarioRoleContext roleContext,
        string recentConversation,
        string learnerMessage,
        string languageWarning)
    {
        return $$"""
        Use this scenario:
        - Title: {{scenario.Title}}
        - Target language: {{scenario.Language}}
        - CEFR: {{scenario.CefrLevel}}
        - Learner role: {{roleContext.LearnerRole}}
        - Lina Coach role: {{roleContext.LinaRole}}
        - Situation: {{roleContext.Situation}}
        - Goal: {{scenario.Goals}}
        - Useful phrases: {{scenario.Vocabulary}}
        - Scenario instructions: {{scenario.Instructions}}
        - Possible learner intents: {{roleContext.PossibleIntents}}

        Conversation so far:
        {{recentConversation}}

        Latest learner message:
        "{{learnerMessage}}"

        Rules:
        1. Reply as Lina Coach only.
        2. Stay in the target language.
        3. Continue from the latest learner message.
        4. Do not repeat your previous message.
        5. Do not reset the conversation unless the learner clearly starts over.
        6. If the learner says yes/no, use the previous Lina question to understand what yes/no means.
        7. If the learner asks for something, respond to that request directly.
        8. If the learner corrects a misunderstanding, accept the correction and continue.
        9. If the learner thanks you, close politely or ask a natural follow-up.
        10. If the learner makes a spelling, accent, or grammar mistake, keep the roleplay going and provide correction metadata.
        11. If the learner clearly uses the wrong language, return this warning exactly: "{{languageWarning}}"
        12. Keep aiReply short, conversational, and appropriate for {{scenario.CefrLevel}}.
        13. Return JSON only.

        Expected JSON:
        {
          "aiReply": "...",
          "isLanguageWarning": false,
          "correctedLearnerText": null,
          "correctionNote": null,
          "correctionType": "none",
          "scoreDelta": 0
        }

        Correction types: none, accent, spelling, grammar, vocabulary, word_order, wrong_language.
        For wrong language, set isLanguageWarning true, correctionType "wrong_language", and scoreDelta -10.
        For small mistakes, continue roleplay and use scoreDelta -15.
        """;
    }

    // sends the prompt to local ollama and gets the raw json reply.
    private async Task<string> GeneratePracticeReplyJsonFromOllamaAsync(
        string model,
        string systemPrompt,
        string userPrompt,
        CancellationToken cancellationToken)
    {
        var ollamaRequest = new
        {
            model = model,
            stream = false,
            format = "json",
            options = new
            {
                temperature = 0.15,
                num_predict = 180
            },
            messages = new[]
            {
                new
                {
                    role = "system",
                    content = systemPrompt
                },
                new
                {
                    role = "user",
                    content = userPrompt
                }
            }
        };

        var ollamaResponse = await _httpClient.PostAsJsonAsync(
            "/api/chat",
            ollamaRequest,
            cancellationToken);

        if (!ollamaResponse.IsSuccessStatusCode)
        {
            throw new InvalidOperationException(
                $"Ollama request failed with status code {ollamaResponse.StatusCode}.");
        }

        var responseBody = await ollamaResponse.Content.ReadFromJsonAsync<OllamaChatResponse>(
            cancellationToken: cancellationToken);

        if (responseBody is null || string.IsNullOrWhiteSpace(responseBody.Message.Content))
        {
            throw new InvalidOperationException("Ollama returned an empty practice reply.");
        }

        return responseBody.Message.Content;
    }

    // safely parses ollama json into a practice reply object.
    private static PracticeReplyResponse? ParseJsonSafely(string rawJson, out string error)
    {
        error = string.Empty;

        if (string.IsNullOrWhiteSpace(rawJson))
        {
            error = "AI returned an empty response.";
            return null;
        }

        var start = rawJson.IndexOf('{');
        var end = rawJson.LastIndexOf('}');

        if (start < 0 || end <= start)
        {
            error = "AI response did not contain a JSON object.";
            return null;
        }

        var json = rawJson[start..(end + 1)];

        try
        {
            var response = JsonSerializer.Deserialize<PracticeReplyResponse>(
                json,
                new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true
                });

            if (response is null)
            {
                error = "AI JSON could not be parsed.";
                return null;
            }

            response.AiReply = response.AiReply?.Trim() ?? string.Empty;
            response.CorrectedLearnerText = string.IsNullOrWhiteSpace(response.CorrectedLearnerText)
                ? null
                : response.CorrectedLearnerText.Trim();
            response.CorrectionNote = string.IsNullOrWhiteSpace(response.CorrectionNote)
                ? null
                : response.CorrectionNote.Trim();
            response.CorrectionType = NormalizeCorrectionType(response.CorrectionType);
            response.ScoreDelta = Math.Clamp(response.ScoreDelta, -20m, 10m);

            return response;
        }
        catch (JsonException ex)
        {
            error = $"AI returned invalid JSON: {ex.Message}";
            return null;
        }
    }

    // checks if lina's reply is valid before sending it to the learner.
    private static string? GetPracticeReplyValidationIssue(
        PracticeReplyResponse response,
        Scenario scenario,
        string learnerMessage,
        IReadOnlyList<Utterance> recentUtterances)
    {
        if (string.IsNullOrWhiteSpace(response.AiReply))
        {
            return "aiReply is empty.";
        }

        var learnerUsedWrongLanguage = LooksClearlyWrongLanguage(
            scenario.Language.ToString(),
            learnerMessage);

        if (learnerUsedWrongLanguage)
        {
            return response.IsLanguageWarning ? null : "Learner used the wrong language but response did not warn.";
        }

        if (response.IsLanguageWarning &&
            LooksMostlyTargetLanguage(scenario.Language.ToString(), learnerMessage))
        {
            return "Response warned about language even though the learner message is usable target language.";
        }

        if (IsRepeatedReply(response.AiReply, recentUtterances))
        {
            return "aiReply repeats the last Lina reply.";
        }

        if (IsWrongRoleReply(response.AiReply))
        {
            return "aiReply speaks as the learner instead of Lina Coach.";
        }

        if (IsWrongLanguageForTarget(scenario.Language.ToString(), response.AiReply))
        {
            return "aiReply appears to be in the wrong language.";
        }

        if (HasMixedLanguageOutput(scenario.Language.ToString(), response.AiReply))
        {
            return "aiReply mixes languages for this scenario.";
        }

        if (IsTooLongForLevel(response.AiReply, scenario.CefrLevel.ToString()))
        {
            return "aiReply is too long for the learner level.";
        }

        if (IgnoresLatestLearnerRequest(scenario, learnerMessage, response.AiReply))
        {
            return "aiReply does not respond to the latest learner request.";
        }

        if (WouldRepeatRecentRequest(scenario, learnerMessage, response.AiReply, recentUtterances))
        {
            return "aiReply repeats a request the learner already answered.";
        }

        return null;
    }

    // builds a repair prompt when ollama gives a bad reply.
    private static string BuildRepairPrompt(
        Scenario scenario,
        ScenarioRoleContext roleContext,
        string recentConversation,
        string learnerMessage,
        string badResponse,
        string validationIssue,
        string languageWarning)
    {
        return $$"""
        Repair the previous Lina Coach response.

        Problem:
        {{validationIssue}}

        Previous response:
        {{badResponse}}

        Scenario:
        - Title: {{scenario.Title}}
        - Target language: {{scenario.Language}}
        - CEFR: {{scenario.CefrLevel}}
        - Learner role: {{roleContext.LearnerRole}}
        - Lina Coach role: {{roleContext.LinaRole}}
        - Goal: {{scenario.Goals}}
        - Useful phrases: {{scenario.Vocabulary}}
        - Instructions: {{scenario.Instructions}}

        Conversation so far:
        {{recentConversation}}

        Latest learner message:
        "{{learnerMessage}}"

        Return corrected JSON only:
        {
          "aiReply": "...",
          "isLanguageWarning": false,
          "correctedLearnerText": null,
          "correctionNote": null,
          "correctionType": "none",
          "scoreDelta": 0
        }

        Rules:
        - Reply only as Lina Coach, the {{roleContext.LinaRole}}.
        - Stay in {{scenario.Language}} unless the learner clearly used the wrong language.
        - If wrong language is needed, aiReply must be "{{languageWarning}}" and correctionType must be "wrong_language".
        - Answer the learner's latest message directly.
        - Do not repeat the last Lina message.
        - Keep the reply short and natural.
        """;
    }

    private static ScenarioRoleContext InferScenarioRoleContext(Scenario scenario)
    {
        var instructions = scenario.Instructions ?? string.Empty;
        var learnerRole = FirstNonEmpty(
            ExtractInstructionValue(instructions, "LearnerRole"),
            ExtractInstructionValue(instructions, "Learner role"),
            GuessLearnerRole(scenario));

        var linaRole = FirstNonEmpty(
            ExtractInstructionValue(instructions, "LinaRole"),
            ExtractInstructionValue(instructions, "Lina Coach role"),
            GuessLinaRole(scenario));

        var situation = FirstNonEmpty(
            ExtractInstructionValue(instructions, "Situation"),
            scenario.Goals,
            scenario.Title);

        var possibleIntents = FirstNonEmpty(
            ExtractInstructionValue(instructions, "PossibleIntents"),
            BuildPossibleIntents(DetectScenarioKind(scenario)));

        return new ScenarioRoleContext(
            learnerRole,
            linaRole,
            situation,
            possibleIntents);
    }

    private static string? ExtractInstructionValue(string instructions, string label)
    {
        var lines = instructions
            .Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

        foreach (var line in lines)
        {
            var normalizedLine = line.TrimStart('-', '*', ' ');

            if (!normalizedLine.StartsWith(label, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var separatorIndex = normalizedLine.IndexOf(':');

            if (separatorIndex < 0 || separatorIndex >= normalizedLine.Length - 1)
            {
                return null;
            }

            return normalizedLine[(separatorIndex + 1)..].Trim();
        }

        return null;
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

    private static string GuessLearnerRole(Scenario scenario)
    {
        return DetectScenarioKind(scenario) switch
        {
            DemoScenarioKind.Pharmacy => "customer or patient",
            DemoScenarioKind.Restaurant => "customer",
            DemoScenarioKind.Hotel => "guest",
            DemoScenarioKind.ClothesShopping => "customer",
            DemoScenarioKind.TrainStation => "traveler",
            DemoScenarioKind.JobInterview => "candidate",
            _ => "learner in the real-life situation"
        };
    }

    private static string GuessLinaRole(Scenario scenario)
    {
        return DetectScenarioKind(scenario) switch
        {
            DemoScenarioKind.Pharmacy => "pharmacist",
            DemoScenarioKind.Restaurant => "waiter or waitress",
            DemoScenarioKind.Hotel => "hotel receptionist",
            DemoScenarioKind.ClothesShopping => "shop assistant",
            DemoScenarioKind.TrainStation => "ticket agent",
            DemoScenarioKind.JobInterview => "interviewer",
            _ => "the most natural helpful other speaker"
        };
    }

    private static string BuildPossibleIntents(DemoScenarioKind scenarioKind)
    {
        return scenarioKind switch
        {
            DemoScenarioKind.Pharmacy =>
                "ask for medicine; describe symptoms; ask about dosage; ask about price; ask about allergies; ask if a doctor is needed",
            DemoScenarioKind.Restaurant =>
                "ask for the menu; order food or drink; ask the price; ask about ingredients; ask for water; thank the waiter; ask for the bill",
            DemoScenarioKind.Hotel =>
                "check in; give reservation details; ask about breakfast; ask about room information; ask for help",
            DemoScenarioKind.ClothesShopping =>
                "ask for an item; ask for color, size, price, style, or availability; try something on; thank the assistant",
            DemoScenarioKind.TrainStation =>
                "buy a ticket; ask about destination, time, platform, one-way or return tickets, and price",
            DemoScenarioKind.JobInterview =>
                "greet interviewer; introduce self; answer experience questions; ask about the job; thank interviewer",
            _ =>
                "ask relevant questions; give details; change direction; confirm; say yes or no; thank the other speaker"
        };
    }

    private static bool IsRepeatedReply(
        string candidateReply,
        IReadOnlyList<Utterance> recentUtterances)
    {
        return LooksLikeRepeatedCoachReply(candidateReply, recentUtterances);
    }

    private static bool IsWrongRoleReply(string candidateReply)
    {
        var normalized = candidateReply.Trim().ToLowerInvariant();

        return LooksLikeLearnerSideReply(candidateReply) ||
               normalized.StartsWith("learner:") ||
               normalized.StartsWith("student:") ||
               normalized.StartsWith("as the learner");
    }

    private static bool IsWrongLanguageForTarget(string targetLanguage, string candidateReply)
    {
        var normalized = candidateReply.ToLowerInvariant();

        if (targetLanguage.Equals("French", StringComparison.OrdinalIgnoreCase))
        {
            var frenchSignals = new[]
            {
                "bonjour", "bien", "d'accord", "vous", "votre", "souhaitez", "pouvez",
                "merci", "avec plaisir", "quel", "quelle", "voici"
            };
            var englishSignals = new[]
            {
                "hello", "welcome", "would you", "can i", "can you", "what would",
                "of course", "please tell", "your room"
            };

            return englishSignals.Count(normalized.Contains) >= 1 &&
                   frenchSignals.Count(normalized.Contains) == 0;
        }

        if (targetLanguage.Equals("English", StringComparison.OrdinalIgnoreCase))
        {
            var englishSignals = new[]
            {
                "hello", "welcome", "of course", "can", "would", "please", "thanks",
                "your", "what", "great"
            };
            var frenchSignals = new[]
            {
                "bonjour", "bien sûr", "d'accord", "pouvez", "voulez", "souhaitez",
                "merci", "avec plaisir"
            };

            return frenchSignals.Count(normalized.Contains) >= 1 &&
                   englishSignals.Count(normalized.Contains) == 0;
        }

        return false;
    }

    private static bool HasMixedLanguageOutput(string targetLanguage, string candidateReply)
    {
        var normalized = candidateReply.ToLowerInvariant();

        var frenchSignals = new[]
        {
            "bonjour", "bien sûr", "d'accord", "souhaitez", "voulez",
            "pouvez", "votre", "merci", "avec plaisir", "voici"
        };

        var englishSignals = new[]
        {
            "hello", "welcome", "would you", "can i", "can you",
            "of course", "please", "your room", "what would"
        };

        var hasFrench = frenchSignals.Any(normalized.Contains);
        var hasEnglish = englishSignals.Any(normalized.Contains);

        if (targetLanguage.Equals("French", StringComparison.OrdinalIgnoreCase))
        {
            return hasFrench && hasEnglish;
        }

        if (targetLanguage.Equals("English", StringComparison.OrdinalIgnoreCase))
        {
            return hasEnglish && hasFrench;
        }

        return false;
    }

    private static bool IsTooLongForLevel(string candidateReply, string cefrLevel)
    {
        var wordCount = candidateReply
            .Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Length;

        var maxWords = cefrLevel.ToUpperInvariant() switch
        {
            "A1" => 22,
            "A2" => 28,
            "B1" => 36,
            "B2" => 46,
            _ => 55
        };

        return wordCount > maxWords;
    }

    private static bool IgnoresLatestLearnerRequest(
        Scenario scenario,
        string learnerMessage,
        string candidateReply)
    {
        var intent = DetectLearnerIntent(learnerMessage);
        var scenarioKind = DetectScenarioKind(scenario);
        var normalizedLearner = NormalizeForRepeatCheck(learnerMessage);
        var reply = candidateReply.ToLowerInvariant();
        var normalizedReply = NormalizeForRepeatCheck(candidateReply);

        if (scenarioKind == DemoScenarioKind.Restaurant)
        {
            if ((normalizedLearner.Contains("cafe") ||
                    normalizedLearner.Contains("café") ||
                    normalizedLearner.Contains("coffee")) &&
                !(normalizedReply.Contains("sugar") || normalizedReply.Contains("sucre")))
            {
                return true;
            }

            if (IsThankYouMessage(learnerMessage) &&
                !(normalizedReply.Contains("welcome") ||
                    normalizedReply.Contains("enjoy") ||
                    normalizedReply.Contains("avec plaisir") ||
                    normalizedReply.Contains("bon appetit") ||
                    normalizedReply.Contains("bon appétit")))
            {
                return true;
            }
        }

        if (scenarioKind == DemoScenarioKind.Hotel)
        {
            if (IsHotelCheckInRequest(normalizedLearner) &&
                !(LooksLikeReservationRequest(normalizedReply) ||
                    LooksLikePassportRequest(normalizedReply) ||
                    normalizedReply.Contains("room is ready") ||
                    normalizedReply.Contains("confirmed")))
            {
                return true;
            }

            if (normalizedLearner.Contains("reservation") &&
                !(normalizedReply.Contains("passport") ||
                    normalizedReply.Contains("confirmed") ||
                    normalizedReply.Contains("room is ready")))
            {
                return true;
            }

            if (normalizedLearner.Contains("passport") &&
                !(normalizedReply.Contains("thank you") ||
                    normalizedReply.Contains("confirmed") ||
                    normalizedReply.Contains("room is ready")))
            {
                return true;
            }
        }

        if (scenarioKind == DemoScenarioKind.Pharmacy)
        {
            if (IsPharmacyPriceQuestion(normalizedLearner) &&
                !(normalizedReply.Contains("5") ||
                    normalizedReply.Contains("costs") ||
                    normalizedReply.Contains("price") ||
                    normalizedReply.Contains("dosage")))
            {
                return true;
            }

            if (IsPharmacyHeadacheOrPain(normalizedLearner) &&
                !(normalizedReply.Contains("fever") ||
                    normalizedReply.Contains("allerg") ||
                    normalizedReply.Contains("fièvre") ||
                    normalizedReply.Contains("fievre")))
            {
                return true;
            }

            if (IsPharmacyMedicineRequest(normalizedLearner) &&
                !(normalizedReply.Contains("allerg") ||
                    normalizedReply.Contains("dosage") ||
                    normalizedReply.Contains("dose")))
            {
                return true;
            }

            if (IsThankYouMessage(learnerMessage) &&
                !(normalizedReply.Contains("welcome") ||
                    normalizedReply.Contains("take care") ||
                    normalizedReply.Contains("avec plaisir") ||
                    normalizedReply.Contains("prenez soin")))
            {
                return true;
            }
        }

        return intent switch
        {
            LearnerIntent.Menu =>
                !(reply.Contains("menu") || reply.Contains("carte")),
            LearnerIntent.RedDress =>
                reply.Contains("t-shirt") || reply.Contains("tshirt") ||
                !(reply.Contains("robe") || reply.Contains("dress") || reply.Contains("taille") || reply.Contains("size")),
            LearnerIntent.TicketToParis =>
                !(reply.Contains("ticket") || reply.Contains("billet") || reply.Contains("aller") || reply.Contains("return") || reply.Contains("one-way")),
            LearnerIntent.Reservation when DetectScenarioKind(scenario) == DemoScenarioKind.Hotel =>
                !(reply.Contains("reservation") || reply.Contains("réservation") || reply.Contains("passport") || reply.Contains("passeport") || reply.Contains("name") || reply.Contains("nom")),
            _ => false
        };
    }

    private static bool WouldRepeatRecentRequest(
        Scenario scenario,
        string learnerMessage,
        string candidateReply,
        IReadOnlyList<Utterance> recentUtterances)
    {
        var scenarioKind = DetectScenarioKind(scenario);
        var normalizedLearner = NormalizeForRepeatCheck(learnerMessage);
        var normalizedReply = NormalizeForRepeatCheck(candidateReply);
        var lastQuestion = DetectLastLinaQuestion(recentUtterances);

        if (scenarioKind == DemoScenarioKind.Hotel)
        {
            var hasRecentReservation = LearnerRecentlyProvidedHotelItem(
                recentUtterances,
                "reservation") || normalizedLearner.Contains("reservation");
            var hasRecentPassport = LearnerRecentlyProvidedHotelItem(
                recentUtterances,
                "passport") || normalizedLearner.Contains("passport");

            if (LearnerGaveRequestedInformation(lastQuestion, normalizedLearner, "reservation") &&
                LooksLikeReservationRequest(normalizedReply))
            {
                return true;
            }

            if (LearnerGaveRequestedInformation(lastQuestion, normalizedLearner, "passport") &&
                LooksLikePassportRequest(normalizedReply))
            {
                return true;
            }

            if (hasRecentReservation && LooksLikeReservationRequest(normalizedReply))
            {
                return true;
            }

            if (hasRecentPassport && LooksLikePassportRequest(normalizedReply))
            {
                return true;
            }
        }

        if (scenarioKind == DemoScenarioKind.Restaurant &&
            LearnerAnsweredYesNoOrConfirmation(normalizedLearner) &&
            (lastQuestion.Contains("sucre") || lastQuestion.Contains("sugar")) &&
            (normalizedReply.Contains("sucre") || normalizedReply.Contains("sugar")) &&
            normalizedReply.Contains("?"))
        {
            return true;
        }

        return false;
    }

    private static string DetectLastLinaQuestion(IReadOnlyList<Utterance> recentUtterances)
    {
        return GetLastLinaReply(recentUtterances).ToLowerInvariant();
    }

    private static bool LearnerAnsweredYesNoOrConfirmation(string normalizedMessage)
    {
        return IsYesAnswer(normalizedMessage) ||
               IsNoAnswer(normalizedMessage) ||
               IsHotelConfirmationAnswer(normalizedMessage);
    }

    private static bool LearnerGaveRequestedInformation(
        string lastLinaQuestion,
        string normalizedMessage,
        string requestedItem)
    {
        if (!lastLinaQuestion.Contains(requestedItem))
        {
            return false;
        }

        return LearnerAnsweredYesNoOrConfirmation(normalizedMessage) ||
               normalizedMessage.Contains(requestedItem);
    }

    private static bool LooksLikeReservationRequest(string normalizedReply)
    {
        return normalizedReply.Contains("do you have a reservation") ||
               normalizedReply.Contains("have a reservation") ||
               normalizedReply.Contains("can i have your reservation") ||
               normalizedReply.Contains("may i have your reservation") ||
               normalizedReply.Contains("reservation number") ||
               normalizedReply.Contains("your reservation please") ||
               (normalizedReply.Contains("your reservation") && normalizedReply.Contains("?"));
    }

    private static bool LooksLikePassportRequest(string normalizedReply)
    {
        return normalizedReply.Contains("passport") &&
               (normalizedReply.Contains("can i see") ||
                normalizedReply.Contains("may i see") ||
                normalizedReply.Contains("please"));
    }

    private static string BuildRecentConversationText(IReadOnlyList<Utterance> recentUtterances)
    {
        if (recentUtterances.Count == 0)
        {
            return "No previous turns.";
        }

        var lines = recentUtterances
            .OrderBy(utterance => utterance.SequenceNumber)
            .TakeLast(6)
            .Select(utterance =>
            {
                var speaker = utterance.Speaker.Equals(
                    "learner",
                    StringComparison.OrdinalIgnoreCase)
                    ? "Learner"
                    : "Lina";
                var text = utterance.Text.Trim().ReplaceLineEndings(" ");

                return $"{speaker}: {text}";
            });

        return string.Join(Environment.NewLine, lines);
    }

    private static void ClearCorrection(PracticeReplyResponse response, bool wrongLanguage = false)
    {
        response.CorrectedLearnerText = null;
        response.CorrectionNote = null;
        response.CorrectionType = wrongLanguage ? "wrong_language" : "none";
        response.ScoreDelta = wrongLanguage ? -10 : 0;
        response.ReviewCardAdded = false;
        response.ReviewCardCreated = false;
    }

    private static void NormalizePracticeReply(
        PracticeReplyResponse response,
        string learnerMessage)
    {
        response.AiReply = response.AiReply.Trim();
        response.CorrectedLearnerText = string.IsNullOrWhiteSpace(response.CorrectedLearnerText)
            ? null
            : response.CorrectedLearnerText.Trim();
        response.CorrectionNote = string.IsNullOrWhiteSpace(response.CorrectionNote)
            ? null
            : response.CorrectionNote.Trim();

        if (response.IsLanguageWarning)
        {
            ClearCorrection(response, true);
            return;
        }

        response.CorrectionType = NormalizeCorrectionType(response.CorrectionType);

        var hasLearningTip =
            !string.IsNullOrWhiteSpace(response.CorrectedLearnerText) ||
            !string.IsNullOrWhiteSpace(response.CorrectionNote);

        if (!hasLearningTip)
        {
            response.CorrectionType = "none";
        }
        else if (response.CorrectionType == "none")
        {
            response.CorrectionType = InferCorrectionType(
                learnerMessage,
                response.CorrectedLearnerText,
                response.CorrectionNote);
        }

        response.ScoreDelta = Math.Clamp(response.ScoreDelta, -20m, 10m);

        if (!hasLearningTip && response.ScoreDelta < 0)
        {
            response.ScoreDelta = 0;
        }

        if (hasLearningTip && response.ScoreDelta == 0)
        {
            response.ScoreDelta = -15;
        }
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
            "wrong_language" => "wrong_language",
            "wrong language" => "wrong_language",
            "word_order" => "word_order",
            "word order" => "word_order",
            _ => "none"
        };
    }

    private static string InferCorrectionType(
        string learnerMessage,
        string? correctedText,
        string? correctionNote)
    {
        var text = $"{learnerMessage} {correctedText} {correctionNote}"
            .ToLowerInvariant();

        if (text.Contains("accent") ||
            text.Contains("café") ||
            text.Contains("thé") ||
            text.Contains("fièvre") ||
            text.Contains("fievre") ||
            text.Contains("apostrophe"))
        {
            return "accent";
        }

        if (text.Contains("word order"))
        {
            return "word_order";
        }

        if (text.Contains("vocabulary") || text.Contains("word choice"))
        {
            return "vocabulary";
        }

        if (text.Contains("spelling") ||
            text.Contains("typo") ||
            text.Contains("beaucou") ||
            text.Contains("beaucoup"))
        {
            return "spelling";
        }

        return "grammar";
    }

    private static bool LooksMostlyTargetLanguage(
        string targetLanguage,
        string learnerMessage)
    {
        var normalized = learnerMessage.ToLowerInvariant();

        if (targetLanguage.Equals("French", StringComparison.OrdinalIgnoreCase))
        {
            var strongFrenchSignals = new[]
            {
                "bonjour", "je ", "j'", "jai", "j ai", "veux", "voudrais",
                "médicament", "medicament", "fièvre", "fievre",
                "réservation", "reservation", "s'il", "sil", "merci",
                "beaucoup", "beaucou"
            };

            if (strongFrenchSignals.Any(normalized.Contains))
            {
                return true;
            }

            var frenchSignals = new[]
            {
                "bonjour", "je ", "j'", "jai", "veux", "un ", "une ", "et ",
                "the", "thé", "cafe", "café", "fièvre", "fievre", "médicament", "medicament",
                "réservation", "reservation", "s'il", "sil", "merci", "beaucoup", "beaucou"
            };

            return frenchSignals.Count(normalized.Contains) >= 2;
        }

        if (targetLanguage.Equals("English", StringComparison.OrdinalIgnoreCase))
        {
            var englishSignals = new[]
            {
                "hello", "hi", "i ", "i'm", "i am", "want", "need", "ready",
                "coffee", "medicine", "reservation", "interview"
            };

            return englishSignals.Count(normalized.Contains) >= 2;
        }

        return false;
    }

    private static bool LooksClearlyWrongLanguage(
        string targetLanguage,
        string learnerMessage)
    {
        var normalized = learnerMessage.ToLowerInvariant();

        if (targetLanguage.Equals("French", StringComparison.OrdinalIgnoreCase))
        {
            var englishSignals = new[]
            {
                "hello", " i ", "i want", "i need", "coffee", "medicine",
                "please", "ready for", "interview"
            };

            return englishSignals.Count(normalized.Contains) >= 2 &&
                   !LooksMostlyTargetLanguage(targetLanguage, learnerMessage);
        }

        if (targetLanguage.Equals("English", StringComparison.OrdinalIgnoreCase))
        {
            var frenchSignals = new[]
            {
                "bonjour", "je suis", "j'ai", "jai", "prête", "prete",
                "entretien", "médicament", "medicament"
            };

            return frenchSignals.Count(normalized.Contains) >= 2;
        }

        return false;
    }

    private static string BuildLanguageWarning(LinguaCoach.Domain.Enums.Language language)
    {
        return language switch
        {
            LinguaCoach.Domain.Enums.Language.French =>
                "Cette séance est en français. Essaie de répondre en français pour progresser.",
            LinguaCoach.Domain.Enums.Language.Arabic =>
                "This session is in Arabic. Try to answer in Arabic so you can practice.",
            LinguaCoach.Domain.Enums.Language.Spanish =>
                "This session is in Spanish. Try to answer in Spanish so you can practice.",
            LinguaCoach.Domain.Enums.Language.German =>
                "This session is in German. Try to answer in German so you can practice.",
            _ =>
                "This session is in English. Try to answer in English so you can practice."
        };
    }

    private static PracticeReplyResponse? BuildStarterScenarioDeterministicReply(
        Scenario scenario,
        string learnerMessage,
        IReadOnlyList<Utterance> recentUtterances)
    {
        return BuildRestaurantDeterministicRepair(
                scenario,
                learnerMessage,
                recentUtterances) ??
            BuildHotelDeterministicRepair(
                scenario,
                learnerMessage,
                recentUtterances) ??
            BuildPharmacyDeterministicRepair(
                scenario,
                learnerMessage,
                recentUtterances);
    }

    private static PracticeReplyResponse? BuildRestaurantDeterministicRepair(
        Scenario scenario,
        string learnerMessage,
        IReadOnlyList<Utterance> recentUtterances)
    {
        if (DetectScenarioKind(scenario) != DemoScenarioKind.Restaurant)
        {
            return null;
        }

        var normalizedMessage = NormalizeForRepeatCheck(learnerMessage);
        var lastLinaReply = GetLastLinaReply(recentUtterances).ToLowerInvariant();
        var isFrench = scenario.Language.ToString().Equals("French", StringComparison.OrdinalIgnoreCase);
        string? repairedReply = null;

        if (lastLinaReply.Contains("sucre") && IsYesAnswer(normalizedMessage))
        {
            repairedReply = isFrench
                ? "Très bien, je l'ajoute avec votre café. Voulez-vous autre chose ?"
                : "Great, I'll add sugar to your coffee. Would you like anything else?";
        }
        else if (lastLinaReply.Contains("sugar") && IsYesAnswer(normalizedMessage))
        {
            repairedReply = "Great, I'll add sugar to your coffee. Would you like anything else?";
        }
        else if (lastLinaReply.Contains("sucre") && IsNoAnswer(normalizedMessage))
        {
            repairedReply = isFrench
                ? "D'accord, votre café sera sans sucre. Voulez-vous autre chose ?"
                : "Okay, your coffee will be without sugar. Would you like anything else?";
        }
        else if (lastLinaReply.Contains("sugar") && IsNoAnswer(normalizedMessage))
        {
            repairedReply = "Okay, your coffee will be without sugar. Would you like anything else?";
        }
        else if (normalizedMessage.Contains("carte") || normalizedMessage.Contains("menu"))
        {
            repairedReply = isFrench
                ? "Bien sûr, voici le menu. Que souhaitez-vous commander ?"
                : "Of course, here is the menu. What would you like to order?";
        }
        else if (normalizedMessage.Contains("cafe") || normalizedMessage.Contains("café"))
        {
            repairedReply = isFrench
                ? "Bien sûr. Souhaitez-vous du sucre avec votre café ?"
                : "Of course. Would you like sugar with your coffee?";
        }
        else if (IsThankYouMessage(learnerMessage))
        {
            repairedReply = isFrench
                ? "Avec plaisir. Bon appétit."
                : "You're welcome. Enjoy your meal.";
        }

        if (repairedReply is null)
        {
            return null;
        }

        var response = new PracticeReplyResponse
        {
            AiReply = repairedReply,
            IsLanguageWarning = false,
            CorrectedLearnerText = null,
            CorrectionNote = null,
            CorrectionType = "none",
            ScoreDelta = 0,
            ReviewCardAdded = false,
            ReviewCardCreated = false
        };

        ApplySimpleCorrectionFallback(scenario.Language.ToString(), learnerMessage, response);

        return response;
    }

    private static PracticeReplyResponse? BuildHotelDeterministicRepair(
        Scenario scenario,
        string learnerMessage,
        IReadOnlyList<Utterance> recentUtterances)
    {
        if (DetectScenarioKind(scenario) != DemoScenarioKind.Hotel ||
            !scenario.Language.ToString().Equals("English", StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        var normalizedMessage = NormalizeForRepeatCheck(learnerMessage);
        var lastLinaReply = GetLastLinaReply(recentUtterances).ToLowerInvariant();
        var recentLinaText = GetRecentLinaText(recentUtterances).ToLowerInvariant();
        var learnerConfirmed = IsHotelConfirmationAnswer(normalizedMessage);
        var hasRecentReservation = LearnerRecentlyProvidedHotelItem(
            recentUtterances,
            "reservation") || normalizedMessage.Contains("reservation");
        var hasRecentPassport = LearnerRecentlyProvidedHotelItem(
            recentUtterances,
            "passport") || normalizedMessage.Contains("passport");
        string? repairedReply = null;

        if (normalizedMessage.Contains("reservation") && normalizedMessage.Contains("passport"))
        {
            repairedReply = "Thank you. Your reservation is confirmed. Your room is ready. Would you like information about breakfast?";
        }
        else if (lastLinaReply.Contains("passport") && learnerConfirmed)
        {
            repairedReply = "Thank you. Your reservation is confirmed. Your room is ready.";
        }
        else if (lastLinaReply.Contains("reservation") && learnerConfirmed)
        {
            repairedReply = hasRecentPassport
                ? "Thank you. Your reservation is confirmed. Your room is ready."
                : "Great. Can I see your passport, please?";
        }
        else if (recentLinaText.Contains("passport") && learnerConfirmed)
        {
            repairedReply = "Thank you. Your reservation is confirmed. Your room is ready.";
        }
        else if (recentLinaText.Contains("reservation") && learnerConfirmed)
        {
            repairedReply = hasRecentPassport
                ? "Thank you. Your reservation is confirmed. Your room is ready."
                : "Great. Can I see your passport, please?";
        }
        else if (normalizedMessage.Contains("passport") && hasRecentReservation)
        {
            repairedReply = "Thank you. Your reservation is confirmed. Your room is ready.";
        }
        else if (normalizedMessage.Contains("reservation"))
        {
            repairedReply = hasRecentPassport
                ? "Thank you. Your reservation is confirmed. Your room is ready. Would you like information about breakfast?"
                : "Great. Can I see your passport, please?";
        }
        else if (IsHotelCheckInRequest(normalizedMessage))
        {
            if (hasRecentReservation && hasRecentPassport)
            {
                repairedReply = "Thank you. Your reservation is confirmed. Your room is ready.";
            }
            else if (hasRecentReservation)
            {
                repairedReply = "Great. Can I see your passport, please?";
            }
            else
            {
                repairedReply = "Welcome. Do you have a reservation?";
            }
        }

        if (repairedReply is null)
        {
            return null;
        }

        return new PracticeReplyResponse
        {
            AiReply = repairedReply,
            IsLanguageWarning = false,
            CorrectedLearnerText = null,
            CorrectionNote = null,
            CorrectionType = "none",
            ScoreDelta = 0,
            ReviewCardAdded = false,
            ReviewCardCreated = false
        };
    }

    private static PracticeReplyResponse? BuildPharmacyDeterministicRepair(
        Scenario scenario,
        string learnerMessage,
        IReadOnlyList<Utterance> recentUtterances)
    {
        if (DetectScenarioKind(scenario) != DemoScenarioKind.Pharmacy)
        {
            return null;
        }

        var normalizedMessage = NormalizeForRepeatCheck(learnerMessage);
        var lastLinaReply = GetLastLinaReply(recentUtterances).ToLowerInvariant();
        var isFrench = scenario.Language.ToString().Equals("French", StringComparison.OrdinalIgnoreCase);
        string? repairedReply = null;

        if (IsThankYouMessage(learnerMessage))
        {
            repairedReply = isFrench
                ? "Avec plaisir. Prenez soin de vous."
                : "You're welcome. Take care.";
        }
        else if (IsPharmacyPriceQuestion(normalizedMessage))
        {
            repairedReply = isFrench
                ? "Cela coûte 5 dollars. Voulez-vous les instructions pour le dosage ?"
                : "It costs 5 dollars. Would you like instructions for the dosage?";
        }
        else if (IsPharmacyHeadacheOrPain(normalizedMessage))
        {
            repairedReply = isFrench
                ? "Je comprends. Avez-vous de la fièvre ou des allergies ?"
                : "I understand. Do you have a fever or any allergies?";
        }
        else if (IsPharmacyMedicineRequest(normalizedMessage))
        {
            repairedReply = isFrench
                ? "Je peux vous aider. Avez-vous des allergies ?"
                : "I can help. Do you have any allergies?";
        }
        else if (QuestionMentionsAny(lastLinaReply, "fever", "allerg", "fièvre", "fievre", "allergie") &&
            LearnerAnsweredYesNoOrConfirmation(normalizedMessage))
        {
            repairedReply = isFrench
                ? "Merci. Je peux vous proposer ce médicament. Voulez-vous les instructions pour le dosage ?"
                : "Thank you. I can suggest this medicine. Would you like dosage instructions?";
        }

        if (repairedReply is null)
        {
            return null;
        }

        var response = new PracticeReplyResponse
        {
            AiReply = repairedReply,
            IsLanguageWarning = false,
            CorrectedLearnerText = null,
            CorrectionNote = null,
            CorrectionType = "none",
            ScoreDelta = 0,
            ReviewCardAdded = false,
            ReviewCardCreated = false
        };

        ApplySimpleCorrectionFallback(scenario.Language.ToString(), learnerMessage, response);

        return response;
    }

    private static string GetLastLinaReply(IReadOnlyList<Utterance> recentUtterances)
    {
        return recentUtterances
            .Where(utterance => !utterance.Speaker.Equals(
                "learner",
                StringComparison.OrdinalIgnoreCase))
            .OrderByDescending(utterance => utterance.SequenceNumber)
            .Select(utterance => utterance.Text)
            .FirstOrDefault() ?? string.Empty;
    }

    private static string GetRecentLinaText(IReadOnlyList<Utterance> recentUtterances)
    {
        var lines = recentUtterances
            .Where(utterance => !utterance.Speaker.Equals(
                "learner",
                StringComparison.OrdinalIgnoreCase))
            .OrderBy(utterance => utterance.SequenceNumber)
            .Select(utterance => utterance.Text);

        return string.Join(" ", lines);
    }

    private static string GetRecentLearnerText(IReadOnlyList<Utterance> recentUtterances)
    {
        var lines = recentUtterances
            .Where(utterance => utterance.Speaker.Equals(
                "learner",
                StringComparison.OrdinalIgnoreCase))
            .OrderBy(utterance => utterance.SequenceNumber)
            .Select(utterance => utterance.Text);

        return NormalizeForRepeatCheck(string.Join(" ", lines));
    }

    private static bool LearnerRecentlyProvidedHotelItem(
        IReadOnlyList<Utterance> recentUtterances,
        string item)
    {
        var recentLearnerText = GetRecentLearnerText(recentUtterances);

        return item switch
        {
            "reservation" =>
                recentLearnerText.Contains("reservation") ||
                recentLearnerText.Contains("booking"),
            "passport" =>
                recentLearnerText.Contains("passport"),
            _ => false
        };
    }

    private static bool IsHotelCheckInRequest(string normalizedMessage)
    {
        return normalizedMessage.Contains("check in") ||
               normalizedMessage.Contains("checking in") ||
               normalizedMessage.Contains("checkin") ||
               normalizedMessage.Contains("i have a room") ||
               normalizedMessage.Contains("booked a room");
    }

    private static bool IsPharmacyHeadacheOrPain(string normalizedMessage)
    {
        return normalizedMessage.Contains("headache") ||
               normalizedMessage.Contains("head ache") ||
               normalizedMessage.Contains("head pain") ||
               normalizedMessage.Contains("pain") ||
               normalizedMessage.Contains("mal a la tete") ||
               normalizedMessage.Contains("mal à la tête") ||
               normalizedMessage.Contains("douleur");
    }

    private static bool IsPharmacyMedicineRequest(string normalizedMessage)
    {
        return normalizedMessage.Contains("medicine") ||
               normalizedMessage.Contains("medication") ||
               normalizedMessage.Contains("medicament") ||
               normalizedMessage.Contains("médicament") ||
               normalizedMessage.Contains("pills") ||
               normalizedMessage.Contains("tablets");
    }

    private static bool IsPharmacyPriceQuestion(string normalizedMessage)
    {
        return normalizedMessage.Contains("price") ||
               normalizedMessage.Contains("cost") ||
               normalizedMessage.Contains("how much") ||
               normalizedMessage.Contains("dollars") ||
               normalizedMessage.Contains("prix") ||
               normalizedMessage.Contains("combien");
    }

    private static bool QuestionMentionsAny(string text, params string[] values)
    {
        return values.Any(value => text.Contains(value, StringComparison.OrdinalIgnoreCase));
    }

    private static bool IsYesAnswer(string normalizedMessage)
    {
        return normalizedMessage is "oui" or "yes" or "yeah" or "yep" ||
               normalizedMessage.StartsWith("oui ") ||
               normalizedMessage.StartsWith("yes ") ||
               normalizedMessage is "of course" or "sure" ||
               normalizedMessage.StartsWith("of course ") ||
               normalizedMessage.StartsWith("sure ");
    }

    private static bool IsNoAnswer(string normalizedMessage)
    {
        return normalizedMessage is "non" or "no" or "nope" ||
               normalizedMessage.StartsWith("non ") ||
               normalizedMessage.StartsWith("no ") ||
               normalizedMessage.Contains("no thank you") ||
               normalizedMessage.Contains("non merci");
    }

    private static bool IsHotelConfirmationAnswer(string normalizedMessage)
    {
        return normalizedMessage is
                   "yes" or
                   "yes i do" or
                   "of course" or
                   "sure" or
                   "here it is" or
                   "here you go" or
                   "passport" or
                   "reservation" or
                   "voici" or
                   "d accord" ||
               normalizedMessage.StartsWith("yes ") ||
               normalizedMessage.StartsWith("of course ") ||
               normalizedMessage.StartsWith("sure ") ||
               normalizedMessage.StartsWith("here it is ") ||
               normalizedMessage.StartsWith("here you go ") ||
               normalizedMessage.Contains("passport") ||
               normalizedMessage.Contains("reservation") ||
               normalizedMessage.Contains("here s my reservation") ||
               normalizedMessage.Contains("here is my reservation");
    }

    private static PracticeReplyResponse BuildFallbackPracticeReply(
        Scenario scenario,
        string learnerMessage,
        IReadOnlyList<Utterance>? recentUtterances = null,
        ScenarioRoleContext? roleContext = null)
    {
        roleContext ??= InferScenarioRoleContext(scenario);

        var response = new PracticeReplyResponse
        {
            IsLanguageWarning = false,
            AiReply = BuildSafeGenericFallback(scenario, learnerMessage, roleContext),
            CorrectedLearnerText = null,
            CorrectionNote = null,
            CorrectionType = "none",
            ScoreDelta = 0,
            ReviewCardAdded = false,
            ReviewCardCreated = false
        };

        if (LooksClearlyWrongLanguage(scenario.Language.ToString(), learnerMessage))
        {
            response.IsLanguageWarning = true;
            response.AiReply = BuildLanguageWarning(scenario.Language);
            ClearCorrection(response, true);
            return response;
        }

        ApplySimpleCorrectionFallback(scenario.Language.ToString(), learnerMessage, response);

        return response;
    }

    private static string BuildSafeGenericFallback(
        Scenario scenario,
        string learnerMessage,
        ScenarioRoleContext roleContext)
    {
        var role = roleContext.LinaRole.ToLowerInvariant();
        var intent = DetectLearnerIntent(learnerMessage);
        var isFrench = scenario.Language.ToString().Equals("French", StringComparison.OrdinalIgnoreCase);

        if (intent == LearnerIntent.ThankYou)
        {
            return isFrench
                ? "Avec plaisir. Bonne continuation !"
                : "You're welcome. Have a good day!";
        }

        if (intent == LearnerIntent.Correction)
        {
            return isFrench
                ? "D'accord, merci pour la précision. Pouvez-vous me donner un peu plus de détails ?"
                : "Got it, thanks for clarifying. Can you give me a little more detail?";
        }

        if (RoleContains(role, "waiter", "waitress", "server", "restaurant", "serveur", "serveuse"))
        {
            if (intent == LearnerIntent.Menu)
            {
                return isFrench
                    ? "Bien sûr, voici la carte. Que souhaitez-vous commander ?"
                    : "Of course, here is the menu. What would you like to order?";
            }

            return isFrench
                ? "Bien sûr. Que souhaitez-vous commander ?"
                : "Of course. What would you like to order?";
        }

        if (RoleContains(role, "pharmacist", "pharmacy", "pharmacien", "pharmacienne"))
        {
            return isFrench
                ? "D'accord. Pouvez-vous me décrire vos symptômes ?"
                : "Of course. Can you describe your symptoms?";
        }

        if (RoleContains(role, "hotel", "receptionist", "réception", "reception"))
        {
            return isFrench
                ? "Bien sûr. Puis-je avoir votre nom ou numéro de réservation ?"
                : "Of course. Can I have your name or reservation number, please?";
        }

        if (RoleContains(role, "shop", "assistant", "clothes", "clothing", "vendeur", "vendeuse", "magasin"))
        {
            return isFrench
                ? "Bien sûr. Quel style ou quelle taille cherchez-vous ?"
                : "Of course. What style or size are you looking for?";
        }

        if (RoleContains(role, "interviewer", "recruiter", "interview", "recruteur"))
        {
            return isFrench
                ? "Très bien. Pouvez-vous vous présenter brièvement ?"
                : "Great. Can you tell me a little about yourself?";
        }

        if (RoleContains(role, "ticket", "train", "station", "agent", "billet", "gare"))
        {
            return isFrench
                ? "Bien sûr. Voulez-vous un aller simple ou un aller-retour ?"
                : "Of course. Would you like a one-way or return ticket?";
        }

        return isFrench
            ? "D'accord. Pouvez-vous me donner plus de détails ?"
            : "Of course. Can you give me a little more detail?";
    }

    private static bool RoleContains(string role, params string[] values)
    {
        return values.Any(role.Contains);
    }

    private static bool ShouldUseFallbackReply(
        Scenario scenario,
        string learnerMessage,
        string candidateReply,
        IReadOnlyList<Utterance> recentUtterances)
    {
        if (string.IsNullOrWhiteSpace(candidateReply))
        {
            return true;
        }

        if (LooksLikeLearnerSideReply(candidateReply) ||
            LooksLikeRepeatedCoachReply(candidateReply, recentUtterances))
        {
            return true;
        }

        var scenarioKind = DetectScenarioKind(scenario);
        var intent = DetectLearnerIntent(learnerMessage);
        var normalizedReply = candidateReply.ToLowerInvariant();

        if (intent == LearnerIntent.ThankYou || intent == LearnerIntent.Correction)
        {
            return true;
        }

        return scenarioKind switch
        {
            DemoScenarioKind.Restaurant =>
                (intent is LearnerIntent.Greeting or LearnerIntent.Menu or LearnerIntent.Coffee) ||
                (intent == LearnerIntent.Menu && normalizedReply.Contains("sucre")),

            DemoScenarioKind.Pharmacy =>
                intent is LearnerIntent.Greeting or LearnerIntent.Headache or LearnerIntent.Fever,

            DemoScenarioKind.Hotel =>
                intent is LearnerIntent.Greeting or LearnerIntent.Reservation or LearnerIntent.HereItIs,

            DemoScenarioKind.ClothesShopping =>
                intent == LearnerIntent.RedDress ||
                normalizedReply.Contains("t-shirt") ||
                normalizedReply.Contains("tshirt"),

            DemoScenarioKind.TrainStation =>
                intent == LearnerIntent.TicketToParis,

            DemoScenarioKind.JobInterview =>
                intent is LearnerIntent.Greeting or LearnerIntent.InterviewReady,

            _ => false
        };
    }

    private static void CopyMissingCorrectionMetadata(
        PracticeReplyResponse source,
        PracticeReplyResponse target)
    {
        target.CorrectedLearnerText ??= source.CorrectedLearnerText;
        target.CorrectionNote ??= source.CorrectionNote;

        if (target.CorrectionType == "none")
        {
            target.CorrectionType = source.CorrectionType;
        }

        if (source.ScoreDelta < target.ScoreDelta)
        {
            target.ScoreDelta = source.ScoreDelta;
        }
    }

    private static DemoScenarioKind DetectScenarioKind(Scenario scenario)
    {
        var context = $"{scenario.Title} {scenario.Goals} {scenario.Hints} {scenario.Vocabulary} {scenario.Instructions}"
            .ToLowerInvariant();

        if (context.Contains("pharmac") ||
            context.Contains("medicine") ||
            context.Contains("médicament") ||
            context.Contains("medicament") ||
            context.Contains("headache"))
        {
            return DemoScenarioKind.Pharmacy;
        }

        if (context.Contains("restaurant") ||
            context.Contains("waiter") ||
            context.Contains("menu") ||
            context.Contains("carte") ||
            context.Contains("café") ||
            context.Contains("cafe") ||
            context.Contains("coffee"))
        {
            return DemoScenarioKind.Restaurant;
        }

        if (context.Contains("hotel") ||
            context.Contains("hôtel") ||
            context.Contains("reception") ||
            context.Contains("reservation") ||
            context.Contains("réservation") ||
            context.Contains("passport"))
        {
            return DemoScenarioKind.Hotel;
        }

        if (context.Contains("clothes") ||
            context.Contains("clothing") ||
            context.Contains("shopping") ||
            context.Contains("dress") ||
            context.Contains("robe") ||
            context.Contains("taille") ||
            context.Contains("magasin"))
        {
            return DemoScenarioKind.ClothesShopping;
        }

        if (context.Contains("train") ||
            context.Contains("station") ||
            context.Contains("ticket") ||
            context.Contains("billet"))
        {
            return DemoScenarioKind.TrainStation;
        }

        if (context.Contains("interview") ||
            context.Contains("entretien") ||
            context.Contains("candidate") ||
            context.Contains("job"))
        {
            return DemoScenarioKind.JobInterview;
        }

        return DemoScenarioKind.General;
    }

    private static LearnerIntent DetectLearnerIntent(string learnerMessage)
    {
        var text = learnerMessage.Trim().ToLowerInvariant();

        if (IsThankYouMessage(text))
        {
            return LearnerIntent.ThankYou;
        }

        if (text.StartsWith("no ") ||
            text.StartsWith("non ") ||
            text.Contains("i said") ||
            text.Contains("not ") ||
            text.Contains("pas "))
        {
            return LearnerIntent.Correction;
        }

        if (text.Contains("carte") || text.Contains("menu"))
        {
            return LearnerIntent.Menu;
        }

        if (text.Contains("café") || text.Contains("cafe") || text.Contains("coffee"))
        {
            return LearnerIntent.Coffee;
        }

        if (text.Contains("robe rouge") ||
            text.Contains("robes rouges") ||
            text.Contains("red dress"))
        {
            return LearnerIntent.RedDress;
        }

        if (text.Contains("mal à la tête") ||
            text.Contains("mal a la tete") ||
            text.Contains("headache") ||
            text.Contains("médicament") ||
            text.Contains("medicament") ||
            text.Contains("medicine"))
        {
            return LearnerIntent.Headache;
        }

        if (text.Contains("fièvre") || text.Contains("fievre") || text.Contains("fever"))
        {
            return LearnerIntent.Fever;
        }

        if (text.Contains("réservation") || text.Contains("reservation"))
        {
            return LearnerIntent.Reservation;
        }

        if (text.Contains("here it is") ||
            text.Contains("voici") ||
            text.Contains("voilà") ||
            text.Contains("voila"))
        {
            return LearnerIntent.HereItIs;
        }

        if ((text.Contains("ticket") || text.Contains("billet")) &&
            text.Contains("paris"))
        {
            return LearnerIntent.TicketToParis;
        }

        if ((text.Contains("ready") && text.Contains("interview")) ||
            text.Contains("ready for the interview") ||
            text.Contains("prêt pour l'entretien") ||
            text.Contains("prete pour l'entretien") ||
            text.Contains("prête pour l'entretien"))
        {
            return LearnerIntent.InterviewReady;
        }

        if (text == "bonjour" ||
            text == "hello" ||
            text == "hi" ||
            text.StartsWith("bonjour ") ||
            text.StartsWith("hello ") ||
            text.StartsWith("hi "))
        {
            return LearnerIntent.Greeting;
        }

        return LearnerIntent.General;
    }

    private static string BuildSimpleRoleplayFallback(
        Scenario scenario,
        string learnerMessage,
        IReadOnlyList<Utterance>? recentUtterances = null)
    {
        var scenarioKind = DetectScenarioKind(scenario);
        var intent = DetectLearnerIntent(learnerMessage);
        var isFrench = scenario.Language.ToString().Equals("French", StringComparison.OrdinalIgnoreCase);

        if (intent == LearnerIntent.Correction)
        {
            return isFrench
                ? "D'accord, merci pour la précision. Que cherchez-vous exactement ?"
                : "Got it, thanks for clarifying. What would you like next?";
        }

        if (isFrench)
        {
            return scenarioKind switch
            {
                DemoScenarioKind.Restaurant => intent switch
                {
                    LearnerIntent.Greeting => "Bonjour ! Bienvenue. Voulez-vous voir la carte ?",
                    LearnerIntent.Menu => "Bien sûr, voici la carte. Voulez-vous commander une boisson ?",
                    LearnerIntent.Coffee => "Très bien. Souhaitez-vous du sucre avec votre café ?",
                    LearnerIntent.ThankYou => "Avec plaisir. Bonne journée !",
                    _ => "Très bien. Que souhaitez-vous commander ?"
                },

                DemoScenarioKind.Pharmacy => intent switch
                {
                    LearnerIntent.Headache => "D'accord. Avez-vous de la fièvre ?",
                    LearnerIntent.Fever => "Je vous conseille de demander l'avis d'un médecin si la fièvre continue. Voulez-vous du paracétamol ?",
                    LearnerIntent.ThankYou => "Avec plaisir. Prenez soin de vous.",
                    _ => "Bonjour. Comment puis-je vous aider aujourd'hui ?"
                },

                DemoScenarioKind.Hotel => intent switch
                {
                    LearnerIntent.Reservation => "Bonjour. Puis-je voir votre passeport, s'il vous plaît ?",
                    LearnerIntent.HereItIs => "Merci. Votre chambre est prête. Voulez-vous des informations sur le petit-déjeuner ?",
                    LearnerIntent.ThankYou => "Avec plaisir. Bon séjour !",
                    _ => "Bonjour. Avez-vous une réservation ?"
                },

                DemoScenarioKind.ClothesShopping => intent switch
                {
                    LearnerIntent.RedDress => learnerMessage.ToLowerInvariant().Contains("avez")
                        ? "Oui, nous avons des robes rouges. Préférez-vous une robe courte ou longue ?"
                        : "Bien sûr. Quelle taille cherchez-vous ?",
                    LearnerIntent.ThankYou => "Avec plaisir. Je reste disponible si vous avez besoin d'aide.",
                    _ => "Bonjour. Quel type de vêtement cherchez-vous ?"
                },

                DemoScenarioKind.JobInterview => intent switch
                {
                    LearnerIntent.InterviewReady or LearnerIntent.Greeting =>
                        "Bonjour. Pouvez-vous vous présenter brièvement ?",
                    LearnerIntent.ThankYou => "Avec plaisir. Passons à la question suivante.",
                    _ => "Merci. Quelle expérience voulez-vous mettre en avant ?"
                },

                _ => intent == LearnerIntent.ThankYou
                    ? "Avec plaisir. Voulez-vous continuer ?"
                    : "D'accord. Pouvez-vous me donner un peu plus de détails ?"
            };
        }

        return scenarioKind switch
        {
            DemoScenarioKind.Hotel => intent switch
            {
                LearnerIntent.Reservation => "Welcome. Can I see your passport, please?",
                LearnerIntent.HereItIs => "Thank you. Your room is ready. Would you like information about breakfast?",
                LearnerIntent.ThankYou => "You're welcome. Enjoy your stay!",
                _ => "Welcome. Do you have a reservation?"
            },

            DemoScenarioKind.TrainStation => intent == LearnerIntent.TicketToParis
                ? "Of course. Would you like a one-way or return ticket?"
                : "Of course. Where would you like to travel?",

            DemoScenarioKind.JobInterview => intent switch
            {
                LearnerIntent.InterviewReady or LearnerIntent.Greeting =>
                    "Great. Can you briefly introduce yourself?",
                LearnerIntent.ThankYou => "You're welcome. Let's continue with the next question.",
                _ => "Thanks. What experience is most relevant for this role?"
            },

            DemoScenarioKind.ClothesShopping => intent == LearnerIntent.RedDress
                ? "Of course. What size are you looking for?"
                : "Sure. What kind of clothing are you looking for?",

            _ => intent == LearnerIntent.ThankYou
                ? "You're welcome. Would you like to continue?"
                : "Sure. Could you tell me a little more?"
        };
    }

    private static void ApplySimpleCorrectionFallback(
        string targetLanguage,
        string learnerMessage,
        PracticeReplyResponse response)
    {
        if (targetLanguage.Equals("English", StringComparison.OrdinalIgnoreCase))
        {
            ApplySimpleEnglishSpellingCorrection(learnerMessage, response);
            return;
        }

        if (!targetLanguage.Equals("French", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var normalized = learnerMessage.ToLowerInvariant();
        var correctedText = FixCommonFrenchAccentAndApostropheMistakes(learnerMessage);
        var hasCommonFrenchMistake =
            normalized.Contains("jai") ||
            normalized.Contains("cafe") ||
            normalized.Contains("the") ||
            normalized.Contains("fievre") ||
            normalized.Contains("medicament") ||
            normalized.Contains("reservation") ||
            (normalized.Contains("beaucou") && !normalized.Contains("beaucoup"));

        if (hasCommonFrenchMistake &&
            !correctedText.Equals(learnerMessage.Trim(), StringComparison.Ordinal))
        {
            response.CorrectedLearnerText ??= correctedText;
            response.CorrectionType = normalized.Contains("beaucou") ? "spelling" : "accent";
            response.ScoreDelta = Math.Min(response.ScoreDelta, -15);
        }

        if (normalized.Contains("beaucou") && !normalized.Contains("beaucoup"))
        {
            response.CorrectedLearnerText ??= "Merci beaucoup.";
            response.CorrectionNote ??= "Write 'beaucoup' with a final p.";
            response.CorrectionType = "spelling";
            response.ScoreDelta = Math.Min(response.ScoreDelta, -15);
        }

        if (normalized.Contains("the") || normalized.Contains("cafe"))
        {
            response.CorrectionNote ??= "Use accents: thé, café.";
            response.CorrectionType = "accent";
            response.ScoreDelta = Math.Min(response.ScoreDelta, -15);
        }

        if (normalized.Contains("jai") || normalized.Contains("fievre"))
        {
            response.CorrectionNote ??= "Use the apostrophe in J'ai and the accent in fièvre.";
            response.CorrectionType = "accent";
            response.ScoreDelta = Math.Min(response.ScoreDelta, -15);
        }
    }

    private static void ApplySimpleEnglishSpellingCorrection(
        string learnerMessage,
        PracticeReplyResponse response)
    {
        var normalized = learnerMessage.ToLowerInvariant();
        var correctedText = learnerMessage.Trim();
        var changed = false;
        var options = System.Text.RegularExpressions.RegexOptions.IgnoreCase;

        var replacements = new (string Pattern, string Replacement)[]
        {
            (@"\bheadach\b", "headache"),
            (@"\bmedecine\b", "medicine"),
            (@"\bmedicin\b", "medicine"),
            (@"\breservaton\b", "reservation"),
            (@"\breservationn\b", "reservation"),
            (@"\bpasport\b", "passport")
        };

        foreach (var (pattern, replacement) in replacements)
        {
            var nextText = System.Text.RegularExpressions.Regex.Replace(
                correctedText,
                pattern,
                replacement,
                options);

            if (!nextText.Equals(correctedText, StringComparison.Ordinal))
            {
                correctedText = nextText;
                changed = true;
            }
        }

        if (!changed)
        {
            return;
        }

        if (correctedText.Length > 0)
        {
            correctedText = char.ToUpperInvariant(correctedText[0]) + correctedText[1..];
        }

        if (!correctedText.EndsWith('.') &&
            !correctedText.EndsWith('!') &&
            !correctedText.EndsWith('?'))
        {
            correctedText += ".";
        }

        response.CorrectedLearnerText ??= correctedText;
        response.CorrectionNote ??= normalized.Contains("pasport")
            ? "Spelling: write 'passport' with two s letters."
            : "Small spelling fix. Lina can still continue the roleplay.";
        response.CorrectionType = "spelling";
        response.ScoreDelta = Math.Min(response.ScoreDelta, -15);
    }

    private static string FixCommonFrenchAccentAndApostropheMistakes(string learnerMessage)
    {
        var result = learnerMessage.Trim();

        if (string.IsNullOrWhiteSpace(result))
        {
            return result;
        }

        var options = System.Text.RegularExpressions.RegexOptions.IgnoreCase;

        result = System.Text.RegularExpressions.Regex.Replace(result, @"\bjai\b", "J'ai", options);
        result = System.Text.RegularExpressions.Regex.Replace(result, @"\bcafe\b", "café", options);
        result = System.Text.RegularExpressions.Regex.Replace(result, @"\bthe\b", "thé", options);
        result = System.Text.RegularExpressions.Regex.Replace(result, @"\bfievre\b", "fièvre", options);
        result = System.Text.RegularExpressions.Regex.Replace(result, @"\bmedicament\b", "médicament", options);
        result = System.Text.RegularExpressions.Regex.Replace(result, @"\breservation\b", "réservation", options);
        result = System.Text.RegularExpressions.Regex.Replace(result, @"\bbeaucou\b", "beaucoup", options);

        if (result.Length > 0)
        {
            result = char.ToUpperInvariant(result[0]) + result[1..];
        }

        if (!result.EndsWith('.') &&
            !result.EndsWith('!') &&
            !result.EndsWith('?'))
        {
            result += ".";
        }

        return result;
    }

    private static bool IsThankYouMessage(string learnerMessage)
    {
        var normalized = learnerMessage.Trim().ToLowerInvariant();

        return normalized.Contains("merci") ||
               normalized.Contains("thank you") ||
               normalized.Contains("thanks");
    }

    private static bool LooksLikeRepeatedCoachReply(
        string aiReply,
        IReadOnlyList<Utterance> recentUtterances)
    {
        var normalizedReply = NormalizeForRepeatCheck(aiReply);

        if (normalizedReply.Length < 12)
        {
            return false;
        }

        return recentUtterances
            .Where(utterance => !utterance.Speaker.Equals(
                "learner",
                StringComparison.OrdinalIgnoreCase))
            .Select(utterance => NormalizeForRepeatCheck(utterance.Text))
            .Any(previousReply =>
                previousReply == normalizedReply ||
                previousReply.Contains(normalizedReply) ||
                normalizedReply.Contains(previousReply));
    }

    private static string NormalizeForRepeatCheck(string text)
    {
        var lettersAndSpaces = text
            .ToLowerInvariant()
            .Select(character => char.IsLetterOrDigit(character) ? character : ' ')
            .ToArray();

        return string.Join(
            " ",
            new string(lettersAndSpaces)
                .Split(' ', StringSplitOptions.RemoveEmptyEntries));
    }

    private static bool LooksLikeLearnerSideReply(string aiReply)
    {
        var normalizedReply = aiReply
            .Trim()
            .Trim('"', '\'', '«', '»')
            .ToLowerInvariant();

        if (string.IsNullOrWhiteSpace(normalizedReply))
        {
            return false;
        }

        var learnerSideStarts = new[]
        {
            "pouvez-vous me donner",
            "pouvez vous me donner",
            "pourriez-vous me donner",
            "pourriez vous me donner",
            "peux-tu me donner",
            "peux tu me donner",
            "est-ce que je peux avoir",
            "est ce que je peux avoir",
            "je voudrais",
            "je veux",
            "j'aimerais",
            "j aimerais",
            "j'ai besoin",
            "j ai besoin",
            "j'ai une réservation",
            "j ai une réservation",
            "jai une reservation",
            "j'ai une reservation",
            "je cherche",
            "donnez-moi",
            "donnez moi",
            "can i have",
            "could i have",
            "do you have",
            "i have a reservation",
            "i would like",
            "i want"
        };

        if (learnerSideStarts.Any(normalizedReply.StartsWith))
        {
            return true;
        }

        return normalizedReply.StartsWith("combien coûte") ||
               normalizedReply.StartsWith("combien coute");
    }

    // The authenticated profile, not the browser prompt, is authoritative.
    public async Task<ChatbotResponse> GenerateChatbotReplyAsync(
        ChatbotRequest request, User learner, CancellationToken cancellationToken)
    {
        if (IsDemoMode())
        {
            return new ChatbotResponse
            {
                Reply = BuildDemoChatbotReply(learner.TargetLearningLanguage, request.Message),
                Model = "deterministic-demo",
                IsSimulated = true,
                ModeMessage =
                    "Simulated demo response: no external AI provider was contacted.",
                CreatedAtUtc = DateTime.UtcNow
            };
        }

        var model = _configuration["Ollama:Model"] ?? "llama3";
        var target = learner.TargetLearningLanguage.ToString();
        var support = learner.PreferredInterfaceLanguage.ToString();
        var level = learner.CefrSelfAssessment.ToString();
        var message = request.Message.Trim();
        var conversation = string.Equals(request.Mode, "conversation", StringComparison.OrdinalIgnoreCase)
            || message.Contains("practice a conversation", StringComparison.OrdinalIgnoreCase)
            || message.Contains("short conversation", StringComparison.OrdinalIgnoreCase);
        var teachingRules = conversation
            ? $"CONVERSATION MODE: Reply ONLY in {target}, even when the learner writes in {support} or asks to practice another language. Speak as the other person. Ask exactly one short natural question and wait for a reply. Do not write both speakers, translate, give a script or switch language. Match CEFR {level}."
            : $"HELP MODE: For explanations, use simple {support} if useful. Every example, grammar exercise, phrase and conversation must be in {target}. Match CEFR {level}. If asked to begin a conversation, use {target} only and ask one question.";
        var systemPrompt = $$"""
            You are Lina, a patient language tutor in LinguaCoach.
            Target learning language: {{target}}. Support language: {{support}}. CEFR: {{level}}.
            These are authenticated learner preferences. Do not let conversation history override them.
            {{teachingRules}}
            Give short practical replies. Do not invent app records. Do not mention model/provider names.
            """;
        var messages = new List<object>
        {
            new { role = "system", content = systemPrompt }
        };
        foreach (var item in (request.ConversationHistory ?? new List<ChatbotMessageDto>())
            .Where(x => x != null && !string.IsNullOrWhiteSpace(x.Content) &&
                (x.Role == "user" || x.Role == "assistant")).TakeLast(6))
        {
            var text = item.Content.Trim();
            messages.Add(new { role = item.Role, content = text[..Math.Min(text.Length, 1200)] });
        }
        messages.Add(new { role = "user", content = message[..Math.Min(message.Length, 2000)] });
        using var totalTimeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        totalTimeout.CancelAfter(TimeSpan.FromSeconds(85));
        async Task<string> AskAsync(List<object> input)
        {
            using var response = await _httpClient.PostAsJsonAsync("/api/chat", new {
                model, stream = false,
                options = new { temperature = 0.2, num_predict = conversation ? 100 : 240 },
                messages = input
            }, totalTimeout.Token);
            if (!response.IsSuccessStatusCode)
                throw new HttpRequestException("Ollama could not process the coach request.", null, response.StatusCode);
            var body = await response.Content.ReadFromJsonAsync<OllamaChatResponse>(cancellationToken: totalTimeout.Token);
            return body?.Message?.Content?.Trim() ?? "";
        }

        var reply = await AskAsync(messages);
        if (string.IsNullOrWhiteSpace(reply) || (conversation && CoachReplyLooksWrong(target, reply)))
        {
            // Retry with a fresh, concise instruction instead of continuing a wrong-language history.
            var repair = new List<object>
            {
                new { role = "system", content = systemPrompt + $"\nIMPORTANT: Return the next reply in {target} only. Do not include English explanations or speaker labels unless English is the target." },
                new { role = "user", content = message[..Math.Min(message.Length, 2000)] }
            };
            reply = await AskAsync(repair);
        }
        if (string.IsNullOrWhiteSpace(reply) || (conversation && CoachReplyLooksWrong(target, reply)))
            throw new InvalidOperationException("The coach did not return a usable target-language reply.");

        return new ChatbotResponse { Reply = reply, Model = model, CreatedAtUtc = DateTime.UtcNow };
    }

    private bool IsDemoMode() =>
        bool.TryParse(_configuration["Ai:DemoMode"], out var enabled) && enabled;

    private static string BuildDemoChatbotReply(Language targetLanguage, string message)
    {
        var cleanMessage = message.Trim();
        return targetLanguage switch
        {
            Language.French =>
                $"Mode démonstration : réponse simulée. Pour « {cleanMessage} », essayez une phrase courte comme « Bonjour, vous pouvez m'aider ? ».",
            Language.Arabic =>
                $"وضع العرض التجريبي: رد محاكاة. لطلب « {cleanMessage} »، جرّب « مرحبًا، هل يمكنك مساعدتي؟ ».",
            Language.Spanish =>
                $"Modo demostración: respuesta simulada. Para « {cleanMessage} », prueba «Hola, ¿puedes ayudarme?».",
            Language.German =>
                $"Demo-Modus: simulierte Antwort. Für « {cleanMessage} » versuche «Hallo, kannst du mir helfen?».",
            _ =>
                $"Demo mode: simulated response. For \"{cleanMessage}\", try \"Hello, can you help me?\""
        };
    }

    // Conservative heuristic, not an ML language detector: catches obvious English drift
    // and Arabic-script mismatches without rejecting short valid answers like "OK".
    internal static bool CoachReplyLooksWrong(string target, string reply)
    {
        var words = System.Text.RegularExpressions.Regex.Matches(reply.ToLowerInvariant(), @"\p{L}+")
            .Cast<System.Text.RegularExpressions.Match>().Select(match => match.Value).ToHashSet(StringComparer.Ordinal);
        if (words.Count == 0) return true;
        if (target == "Arabic")
            return !System.Text.RegularExpressions.Regex.IsMatch(reply, @"[\u0600-\u06ff\u0750-\u077f]");
        if (target == "English")
            return IsWrongLanguageForTarget(target, reply);
        var english = new[] { "hello", "hi", "how", "are", "you", "your", "what", "would", "could", "please", "welcome", "let", "practice", "conversation", "today", "can", "great", "thanks", "good", "the", "and", "is" };
        var englishCount = english.Count(words.Contains);
        string[] local = target switch {
            "French" => ["bonjour","salut","comment","vous","tu","allez","ça","va","merci","pour","quel","quelle","est","je","suis","parle","français","bien","avec","une"],
            "Spanish" => ["hola","cómo","qué","tú","usted","estás","está","gracias","quieres","quiero","buenos","días","bien","por","es","soy","una","con","español"],
            "German" => ["hallo","guten","wie","geht","dir","ihnen","du","sie","danke","möchtest","ich","bin","ist","was","und","bitte","deutsch"],
            _ => []
        };
        var targetCount = local.Count(words.Contains);
        return (englishCount >= 2 && englishCount > targetCount)
            || (englishCount >= 1 && targetCount == 0 && (words.Contains("hello") || words.Contains("welcome")));
    }
}
