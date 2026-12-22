// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Practice;

// This class represents the response returned by the API
// after saving one utterance.
public class SubmitTurnResponse
{
    // This stores the created utterance ID.
    public Guid UtteranceId { get; set; }

    // This stores the practice session ID.
    public Guid SessionId { get; set; }

    // This stores the saved sequence number.
    public int SequenceNumber { get; set; }

    // This stores a simple success message.
    public string Message { get; set; } = string.Empty;

    // This stores when the utterance was created.
    public DateTime CreatedAt { get; set; }
}