// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Practice;

// This class represents the request sent by the client
// when it wants to retrieve the learner's practice history.
public class PracticeHistoryRequest
{
    // This stores the current learner session token.
    public string SessionToken { get; set; } = string.Empty;
}