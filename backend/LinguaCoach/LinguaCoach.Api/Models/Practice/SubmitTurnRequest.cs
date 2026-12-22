// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Practice;

// This class represents the request sent by the client
// when submitting one practice turn.
public class SubmitTurnRequest
{
    // This stores the current learner session token.
    public string SessionToken { get; set; } = string.Empty;

    // This stores the practice session ID.
    public Guid SessionId { get; set; }

    // This stores who is speaking.
    // For now, expected values are:
    // - learner
    // - tutor
    public string Speaker { get; set; } = string.Empty;

    // This stores the text content of the turn.
    public string Text { get; set; } = string.Empty;
}