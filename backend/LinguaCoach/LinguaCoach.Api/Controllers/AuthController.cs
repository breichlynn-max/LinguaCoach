using Microsoft.AspNetCore.Identity;
// quick lil note: this controller catches api calls and sends them to the right backend logic.
// This using lets us access the auth request and response models.
using LinguaCoach.Api.Models.Auth;

// This using lets us send reset emails through the email service.
using LinguaCoach.Api.Services.Email;

// This using lets signup make sure starter scenarios exist.
using LinguaCoach.Api.Services.Scenarios;

// This using lets us access the entity classes
// from the Domain project.
using LinguaCoach.Domain.Entities;

// This using lets us access the Role enum
// so we can assign the Learner role to new signups.
using LinguaCoach.Domain.Enums;

// This using lets us access AppDbContext
// so we can read and write data in PostgreSQL.
using LinguaCoach.Infrastructure.Persistence;

// This using gives us ASP.NET Core MVC features
// like ControllerBase, Route, HttpPost, and ActionResult.
using Microsoft.AspNetCore.Mvc;

// This using gives us async Entity Framework methods
// like AnyAsync() and SaveChangesAsync().
using Microsoft.EntityFrameworkCore;

// This using gives us access to cryptographic random bytes,
// which we use to generate a secure session token.
using System.Security.Cryptography;

// This using lets us convert token bytes into a readable hash.
using System.Text;

// This using lets us safely place email and token values in a reset URL.
using System.Net;

// This namespace tells C# that this file belongs
// to the Controllers folder inside the API project.
namespace LinguaCoach.Api.Controllers;

// This marks the class as an API controller.
[ApiController]

