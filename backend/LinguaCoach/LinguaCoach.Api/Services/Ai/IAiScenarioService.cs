// quick lil note: ai stuff lives here, including lina replies and the backup path when ollama acts up.
using LinguaCoach.Api.Models.Ai;
using LinguaCoach.Domain.Entities;

namespace LinguaCoach.Api.Services.Ai;

// This interface defines all AI methods used by the backend.
public interface IAiScenarioService
{
    // Generates a new practice scenario.
    Task<GenerateScenarioResponse> GenerateScenarioAsync(
        GenerateScenarioRequest request,
        CancellationToken cancellationToken);

    // Generates an AI reply during a practice conversation.
    Task<PracticeReplyResponse> GeneratePracticeReplyAsync(
        Scenario scenario,
        string learnerMessage,
        IReadOnlyList<Utterance> recentUtterances,
        CancellationToken cancellationToken);

    // Generates a general chatbot reply for the learner.
    Task<ChatbotResponse> GenerateChatbotReplyAsync(
        ChatbotRequest request,
        User learner,
        CancellationToken cancellationToken);
}
