// quick lil note: this dto file is just the data shape moving in or out of the api.
namespace LinguaCoach.Api.Models.Ai;

// This request lets a learner generate a custom AI practice scenario.
public sealed class GenerateLearnerScenarioRequest
{
    // The learner's active session token.
    public string SessionToken { get; set; } = string.Empty;

    // Target language text from the frontend.
    // Example: "French"
    public string TargetLanguage { get; set; } = string.Empty;

    // CEFR level text from the frontend.
    // Example: "A2"
    public string Level { get; set; } = string.Empty;

    // The learner's idea.
    // Example: "At the pharmacy"
    public string Topic { get; set; } = string.Empty;

    // Optional learner goal.
    // Example: "Ask for medicine for a headache"
    public string? Goal { get; set; }
}
