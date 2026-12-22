// quick lil note: this dto file is just the data shape moving in or out of the api.
// Response DTO for one scenario's average score in operator analytics.
namespace LinguaCoach.Api.Models.Operator;

public class ScenarioAverageScoreItemResponse
{
    // Scenario being summarized.
    public Guid ScenarioId { get; set; }

    // Human-readable scenario title for the chart/table.
    public string ScenarioTitle { get; set; } = string.Empty;

    // Average score across completed, scored sessions for this scenario.
    public decimal? AverageScore { get; set; }

    // Number of scored sessions used to calculate the average.
    public int ScoredSessionCount { get; set; }
}
