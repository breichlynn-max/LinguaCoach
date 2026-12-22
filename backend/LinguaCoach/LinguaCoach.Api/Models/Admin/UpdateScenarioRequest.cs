// quick lil note: this dto file is just the data shape moving in or out of the api.
// This using lets us access the Language and CefrLevel enums.
using LinguaCoach.Domain.Enums;

// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Admin;

// This class represents the request sent by an admin
// when updating an existing scenario.
public class UpdateScenarioRequest
{
    // This stores the admin session token.
    public string SessionToken { get; set; } = string.Empty;

    // This stores the scenario ID to update.
    public Guid ScenarioId { get; set; }

    // This stores the updated title.
    public string Title { get; set; } = string.Empty;

    // This stores the updated language.
    public Language Language { get; set; }

    // This stores the updated CEFR level.
    public CefrLevel CefrLevel { get; set; }

    // This stores the updated goals.
    public string Goals { get; set; } = string.Empty;

    // This stores the updated hints.
    public string Hints { get; set; } = string.Empty;

    // This stores the updated vocabulary.
    public string Vocabulary { get; set; } = string.Empty;

    // This stores the updated instructions.
    public string Instructions { get; set; } = string.Empty;
}