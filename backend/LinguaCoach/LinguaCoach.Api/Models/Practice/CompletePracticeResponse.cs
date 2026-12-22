// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Practice;

// This class represents the response returned by the API
// after a practice session is completed.
public class CompletePracticeResponse
{
    // This stores the completed practice session ID.
    public Guid SessionId { get; set; }

    // This stores when the session ended.
    public DateTime EndedAt { get; set; }

    // This stores the saved overall score, if any.
    public decimal? OverallScore { get; set; }

    // This tells whether the session is completed.
    public bool IsCompleted { get; set; }

    // This stores a simple success message.
    public string Message { get; set; } = string.Empty;
}