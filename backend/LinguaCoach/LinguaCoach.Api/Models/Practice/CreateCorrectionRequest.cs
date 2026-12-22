// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Practice;

// This class represents the request sent by the client
// when creating a correction for a practice session.
public class CreateCorrectionRequest
{
    // This stores the current learner session token.
    public string SessionToken { get; set; } = string.Empty;

    // This stores the practice session ID.
    public Guid SessionId { get; set; }

    // This optionally stores the utterance ID.
    public Guid? UtteranceId { get; set; }

    // This stores the original incorrect text.
    public string SourceText { get; set; } = string.Empty;

    // This stores the corrected version.
    public string CorrectedText { get; set; } = string.Empty;

    // This stores the explanation for the correction.
    public string Explanation { get; set; } = string.Empty;

    // This stores the correction category.
    public string CorrectionType { get; set; } = string.Empty;
}