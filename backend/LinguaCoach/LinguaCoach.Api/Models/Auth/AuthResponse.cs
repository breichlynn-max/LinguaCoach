// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Auth;

// This class represents the response returned by the API
// after a successful signup or login.
public class AuthResponse
{
    // This stores the generated session token
    // that the client will use in later requests.
    public string SessionToken { get; set; } = string.Empty;

    // This stores when the session will expire in UTC.
    public DateTime ExpiresAtUtc { get; set; }

    // This stores the ID of the authenticated user.
    public Guid UserId { get; set; }

    // This stores a small success message.
    public string Message { get; set; } = string.Empty;
}