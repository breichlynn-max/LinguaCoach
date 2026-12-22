// quick lil note: this dto file is just the data shape moving in or out of the api.
// Response DTO for one recent learner session shown in the operator dashboard.
namespace LinguaCoach.Api.Models.Operator;

public class RecentActivityItemResponse
{
    // Practice session shown in the activity feed.
    public Guid SessionId { get; set; }

    // Learner display name.
    public string LearnerFullName { get; set; } = string.Empty;

    // Learner username, useful when full names repeat.
    public string LearnerUsername { get; set; } = string.Empty;

    // Scenario practiced during this session.
    public string ScenarioTitle { get; set; } = string.Empty;

    // Start time of the activity.
    public DateTime StartedAt { get; set; }

    // End time is null while the session is still active.
    public DateTime? EndedAt { get; set; }

    // Score is null until the session has been completed/scored.
    public decimal? OverallScore { get; set; }

    // True when the learner has finished the practice session.
    public bool IsCompleted { get; set; }
}
