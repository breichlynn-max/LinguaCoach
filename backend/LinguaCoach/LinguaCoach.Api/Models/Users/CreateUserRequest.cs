// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this class belongs.
namespace LinguaCoach.Api.Models.Users;

// This class represents the data the client must send
// when creating a new user through the API.
public class CreateUserRequest
{
    // This will hold the user's full name from the request body.
    public string FullName { get; set; } = string.Empty;

    // This will hold the user's email address.
    public string Email { get; set; } = string.Empty;

    // This will hold the username.
    public string Username { get; set; } = string.Empty;

    // This will hold the password before hashing.
    // For now we will save it simply as PasswordHash temporarily,
    // just so the API flow works.
    // Later we will replace this with real password hashing.
    public string Password { get; set; } = string.Empty;
}