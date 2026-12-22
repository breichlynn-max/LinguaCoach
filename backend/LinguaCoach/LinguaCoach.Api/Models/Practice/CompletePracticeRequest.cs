// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Practice;

// This class represents the request sent by the client
// when completing a practice session.
public class CompletePracticeRequest
{
    // This stores the current learner session token.
    public string SessionToken { get; set; } = string.Empty;

    // This stores the practice session ID that should be completed.
    public Guid SessionId { get; set; }

    // This stores the overall score of the session, if available.
    // It is optional because scoring may come later.
    public decimal? OverallScore { get; set; }
}