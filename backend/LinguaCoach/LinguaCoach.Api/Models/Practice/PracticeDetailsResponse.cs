// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
using LinguaCoach.Domain.Enums;

namespace LinguaCoach.Api.Models.Practice;

// This class represents the full response returned
// when the learner opens one practice session.
public class PracticeDetailsResponse
{
    // This stores the practice session ID.
    public Guid SessionId { get; set; }

    // This stores the learner user ID.
    public Guid UserId { get; set; }

    // This stores the selected scenario ID.
    public Guid ScenarioId { get; set; }

    // This stores the scenario title for display.
    public string ScenarioTitle { get; set; } = string.Empty;

    // This stores the scenario language for voice and display.
    public Language Language { get; set; }

    // This stores the scenario CEFR level for voice and display.
    public CefrLevel CefrLevel { get; set; }

    // This stores when the session started.
    public DateTime StartedAt { get; set; }

    // This stores when the session ended, if it ended.
    public DateTime? EndedAt { get; set; }

    // This stores the overall score, if available.
    public decimal? OverallScore { get; set; }

    // This stores whether the session is completed.
    public bool IsCompleted { get; set; }
}
