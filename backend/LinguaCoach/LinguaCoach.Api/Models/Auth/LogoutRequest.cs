// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Auth;

// This class represents the data sent by the client
// when a user wants to log out.
public class LogoutRequest
{
    // This stores the current session token
    // that should be revoked during logout.
    public string SessionToken { get; set; } = string.Empty;
}