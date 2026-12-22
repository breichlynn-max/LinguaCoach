// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Auth;

// This class represents the data sent by the client
// when a user wants to log in.
public class LoginRequest
{
    // This stores the login identifier.
    // In your project, this can be either:
    // - email
    // - username
    public string Identifier { get; set; } = string.Empty;

    // This stores the password entered by the user.
    public string Password { get; set; } = string.Empty;
}