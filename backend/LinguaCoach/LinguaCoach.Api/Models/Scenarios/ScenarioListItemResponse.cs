// quick lil note: this dto file is just the data shape moving in or out of the api.
// This using lets us access the Language and CefrLevel enums.
using LinguaCoach.Domain.Enums;

// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Scenarios;

// This class represents one scenario item
// returned in the scenarios list.
public class ScenarioListItemResponse
{
    // This stores the scenario ID.
    public Guid Id { get; set; }

    // This stores the scenario title.
    public string Title { get; set; } = string.Empty;

    // This stores the scenario language.
    public Language Language { get; set; }

    // This stores the target CEFR level.
    public CefrLevel CefrLevel { get; set; }

    // This stores the scenario goals.
    public string Goals { get; set; } = string.Empty;

    // This stores the scenario hints.
    public string Hints { get; set; } = string.Empty;

    // This stores the scenario vocabulary.
    public string Vocabulary { get; set; } = string.Empty;

    // This stores the scenario instructions.
    public string Instructions { get; set; } = string.Empty;

    // This tells operator/admin pages whether the scenario is archived.
    public bool IsArchived { get; set; }
}
