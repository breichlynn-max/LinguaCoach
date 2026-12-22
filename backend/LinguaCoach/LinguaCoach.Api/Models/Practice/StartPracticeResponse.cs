// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Practice;

// This class represents the response returned by the API
// after creating a new practice session.
public class StartPracticeResponse
{
    // This stores the created practice session ID.
    public Guid SessionId { get; set; }

    // This stores the selected scenario ID.
    public Guid ScenarioId { get; set; }

    // This stores a simple message for the client.
    public string Message { get; set; } = string.Empty;

    // This stores the UTC date/time when the session started.
    public DateTime StartedAt { get; set; }
}