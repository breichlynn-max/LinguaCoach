// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Srs;

// This class represents the request sent by the client
// when retrieving the learner's due SRS queue.
public class SrsQueueRequest
{
    // This stores the learner session token.
    public string SessionToken { get; set; } = string.Empty;
}