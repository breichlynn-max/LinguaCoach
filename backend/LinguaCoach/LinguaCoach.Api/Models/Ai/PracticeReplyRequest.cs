// quick lil note: this dto file is just the data shape moving in or out of the api.
namespace LinguaCoach.Api.Models.Ai;

// This request is used when the learner sends a message
// during a practice conversation and needs an AI reply.
public sealed class PracticeReplyRequest
{
    // The learner session token.
    // This proves the learner is logged in.
    public string SessionToken { get; set; } = string.Empty;

    // The scenario being practiced.
    // Example: Restaurant scenario ID.
    public Guid ScenarioId { get; set; }

    // The learner's message.
    // Example: "Bonjour, je voudrais une table pour deux personnes."
    public string LearnerMessage { get; set; } = string.Empty;

    // Optional tracked practice session. When present, the backend can save
    // AI corrections as review cards for this learner.
    public Guid PracticeSessionId { get; set; }

    // Optional learner utterance created just before the AI reply.
    public Guid? LearnerUtteranceId { get; set; }
}
