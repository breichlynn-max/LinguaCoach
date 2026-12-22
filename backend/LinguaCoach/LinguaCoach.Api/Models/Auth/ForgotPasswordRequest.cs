// quick lil note: this dto file is just the data shape moving in or out of the api.
namespace LinguaCoach.Api.Models.Auth;

// This request is sent when a user asks for a password reset email.
public class ForgotPasswordRequest
{
    // This stores the email address typed on the forgot password page.
    public string Email { get; set; } = string.Empty;
}
