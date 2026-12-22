// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Operator;

// This class represents one session item returned in the operator session list.
public class OperatorSessionListItemResponse
{
    // This stores the session ID.
    public Guid SessionId { get; set; }

    // This stores the learner user ID.
    public Guid UserId { get; set; }

    // This stores the learner full name.
    public string LearnerFullName { get; set; } = string.Empty;

    // This stores the learner username.
    public string LearnerUsername { get; set; } = string.Empty;

    // This stores the scenario ID.
    public Guid ScenarioId { get; set; }

    // This stores the scenario title.
    public string ScenarioTitle { get; set; } = string.Empty;

    // This stores when the session started.
    public DateTime StartedAt { get; set; }

    // This stores when the session ended.
    public DateTime? EndedAt { get; set; }

    // This stores the overall score.
    public decimal? OverallScore { get; set; }

    // This tells whether the session is completed.
    public bool IsCompleted { get; set; }
}