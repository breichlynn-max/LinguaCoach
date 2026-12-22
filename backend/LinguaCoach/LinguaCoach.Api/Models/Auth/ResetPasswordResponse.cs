// quick lil note: this dto file is just the data shape moving in or out of the api.
namespace LinguaCoach.Api.Models.Auth;

// This response is returned after the password is changed.
public class ResetPasswordResponse
{
    // Message shown to the user after a successful reset.
    public string Message { get; set; } = string.Empty;
}
