// quick lil note: this dto file is just the data shape moving in or out of the api.
// This using lets us access the Language and CefrLevel enums.
using LinguaCoach.Domain.Enums;

// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Admin;

// This class represents the request sent by an admin
// when creating a new scenario.
public class CreateScenarioRequest
{
    // This stores the admin session token.
    public string SessionToken { get; set; } = string.Empty;

    // This stores the scenario title.
    public string Title { get; set; } = string.Empty;

    // This stores the scenario language.
    public Language Language { get; set; }

    // This stores the scenario CEFR level.
    public CefrLevel CefrLevel { get; set; }

    // This stores the learning goals.
    public string Goals { get; set; } = string.Empty;

    // This stores scenario hints.
    public string Hints { get; set; } = string.Empty;

    // This stores useful vocabulary.
    public string Vocabulary { get; set; } = string.Empty;

    // This stores the instructions.
    public string Instructions { get; set; } = string.Empty;
}