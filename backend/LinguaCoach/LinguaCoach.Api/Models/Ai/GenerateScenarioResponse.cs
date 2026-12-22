// quick lil note: this dto file is just the data shape moving in or out of the api.
namespace LinguaCoach.Api.Models.Ai;

// This class represents the clean response returned by our API
// after the AI generates a scenario.
public sealed class GenerateScenarioResponse
{
    public bool IsSimulated { get; set; }

    public string? ModeMessage { get; set; }

    // The title of the generated practice scenario.
    // Example: "Ordering Food at a Restaurant"
    public string Title { get; set; } = string.Empty;

    // A short explanation of what the learner will practice.
    public string Description { get; set; } = string.Empty;

    // The target language of the scenario.
    // Example: "French"
    public string TargetLanguage { get; set; } = string.Empty;

    // The learner level.
    // Example: "A2"
    public string Level { get; set; } = string.Empty;

    // The learner's real-life role in the scenario.
    // Example: "customer", "patient", "guest", "candidate"
    public string LearnerRole { get; set; } = string.Empty;

    // The AI's real-life role in the scenario.
    // Example: "waiter", "pharmacist", "receptionist", "interviewer"
    public string AiRole { get; set; } = string.Empty;

    // A short practice goal. Kept separate from Goals so AI JSON can be clearer.
    public string Goal { get; set; } = string.Empty;

    // Practical goal text saved with the scenario.
    public string Goals { get; set; } = string.Empty;

    // Short learner-facing hints for the roleplay.
    public string Hints { get; set; } = string.Empty;

    // Scenario context that helps the AI infer its role later.
    public string Instructions { get; set; } = string.Empty;

    // The first message that starts the roleplay.
    public string OpeningPrompt { get; set; } = string.Empty;

    // Broad learner intents that Lina should be ready for.
    // This is guidance, not a fixed script.
    public string PossibleIntents { get; set; } = string.Empty;

    // A small vocabulary list suggested by the AI.
    public List<string> SuggestedVocabulary { get; set; } = new();
}
