// quick lil note: this dto file is just the data shape moving in or out of the api.
namespace LinguaCoach.Api.Models.Auth;

// This request is sent from the reset password page.
public class ResetPasswordRequest
{
    // The email address that requested the reset.
    public string Email { get; set; } = string.Empty;

    // The raw token from the email link or demo box.
    public string ResetToken { get; set; } = string.Empty;

    // The new password the user wants to use.
    public string NewPassword { get; set; } = string.Empty;

    // The repeated new password, used to prevent typing mistakes.
    public string ConfirmNewPassword { get; set; } = string.Empty;
}
