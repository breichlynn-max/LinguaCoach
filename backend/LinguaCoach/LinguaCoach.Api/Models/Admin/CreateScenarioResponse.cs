// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Admin;

// This class represents the response returned
// after creating a scenario.
public class CreateScenarioResponse
{
    // This stores the created scenario ID.
    public Guid ScenarioId { get; set; }

    // This stores a success message.
    public string Message { get; set; } = string.Empty;

    // This stores when the scenario was created.
    public DateTime CreatedAt { get; set; }
}