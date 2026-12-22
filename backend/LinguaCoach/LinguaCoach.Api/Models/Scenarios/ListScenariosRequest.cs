// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Scenarios;

// This class represents the request sent by the client
// when it wants to list the available scenarios.
public class ListScenariosRequest
{
    // This stores the current session token.
    // Only authenticated users should access the scenario list.
    public string SessionToken { get; set; } = string.Empty;
}