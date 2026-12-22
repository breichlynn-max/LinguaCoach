// quick lil note: this dto file is just the data shape moving in or out of the api.
namespace LinguaCoach.Api.Models.Auth;

// This response keeps the public message generic so attackers
// cannot learn whether an email address exists in LinguaCoach.
public class ForgotPasswordResponse
{
    // Public message shown to the user.
    public string Message { get; set; } = string.Empty;

    // Demo/debug only. Remove this before production.
    // The real reset token is still sent by email.
    public string? ResetTokenForDemo { get; set; }

    // Development-only demo flag. It helps verify whether Gmail SMTP worked.
    public bool? EmailSent { get; set; }

    // Development-only short troubleshooting message when SMTP fails.
    public string? EmailErrorForDemo { get; set; }
}
