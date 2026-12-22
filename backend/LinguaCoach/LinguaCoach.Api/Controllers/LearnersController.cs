// quick lil note: this controller catches api calls and sends them to the right backend logic.
// This using lets us access the request and response models
// for learner profile operations.
using LinguaCoach.Api.Models.Learners;

// This using lets profile updates make sure starter scenarios exist.
using LinguaCoach.Api.Services.Scenarios;

// This using lets us access the database context.
using LinguaCoach.Infrastructure.Persistence;

// This using gives us ASP.NET Core MVC features
// like ControllerBase, Route, HttpPost, and ActionResult.
using Microsoft.AspNetCore.Mvc;

// This using gives us access to Entity Framework async methods.
using Microsoft.EntityFrameworkCore;

// This namespace tells C# that this file belongs
// to the Controllers folder inside the API project.
namespace LinguaCoach.Api.Controllers;

// This marks the class as an API controller.
[ApiController]

// This sets the base route to /api/learners
[Route("api/[controller]")]
public class LearnersController : ControllerBase
{
    // This private field stores the database context.
    private readonly AppDbContext _context;

    // This service creates the three basic learner scenarios when needed.
    private readonly IBasicScenarioService _basicScenarioService;

    // This logger helps troubleshoot scenario setup without blocking profile saves.
    private readonly ILogger<LearnersController> _logger;

    // This constructor receives the needed services automatically.
    public LearnersController(
        AppDbContext context,
        IBasicScenarioService basicScenarioService,
        ILogger<LearnersController> logger)
    {
        // Save the injected database context in the private field.
        _context = context;

        // Save the injected starter scenario service in the private field.
        _basicScenarioService = basicScenarioService;

        // Save the injected logger in the private field.
        _logger = logger;
    }

    // This endpoint returns the learner profile
    // linked to a valid session token.
    // Route: POST /api/learners/profile
    [HttpPost("profile")]
    public async Task<ActionResult<LearnerProfileResponse>> GetProfile(ProfileRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Look for an active session that matches the token.
        var session = await _context.AuthSessions
            .Include(s => s.User)
            .FirstOrDefaultAsync(s =>
                s.SessionToken == request.SessionToken &&
                !s.IsRevoked &&
                s.ExpiresAtUtc > DateTime.UtcNow);

        // If no valid session is found, return Unauthorized.
        if (session == null)
        {
            return Unauthorized("Invalid or expired session token.");
        }

        // Get the linked user from the session.
        var user = session.User;

        // Convert the user entity into a response model.
        var response = new LearnerProfileResponse
        {
            // Copy the user ID.
            Id = user.Id,

            // Copy the full name.
            FullName = user.FullName,

            // Copy the username.
            Username = user.Username,

            // Copy the email.
            Email = user.Email,

            // Copy the role.
            Role = user.Role,

            // Copy the preferred interface language.
            PreferredInterfaceLanguage = user.PreferredInterfaceLanguage,

            // Copy the target learning language.
            TargetLearningLanguage = user.TargetLearningLanguage,

            // Copy the CEFR self-assessment.
            CefrSelfAssessment = user.CefrSelfAssessment,

            // Copy the analytics consent.
            AnalyticsConsent = user.AnalyticsConsent,

            // Copy the audio retention consent.
            AudioRetentionConsent = user.AudioRetentionConsent,

            // Copy the created date.
            CreatedAt = user.CreatedAt,

            // Copy the updated date.
            UpdatedAt = user.UpdatedAt
        };

        // Return HTTP 200 OK with the learner profile.
        return Ok(response);
    }
    // This endpoint updates the learner profile
    // linked to a valid session token.
    // Route: POST /api/learners/update-profile
    [HttpPost("update-profile")]
    public async Task<ActionResult<LearnerProfileResponse>> UpdateProfile(UpdateProfileRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Check that the full name was provided.
        if (string.IsNullOrWhiteSpace(request.FullName))
        {
            return BadRequest("Full name is required.");
        }

        // Look for an active session that matches the token.
        var session = await _context.AuthSessions
            .Include(s => s.User)
            .FirstOrDefaultAsync(s =>
                s.SessionToken == request.SessionToken &&
                !s.IsRevoked &&
                s.ExpiresAtUtc > DateTime.UtcNow);

        // If no valid session is found, return Unauthorized.
        if (session == null)
        {
            return Unauthorized("Invalid or expired session token.");
        }

        // Get the linked user from the session.
        var user = session.User;

        // Update the allowed profile fields.
        user.FullName = request.FullName;
        user.PreferredInterfaceLanguage = request.PreferredInterfaceLanguage;
        user.TargetLearningLanguage = request.TargetLearningLanguage;
        user.CefrSelfAssessment = request.CefrSelfAssessment;
        user.AnalyticsConsent = request.AnalyticsConsent;
        user.AudioRetentionConsent = request.AudioRetentionConsent;

        // Update the last modified timestamp.
        user.UpdatedAt = DateTime.UtcNow;

        // Save the updated user to the database.
        await _context.SaveChangesAsync();

        try
        {
            await _basicScenarioService.EnsureBasicScenariosForLearnerAsync(
                user.Id,
                HttpContext.RequestAborted);
        }
        catch (Exception ex)
        {
            // The scenario list endpoint also retries this setup, so a profile
            // update should not fail only because starter scenario setup did.
            _logger.LogError(
                ex,
                "Failed to ensure basic scenarios after learner profile update for {UserId}.",
                user.Id);
        }

        // Convert the updated user into a response model.
        var response = new LearnerProfileResponse
        {
            // Copy the user ID.
            Id = user.Id,

            // Copy the updated full name.
            FullName = user.FullName,

            // Copy the username.
            Username = user.Username,

            // Copy the email.
            Email = user.Email,

            // Copy the role.
            Role = user.Role,

            // Copy the preferred interface language.
            PreferredInterfaceLanguage = user.PreferredInterfaceLanguage,

            // Copy the target learning language.
            TargetLearningLanguage = user.TargetLearningLanguage,

            // Copy the CEFR self-assessment.
            CefrSelfAssessment = user.CefrSelfAssessment,

            // Copy the analytics consent.
            AnalyticsConsent = user.AnalyticsConsent,

            // Copy the audio retention consent.
            AudioRetentionConsent = user.AudioRetentionConsent,

            // Copy the created date.
            CreatedAt = user.CreatedAt,

            // Copy the updated date.
            UpdatedAt = user.UpdatedAt
        };

        // Return HTTP 200 OK with the updated learner profile.
        return Ok(response);
    }
}