// This sets the base route to /api/auth
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    // This message is intentionally generic so we do not reveal
    // whether an email address exists in the database.
    private const string PublicForgotPasswordMessage =
        "If this email exists, a password reset link was sent.";
    private const string LocalEmailUnavailableMessage =
        "Email delivery is unavailable in local development.";

    // This private field stores the database context
    // so we can use it inside the endpoint methods.
    private readonly AppDbContext _context;

    // This private field stores the email service
    // so the controller can send password reset emails.
    private readonly IEmailService _emailService;

    // This private field stores app settings such as Frontend:BaseUrl.
    private readonly IConfiguration _configuration;

    // This logger helps troubleshoot demo issues such as missing SMTP config
    // without showing sensitive details to learners.
    private readonly ILogger<AuthController> _logger;

    // This tells us whether the backend is running in Development mode.
    private readonly IWebHostEnvironment _environment;

    // This service creates the three basic learner scenarios when needed.
    private readonly IBasicScenarioService _basicScenarioService;

    // This constructor receives AppDbContext automatically
    // through dependency injection.
    public AuthController(
        AppDbContext context,
        IEmailService emailService,
        IConfiguration configuration,
        ILogger<AuthController> logger,
        IWebHostEnvironment environment,
        IBasicScenarioService basicScenarioService)
    {
        // Store the injected database context in the private field.
        _context = context;

        // Store the injected email service in the private field.
        _emailService = emailService;

        // Store the injected configuration in the private field.
        _configuration = configuration;

        // Store the injected logger in the private field.
        _logger = logger;

        // Store the injected environment in the private field.
        _environment = environment;

        // Store the injected basic scenario service in the private field.
        _basicScenarioService = basicScenarioService;
    }

    // This endpoint handles learner signup.
    // Route: POST /api/auth/signup
    [HttpPost("signup")]
    public async Task<ActionResult<AuthResponse>> Signup(SignupRequest request)
    {
        // Check that full name was provided.
        if (string.IsNullOrWhiteSpace(request.FullName))
        {
            return BadRequest("Full name is required.");
        }

        // Check that username was provided.
        if (string.IsNullOrWhiteSpace(request.Username))
        {
            return BadRequest("Username is required.");
        }

        // Check that email was provided.
        if (string.IsNullOrWhiteSpace(request.Email))
        {
            return BadRequest("Email is required.");
        }

        // Check that password was provided.
        if (string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest("Password is required.");
        }

        // Check that password confirmation was provided.
        if (string.IsNullOrWhiteSpace(request.PasswordConfirmation))
        {
            return BadRequest("Password confirmation is required.");
        }

        // Check that password and password confirmation match.
        if (request.Password != request.PasswordConfirmation)
        {
            return BadRequest("Password and password confirmation do not match.");
        }

        // Check if another user already has the same email.
        var emailExists = await _context.Users.AnyAsync(u => u.Email == request.Email);

        // If the email already exists, return HTTP 400.
        if (emailExists)
        {
            return BadRequest("A user with this email already exists.");
        }

        // Check if another user already has the same username.
        var usernameExists = await _context.Users.AnyAsync(u => u.Username == request.Username);

        // If the username already exists, return HTTP 400.
        if (usernameExists)
        {
            return BadRequest("A user with this username already exists.");
        }

        // Create a new User entity using the signup request data.
        var user = new User
        {
            // Generate a new unique ID for the user.
            Id = Guid.NewGuid(),

            // Copy the full name from the request.
            FullName = request.FullName,

            // Copy the username from the request.
            Username = request.Username,

            // Copy the email from the request.
            Email = request.Email,

            // Hash is created after initialization, before persistence.
            PasswordHash = string.Empty,

            // New mobile-app signups should be learners.
            Role = Role.Learner,

            // Copy the learner's preferred interface language.
            PreferredInterfaceLanguage = request.PreferredInterfaceLanguage,

            // Copy the learner's target learning language.
            TargetLearningLanguage = request.TargetLearningLanguage,

            // Copy the learner's CEFR self-assessment.
            CefrSelfAssessment = request.CefrSelfAssessment,

            // Copy the analytics consent.
            AnalyticsConsent = request.AnalyticsConsent,

            // Copy the audio retention consent.
            AudioRetentionConsent = request.AudioRetentionConsent,

            // Save the current UTC time as the creation date.
            CreatedAt = DateTime.UtcNow,

            // Save the current UTC time as the update date.
            UpdatedAt = DateTime.UtcNow
        };

        // Generate a new secure random session token.
        var sessionToken = GenerateSessionToken();

        // Set the session expiration time.
        // Here we make the session valid for 7 days.
        var expiresAtUtc = DateTime.UtcNow.AddDays(7);

        // Create a new AuthSession entity linked to the user.
        var authSession = new AuthSession
        {
            // Generate a unique ID for the session record.
            Id = Guid.NewGuid(),

            // Link this session to the new user's ID.
            UserId = user.Id,

            // Store the generated session token.
            SessionToken = sessionToken,

            // Store the session creation time.
            CreatedAt = DateTime.UtcNow,

            // Store the session expiration time.
            ExpiresAtUtc = expiresAtUtc,

            // Mark the session as active, not revoked.
            IsRevoked = false
        };

        // Add the new user to EF tracking.
        user.PasswordHash = HashPassword(user, request.Password);
        _context.Users.Add(user);

        // Add the new auth session to EF tracking.
        _context.AuthSessions.Add(authSession);

        // Save both records to the database.
        await _context.SaveChangesAsync();

        try
        {
            await _basicScenarioService.EnsureBasicScenariosForLearnerAsync(
                user.Id,
                HttpContext.RequestAborted);
        }
        catch (Exception ex)
        {
            // Signup should still succeed if the starter scenario check has a
            // temporary issue. The scenarios endpoint also retries this setup.
            _logger.LogError(
                ex,
                "Failed to ensure basic scenarios for new learner {UserId}. The scenario list endpoint will retry.",
                user.Id);
        }

        // Create the response object that will be returned to the client.
        var response = new AuthResponse
        {
            // Return the real session token.
            SessionToken = sessionToken,

            // Return the expiration date/time.
            ExpiresAtUtc = expiresAtUtc,

            // Return the new user's ID.
            UserId = user.Id,

            // Return a simple success message.
            Message = "Signup completed successfully."
        };

        // Return HTTP 200 OK with the auth response.
        return Ok(response);
    }

    // This endpoint handles user login.
    // Route: POST /api/auth/login
    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest request)
    {
        // Check that the identifier was provided.
        if (string.IsNullOrWhiteSpace(request.Identifier))
        {
            return BadRequest("Identifier is required.");
        }

        // Check that the password was provided.
        if (string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest("Password is required.");
        }

        // Try to find a user whose email OR username
        // matches the provided identifier.
        var user = await _context.Users.FirstOrDefaultAsync(u =>
            u.Email == request.Identifier || u.Username == request.Identifier);

        // If no matching user is found, return HTTP 401 Unauthorized.
        if (user == null)
        {
            return Unauthorized("Invalid credentials.");
        }

        // Verify the hash and upgrade legacy accounts on successful authentication.
        if (!VerifyAndUpgradePassword(user, request.Password))
        {
            return Unauthorized("Invalid credentials.");
        }

        // Generate a new secure random session token.
        var sessionToken = GenerateSessionToken();

        // Set the session expiration time.
        // Here we make the session valid for 7 days.
        var expiresAtUtc = DateTime.UtcNow.AddDays(7);

        // Create a new AuthSession record for this login.
        var authSession = new AuthSession
        {
            // Generate a unique ID for the session.
            Id = Guid.NewGuid(),

            // Link this session to the authenticated user.
            UserId = user.Id,

            // Store the generated session token.
            SessionToken = sessionToken,

            // Store when the session was created.
            CreatedAt = DateTime.UtcNow,

            // Store when the session will expire.
            ExpiresAtUtc = expiresAtUtc,

            // Mark the session as active.
            IsRevoked = false
        };

        // Add the new session to Entity Framework tracking.
        _context.AuthSessions.Add(authSession);

        // Save the session into the database.
        await _context.SaveChangesAsync();

        // Create the response returned to the client.
        var response = new AuthResponse
        {
            // Return the session token.
            SessionToken = sessionToken,

            // Return the expiration date/time.
            ExpiresAtUtc = expiresAtUtc,

            // Return the authenticated user's ID.
            UserId = user.Id,

            // Return a success message.
            Message = "Login completed successfully."
        };

        // Return HTTP 200 OK with the auth response.
        return Ok(response);
    }

    // This endpoint handles user logout.
    // This endpoint handles user logout.
    // Route: POST /api/auth/logout
    [HttpPost("logout")]
    public async Task<ActionResult> Logout(LogoutRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Query the AuthSessions table directly from the database context.
        // This works because _context.AuthSessions is a DbSet<AuthSession>.
        var session = await _context.AuthSessions.FirstOrDefaultAsync(s =>
            s.SessionToken == request.SessionToken && !s.IsRevoked);

        // If no active session is found, return Unauthorized.
        if (session == null)
        {
            return Unauthorized("Invalid or already revoked session token.");
        }

        // Mark the session as revoked.
        session.IsRevoked = true;

        // Save the change in the database.
        await _context.SaveChangesAsync();

        // Return a success message.
        return Ok(new
        {
            message = "Logout completed successfully."
        });
    }

    // This endpoint sends a reset link to the user's email.
    // Route: POST /api/auth/forgot-password
    [HttpPost("forgot-password")]
    public async Task<ActionResult<ForgotPasswordResponse>> ForgotPassword(
        ForgotPasswordRequest request,
        CancellationToken cancellationToken)
    {
        // Check that email was provided.
        if (string.IsNullOrWhiteSpace(request.Email))
        {
            return BadRequest("Email is required.");
        }

        // Normalize the email so matching is consistent.
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        // Look for the user by email.
        var user = await _context.Users.FirstOrDefaultAsync(
            u => u.Email.ToLower() == normalizedEmail,
            cancellationToken);

        // Always return the same public message when the email does not exist.
        // This prevents account enumeration.
        if (user == null)
        {
            _logger.LogInformation(
                "Password reset requested for an email that was not found: {Email}. Public response stays generic.",
                normalizedEmail);

            return Ok(new ForgotPasswordResponse
            {
                Message = PublicForgotPasswordMessage,
                EmailSent = _environment.IsDevelopment() ? false : null,
                EmailErrorForDemo = _environment.IsDevelopment()
                    ? LocalEmailUnavailableMessage
                    : null
            });
        }

        // Create one secure token and store only its hash.
        var resetToken = GeneratePasswordResetToken();
        var tokenHash = HashResetToken(resetToken);
        var now = DateTime.UtcNow;

        var passwordResetToken = new PasswordResetToken
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            TokenHash = tokenHash,
            ExpiresAtUtc = now.AddHours(1),
            UsedAtUtc = null,
            CreatedAtUtc = now
        };

        _context.PasswordResetTokens.Add(passwordResetToken);
        await _context.SaveChangesAsync(cancellationToken);

        // Build the frontend reset link with encoded values.
        var frontendBaseUrl = _configuration["Frontend:BaseUrl"] ?? "http://localhost:3000";
        var encodedEmail = WebUtility.UrlEncode(normalizedEmail);
        var encodedToken = WebUtility.UrlEncode(resetToken);
        var resetLink = $"{frontendBaseUrl.TrimEnd('/')}/reset-password?email={encodedEmail}&token={encodedToken}";

        var emailSent = true;
        string? emailErrorForDemo = null;
        var emailEnabled = _configuration.GetValue("Email:Enabled", true);

        if (!emailEnabled)
        {
            emailSent = false;
            emailErrorForDemo = LocalEmailUnavailableMessage;
        }
        else
        {
            // Send the real email. The raw token is sent to the user,
            // but only the hash is stored in the database.
            try
            {
                await _emailService.SendPasswordResetEmailAsync(
                    user.Email,
                    resetLink,
                    resetToken,
                    cancellationToken);
            }
            catch (Exception ex)
            {
                emailSent = false;
                emailErrorForDemo = LocalEmailUnavailableMessage;

                // Demo safety: keep the public response generic and return the
                // demo token below in Development without exposing raw SMTP errors.
                _logger.LogError(
                    ex,
                    "Password reset email failed for {Email}. Check SMTP configuration and credentials.",
                    user.Email);
            }
        }

        return Ok(new ForgotPasswordResponse
        {
            Message = PublicForgotPasswordMessage,

            // Demo/debug only when email delivery is unavailable.
            ResetTokenForDemo = _environment.IsDevelopment() && !emailSent
                ? resetToken
                : null,

            // These two fields are shown only while developing the demo.
            EmailSent = _environment.IsDevelopment() ? emailSent : null,
            EmailErrorForDemo = _environment.IsDevelopment() && !emailSent
                ? emailErrorForDemo
                : null
        });
    }

    // This endpoint validates the reset token and changes the password.
    // Route: POST /api/auth/reset-password
    [HttpPost("reset-password")]
    public async Task<ActionResult<ResetPasswordResponse>> ResetPassword(
        ResetPasswordRequest request,
        CancellationToken cancellationToken)
    {
        // Validate required fields first.
        if (string.IsNullOrWhiteSpace(request.Email))
        {
            return BadRequest("Email is required.");
        }

        if (string.IsNullOrWhiteSpace(request.ResetToken))
        {
            return BadRequest("Reset token is required.");
        }

        if (string.IsNullOrWhiteSpace(request.NewPassword))
        {
            return BadRequest("New password is required.");
        }

        if (string.IsNullOrWhiteSpace(request.ConfirmNewPassword))
        {
            return BadRequest("Confirm new password is required.");
        }

        if (request.NewPassword != request.ConfirmNewPassword)
        {
            return BadRequest("New password and confirmation do not match.");
        }

        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        // Find the user who owns the reset token.
        var user = await _context.Users.FirstOrDefaultAsync(
            u => u.Email.ToLower() == normalizedEmail,
            cancellationToken);

        if (user == null)
        {
            return BadRequest("Invalid or expired reset token.");
        }

        // Hash the raw token from the request before comparing it.
        var tokenHash = HashResetToken(request.ResetToken.Trim());
        var now = DateTime.UtcNow;

        var passwordResetToken = await _context.PasswordResetTokens
            .Where(token =>
                token.UserId == user.Id &&
                token.TokenHash == tokenHash &&
                token.UsedAtUtc == null &&
                token.ExpiresAtUtc > now)
            .OrderByDescending(token => token.CreatedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        if (passwordResetToken == null)
        {
            return BadRequest("Invalid or expired reset token.");
        }

        // Password reset creates a new versioned password hash.
        user.PasswordHash = HashPassword(user, request.NewPassword);
        user.UpdatedAt = now;

        // Mark the reset token as used so it cannot be reused.
        passwordResetToken.UsedAtUtc = now;

        // Revoke active sessions for this user after a password reset.
        var activeSessions = await _context.AuthSessions
            .Where(session =>
                session.UserId == user.Id &&
                !session.IsRevoked &&
                session.ExpiresAtUtc > now)
            .ToListAsync(cancellationToken);

        foreach (var activeSession in activeSessions)
        {
            activeSession.IsRevoked = true;
        }

        await _context.SaveChangesAsync(cancellationToken);

        return Ok(new ResetPasswordResponse
        {
            Message = "Password updated successfully. You can now log in."
        });
    }

    // This private helper method generates a secure random token.
    // We use 32 random bytes and convert them into a Base64 string.
    private static string GenerateSessionToken()
    {
        // Create a byte array of length 32.
        var randomBytes = new byte[32];

        // Fill the array with cryptographically secure random bytes.
        using var rng = RandomNumberGenerator.Create();
        rng.GetBytes(randomBytes);

        // Convert the bytes to a Base64 string and return it.
        return Convert.ToBase64String(randomBytes);
    }

    // This private helper creates a URL-safe password reset token.
    private static string GeneratePasswordResetToken()
    {
        var randomBytes = new byte[32];

        using var rng = RandomNumberGenerator.Create();
        rng.GetBytes(randomBytes);

        return Convert.ToBase64String(randomBytes)
            .Replace("+", "-")
            .Replace("/", "_")
            .TrimEnd('=');
    }

    // This private helper hashes reset tokens before database storage.
    private static string HashResetToken(string resetToken)
    {
        var tokenBytes = Encoding.UTF8.GetBytes(resetToken);
        var hashBytes = SHA256.HashData(tokenBytes);

        return Convert.ToHexString(hashBytes);
    }


    // Version marker distinguishes legacy plaintext records from Identity password hashes.
    private const string PasswordFormat = "identity-v1:";
    private static readonly PasswordHasher<User> Hasher = new();
    private static string HashPassword(User user, string password) =>
        PasswordFormat + Hasher.HashPassword(user, password);

    private static bool VerifyAndUpgradePassword(User user, string password)
    {
        if (user.PasswordHash.StartsWith(PasswordFormat, StringComparison.Ordinal))
        {
            try
            {
                var result = Hasher.VerifyHashedPassword(user, user.PasswordHash[PasswordFormat.Length..], password);
                if (result == PasswordVerificationResult.Failed) return false;
                if (result == PasswordVerificationResult.SuccessRehashNeeded)
                    user.PasswordHash = HashPassword(user, password);
                return true;
            }
            catch (FormatException) { return false; }
        }

        // Existing account: only a successful legacy login converts its stored password.
        var stored = System.Text.Encoding.UTF8.GetBytes(user.PasswordHash);
        var supplied = System.Text.Encoding.UTF8.GetBytes(password);
        if (!CryptographicOperations.FixedTimeEquals(stored, supplied)) return false;
        user.PasswordHash = HashPassword(user, password);
        return true;
    }
}
