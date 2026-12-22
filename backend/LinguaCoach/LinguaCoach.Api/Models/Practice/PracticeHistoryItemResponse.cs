// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Practice;

// This class represents one item in the learner's practice history list.
public class PracticeHistoryItemResponse
{
    // This stores the practice session ID.
    public Guid SessionId { get; set; }

    // This stores the scenario ID used in the session.
    public Guid ScenarioId { get; set; }

    // This stores the scenario title for display.
    public string ScenarioTitle { get; set; } = string.Empty;

    // This stores when the session started.
    public DateTime StartedAt { get; set; }

    // This stores when the session ended, if it ended.
    public DateTime? EndedAt { get; set; }

    // This stores the overall score, if available.
    public decimal? OverallScore { get; set; }

    // This tells whether the session is completed.
    public bool IsCompleted { get; set; }
}