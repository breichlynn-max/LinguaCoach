// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Admin;

// This class represents the response returned
// after archiving a scenario.
public class ArchiveScenarioResponse
{
    // This stores the scenario ID.
    public Guid ScenarioId { get; set; }

    // This tells whether the scenario is archived.
    public bool IsArchived { get; set; }

    // This stores a success message.
    public string Message { get; set; } = string.Empty;

    // This stores when the scenario was last updated.
    public DateTime UpdatedAt { get; set; }
}