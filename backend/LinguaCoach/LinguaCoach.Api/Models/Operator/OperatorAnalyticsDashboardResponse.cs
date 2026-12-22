// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Operator;

// This class represents the analytics dashboard response.
public class OperatorAnalyticsDashboardResponse
{
    // This stores the total number of practice sessions.
    public int TotalSessions { get; set; }

    // This stores the number of completed practice sessions.
    public int CompletedSessions { get; set; }

    // This stores the number of sessions still in progress.
    public int InProgressSessions { get; set; }

    // This stores the number of distinct learners
    // who have at least one practice session.
    public int ActiveLearners { get; set; }

    // This stores the average score across scored sessions.
    public decimal? AverageScore { get; set; }

    // This stores the total number of scenarios.
    public int TotalScenarios { get; set; }

    // This stores the number of active (not archived) scenarios.
    public int ActiveScenarios { get; set; }

    // This stores the total number of corrections.
    public int TotalCorrections { get; set; }

    // This stores the number of approved corrections.
    public int ApprovedCorrections { get; set; }

    // This stores the total number of SRS cards.
    public int TotalSrsCards { get; set; }

    // This stores the number of due SRS cards.
    public int DueSrsCards { get; set; }

    // This stores usage counts per scenario.
    public List<ScenarioUsageItemResponse> ScenarioUsage { get; set; } = new();

    // This stores average score per scenario.
    public List<ScenarioAverageScoreItemResponse> ScenarioAverageScores { get; set; } = new();

    // This stores the newest learner activity rows.
    public List<RecentActivityItemResponse> RecentActivity { get; set; } = new();
}
