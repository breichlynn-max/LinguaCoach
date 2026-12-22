// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Srs;

// This class represents the request sent by the client
// when answering an SRS card.
public class AnswerSrsRequest
{
    // This stores the learner session token.
    public string SessionToken { get; set; } = string.Empty;

    // This stores the SRS card ID.
    public Guid CardId { get; set; }

    // This stores the rating.
    // Allowed values:
    // - Again
    // - Good
    // - Easy
    public string Rating { get; set; } = string.Empty;
}