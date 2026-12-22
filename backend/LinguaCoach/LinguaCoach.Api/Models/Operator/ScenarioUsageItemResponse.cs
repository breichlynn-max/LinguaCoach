// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Operator;

// This class represents one scenario usage item
// in the analytics dashboard response.
public class ScenarioUsageItemResponse
{
    // This stores the scenario ID.
    public Guid ScenarioId { get; set; }

    // This stores the scenario title.
    public string ScenarioTitle { get; set; } = string.Empty;

    // This stores how many sessions used this scenario.
    public int SessionCount { get; set; }
}