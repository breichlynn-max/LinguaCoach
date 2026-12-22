// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Admin;

// This class represents the request sent by an admin
// when archiving a scenario.
public class ArchiveScenarioRequest
{
    // This stores the admin session token.
    public string SessionToken { get; set; } = string.Empty;

    // This stores the scenario ID to archive.
    public Guid ScenarioId { get; set; }
}