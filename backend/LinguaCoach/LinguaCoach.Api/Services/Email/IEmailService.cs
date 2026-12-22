// quick lil note: email sending helpers live here, mostly for password reset flow.
namespace LinguaCoach.Api.Services.Email;

// This interface lets controllers send emails without knowing
// the details of Gmail SMTP.
public interface IEmailService
{
    // Sends the password reset link and fallback token to the learner.
    Task SendPasswordResetEmailAsync(
        string toEmail,
        string resetLink,
        string resetToken,
        CancellationToken cancellationToken);
}
