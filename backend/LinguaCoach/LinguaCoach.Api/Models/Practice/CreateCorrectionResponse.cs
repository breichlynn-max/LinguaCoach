// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Practice;

// This class represents the response returned by the API
// after saving a correction.
public class CreateCorrectionResponse
{
    // This stores the created correction ID.
    public Guid CorrectionId { get; set; }

    // This stores the practice session ID.
    public Guid SessionId { get; set; }

    // This stores a success message.
    public string Message { get; set; } = string.Empty;

    // This stores when the correction was created.
    public DateTime CreatedAt { get; set; }
}