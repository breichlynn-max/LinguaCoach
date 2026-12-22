// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Practice;

// This class represents one utterance item
// returned in the session transcript.
public class TranscriptItemResponse
{
    // This stores the utterance ID.
    public Guid UtteranceId { get; set; }

    // This stores the speaker value.
    public string Speaker { get; set; } = string.Empty;

    // This stores the utterance text.
    public string Text { get; set; } = string.Empty;

    // This stores the order inside the session.
    public int SequenceNumber { get; set; }

    // This stores when the utterance was created.
    public DateTime CreatedAt { get; set; }
}