// quick lil note: email sending helpers live here, mostly for password reset flow.
using System.Net;
using System.Net.Mail;
using System.Text;

namespace LinguaCoach.Api.Services.Email;

// This service sends real emails through Gmail SMTP.
// SMTP settings are read from appsettings.Development.json or another config source.
public class SmtpEmailService : IEmailService
{
    // IConfiguration gives us access to the Smtp section.
    private readonly IConfiguration _configuration;

    // ILogger writes SMTP troubleshooting details to the backend console/logs.
    // The password is never logged.
    private readonly ILogger<SmtpEmailService> _logger;

    public SmtpEmailService(
        IConfiguration configuration,
        ILogger<SmtpEmailService> logger)
    {
        _configuration = configuration;
        _logger = logger;
    }

    public async Task SendPasswordResetEmailAsync(
        string toEmail,
        string resetLink,
        string resetToken,
        CancellationToken cancellationToken)
    {
        // Read SMTP settings from configuration.
        var host = _configuration["Smtp:Host"]?.Trim();
        var portText = _configuration["Smtp:Port"]?.Trim();
        var enableSslText = _configuration["Smtp:EnableSsl"]?.Trim();
        var fromEmail = _configuration["Smtp:FromEmail"]?.Trim();
        var fromName = _configuration["Smtp:FromName"]?.Trim() ?? "LinguaCoach";
        var username = _configuration["Smtp:Username"]?.Trim();
        var password = _configuration["Smtp:Password"]?.Replace(" ", string.Empty).Trim();

        if (string.IsNullOrWhiteSpace(host) ||
            string.IsNullOrWhiteSpace(portText) ||
            string.IsNullOrWhiteSpace(fromEmail) ||
            string.IsNullOrWhiteSpace(username) ||
            string.IsNullOrWhiteSpace(password))
        {
            _logger.LogError(
                "SMTP configuration is missing. Check Smtp:Host, Smtp:Port, Smtp:FromEmail, Smtp:Username, and Smtp:Password. The password value is not logged.");
            throw new InvalidOperationException("SMTP settings are missing. Check the Smtp section in configuration.");
        }

        if (!int.TryParse(portText, out var port))
        {
            _logger.LogError("SMTP configuration has an invalid Smtp:Port value: {Port}.", portText);
            throw new InvalidOperationException("SMTP port is invalid. Check the Smtp section in configuration.");
        }

        var enableSsl = bool.TryParse(enableSslText, out var parsedEnableSsl)
            ? parsedEnableSsl
            : true;

        _logger.LogInformation(
            "Sending password reset email through SMTP host {Host}:{Port}, SSL/TLS enabled: {EnableSsl}, from {FromEmail}, username {Username}. Password is not logged.",
            host,
            port,
            enableSsl,
            fromEmail,
            username);

        if (!username.Equals(fromEmail, StringComparison.OrdinalIgnoreCase))
        {
            _logger.LogWarning(
                "SMTP Username ({Username}) and FromEmail ({FromEmail}) are different. Gmail usually requires them to be the same account.",
                username,
                fromEmail);
        }

        var plainTextBody = $"""
        Hello,

        We received a request to reset your LinguaCoach password.

        Use this reset link:
        {resetLink}

        If the link does not work, use this reset token:
        {resetToken}

        This token expires in 1 hour.

        If you did not request this, you can ignore this email.

        LinguaCoach Team
        """;

        var htmlBody = $"""
        <p>Hello,</p>
        <p>We received a request to reset your LinguaCoach password.</p>
        <p>
          Use this reset link:<br />
          <a href="{WebUtility.HtmlEncode(resetLink)}">{WebUtility.HtmlEncode(resetLink)}</a>
        </p>
        <p>
          If the link does not work, use this reset token:<br />
          <strong>{WebUtility.HtmlEncode(resetToken)}</strong>
        </p>
        <p>This token expires in 1 hour.</p>
        <p>If you did not request this, you can ignore this email.</p>
        <p>LinguaCoach Team</p>
        """;

        using var message = new MailMessage
        {
            From = new MailAddress(fromEmail, fromName),
            Subject = "LinguaCoach Password Reset",
            Body = htmlBody,
            IsBodyHtml = true,
            BodyEncoding = Encoding.UTF8,
            SubjectEncoding = Encoding.UTF8
        };

        message.To.Add(toEmail);
        message.AlternateViews.Add(AlternateView.CreateAlternateViewFromString(
            plainTextBody,
            Encoding.UTF8,
            "text/plain"));

        using var smtpClient = new SmtpClient(host, port)
        {
            // With Gmail on port 587, EnableSsl tells SmtpClient to use STARTTLS.
            EnableSsl = enableSsl,
            DeliveryMethod = SmtpDeliveryMethod.Network,
            UseDefaultCredentials = false,
            Credentials = new NetworkCredential(username, password),
            Timeout = 30000
        };

        try
        {
            await smtpClient.SendMailAsync(message, cancellationToken);
            _logger.LogInformation(
                "Password reset email sent successfully to {ToEmail} through {Host}:{Port}.",
                toEmail,
                host,
                port);
        }
        catch (SmtpException ex)
        {
            _logger.LogError(
                ex,
                "SMTP email failed for {ToEmail}. StatusCode: {StatusCode}. Check invalid SMTP credentials, a wrong Gmail app password, or missing Gmail SMTP access.",
                toEmail,
                ex.StatusCode);
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(
                ex,
                "Password reset email failed for {ToEmail}. Check SMTP config, invalid SMTP credentials, and the Gmail app password.",
                toEmail);
            throw;
        }
    }
}
