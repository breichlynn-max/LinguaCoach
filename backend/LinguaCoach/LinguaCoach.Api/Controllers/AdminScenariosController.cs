// quick lil note: this controller catches api calls and sends them to the right backend logic.

// Create a scenario
// Update a scenario
// Archive a scenario
// Restore an archived scenario
using LinguaCoach.Api.Models.Admin;

// This using lets us access the Scenario entity.
using LinguaCoach.Domain.Entities;

// This using lets us access the Role enum.
using LinguaCoach.Domain.Enums;

// This using lets us access the database context.
using LinguaCoach.Infrastructure.Persistence;

// This using gives us ASP.NET Core MVC features.
using Microsoft.AspNetCore.Mvc;

// This using gives us access to Entity Framework async methods.
using Microsoft.EntityFrameworkCore;

// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Controllers;

// This marks the class as an API controller.
[ApiController]

// This sets the base route to /api/admin/scenarios
[Route("api/admin/scenarios")]
public class AdminScenariosController : ControllerBase
{
    // This private field stores the database context.
    private readonly AppDbContext _context;

    // This constructor receives the database context automatically.
    public AdminScenariosController(AppDbContext context)
    {
        _context = context;
    }

    // This private helper checks whether the current session belongs to
    // an operator or admin user who can manage scenarios.
    private async Task<User?> GetScenarioManagerUserAsync(string sessionToken)
    {
        // Look for an active session and load the related user.
        var authSession = await _context.AuthSessions
            .Include(s => s.User)
            .FirstOrDefaultAsync(s =>
                s.SessionToken == sessionToken &&
                !s.IsRevoked &&
                s.ExpiresAtUtc > DateTime.UtcNow);

        // If no valid session exists, return null.
        if (authSession == null)
        {
            return null;
        }

        // Allow both Operator and Admin roles for scenario management.
        if (authSession.User.Role != Role.Operator && authSession.User.Role != Role.Admin)
        {
            return null;
        }

        // Return the authenticated admin user.
        return authSession.User;
    }

    // This endpoint creates a new scenario.
    // Route: POST /api/admin/scenarios/create
    [HttpPost("create")]
    public async Task<ActionResult<CreateScenarioResponse>> Create(CreateScenarioRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Check that the title was provided.
        if (string.IsNullOrWhiteSpace(request.Title))
        {
            return BadRequest("Title is required.");
        }

        // Check that the goals were provided.
        if (string.IsNullOrWhiteSpace(request.Goals))
        {
            return BadRequest("Goals are required.");
        }

        // Check that the hints were provided.
        if (string.IsNullOrWhiteSpace(request.Hints))
        {
            return BadRequest("Hints are required.");
        }

        // Check that the vocabulary was provided.
        if (string.IsNullOrWhiteSpace(request.Vocabulary))
        {
            return BadRequest("Vocabulary is required.");
        }

        // Check that the instructions were provided.
        if (string.IsNullOrWhiteSpace(request.Instructions))
        {
            return BadRequest("Instructions are required.");
        }

        // Check if the requester is a valid admin.
        var adminUser = await GetScenarioManagerUserAsync(request.SessionToken);

        // If not a valid admin, return Unauthorized.
        if (adminUser == null)
        {
            return Unauthorized("Invalid operator session.");
        }

        // Create the new scenario entity.
        var scenario = new Scenario
        {
            Id = Guid.NewGuid(),
            Title = request.Title.Trim(),
            Language = request.Language,
            CefrLevel = request.CefrLevel,
            Goals = request.Goals.Trim(),
            Hints = request.Hints.Trim(),
            Vocabulary = request.Vocabulary.Trim(),
            Instructions = request.Instructions.Trim(),
            IsArchived = false,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        // Add the scenario to EF Core tracking.
        _context.Scenarios.Add(scenario);

        // Save it to the database.
        await _context.SaveChangesAsync();

        // Build the response.
        var response = new CreateScenarioResponse
        {
            ScenarioId = scenario.Id,
            Message = "Scenario created successfully.",
            CreatedAt = scenario.CreatedAt
        };

        // Return HTTP 200 OK.
        return Ok(response);
    }

    // This endpoint updates an existing scenario.
    // Route: POST /api/admin/scenarios/update
    [HttpPost("update")]
    public async Task<ActionResult<UpdateScenarioResponse>> Update(UpdateScenarioRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Check that the scenario ID was provided.
        if (request.ScenarioId == Guid.Empty)
        {
            return BadRequest("Scenario ID is required.");
        }

        // Check that the title was provided.
        if (string.IsNullOrWhiteSpace(request.Title))
        {
            return BadRequest("Title is required.");
        }

        // Check that the goals were provided.
        if (string.IsNullOrWhiteSpace(request.Goals))
        {
            return BadRequest("Goals are required.");
        }

        // Check that the hints were provided.
        if (string.IsNullOrWhiteSpace(request.Hints))
        {
            return BadRequest("Hints are required.");
        }

        // Check that the vocabulary was provided.
        if (string.IsNullOrWhiteSpace(request.Vocabulary))
        {
            return BadRequest("Vocabulary is required.");
        }

        // Check that the instructions were provided.
        if (string.IsNullOrWhiteSpace(request.Instructions))
        {
            return BadRequest("Instructions are required.");
        }

        // Check if the requester is a valid admin.
        var adminUser = await GetScenarioManagerUserAsync(request.SessionToken);

        // If not a valid admin, return Unauthorized.
        if (adminUser == null)
        {
            return Unauthorized("Invalid operator session.");
        }

        // Find the scenario.
        var scenario = await _context.Scenarios.FirstOrDefaultAsync(s => s.Id == request.ScenarioId);

        // If not found, return 404.
        if (scenario == null)
        {
            return NotFound("Scenario not found.");
        }

        // Update the scenario fields.
        scenario.Title = request.Title.Trim();
        scenario.Language = request.Language;
        scenario.CefrLevel = request.CefrLevel;
        scenario.Goals = request.Goals.Trim();
        scenario.Hints = request.Hints.Trim();
        scenario.Vocabulary = request.Vocabulary.Trim();
        scenario.Instructions = request.Instructions.Trim();
        scenario.UpdatedAt = DateTime.UtcNow;

        // Save changes.
        await _context.SaveChangesAsync();

        // Build the response.
        var response = new UpdateScenarioResponse
        {
            ScenarioId = scenario.Id,
            Message = "Scenario updated successfully.",
            UpdatedAt = scenario.UpdatedAt
        };

        // Return HTTP 200 OK.
        return Ok(response);
    }

    // This endpoint archives a scenario.
    // Route: POST /api/admin/scenarios/archive
    [HttpPost("archive")]
    public async Task<ActionResult<ArchiveScenarioResponse>> Archive(ArchiveScenarioRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Check that the scenario ID was provided.
        if (request.ScenarioId == Guid.Empty)
        {
            return BadRequest("Scenario ID is required.");
        }

        // Check if the requester is a valid admin.
        var adminUser = await GetScenarioManagerUserAsync(request.SessionToken);

        // If not a valid admin, return Unauthorized.
        if (adminUser == null)
        {
            return Unauthorized("Invalid operator session.");
        }

        // Find the scenario.
        var scenario = await _context.Scenarios.FirstOrDefaultAsync(s => s.Id == request.ScenarioId);

        // If not found, return 404.
        if (scenario == null)
        {
            return NotFound("Scenario not found.");
        }

        // Archive the scenario.
        scenario.IsArchived = true;
        scenario.UpdatedAt = DateTime.UtcNow;

        // Save changes.
        await _context.SaveChangesAsync();

        // Build the response.
        var response = new ArchiveScenarioResponse
        {
            ScenarioId = scenario.Id,
            IsArchived = scenario.IsArchived,
            Message = "Scenario archived successfully.",
            UpdatedAt = scenario.UpdatedAt
        };

        // Return HTTP 200 OK.
        return Ok(response);
    }

    // This endpoint restores an archived scenario.
    // Route: POST /api/admin/scenarios/restore
    [HttpPost("restore")]
    public async Task<ActionResult<ArchiveScenarioResponse>> Restore(ArchiveScenarioRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Check that the scenario ID was provided.
        if (request.ScenarioId == Guid.Empty)
        {
            return BadRequest("Scenario ID is required.");
        }

        // Check if the requester is a valid admin.
        var adminUser = await GetScenarioManagerUserAsync(request.SessionToken);

        // If not a valid admin, return Unauthorized.
        if (adminUser == null)
        {
            return Unauthorized("Invalid operator session.");
        }

        // Find the scenario.
        var scenario = await _context.Scenarios.FirstOrDefaultAsync(s => s.Id == request.ScenarioId);

        // If not found, return 404.
        if (scenario == null)
        {
            return NotFound("Scenario not found.");
        }

        // Restore the scenario so learners can see it again if it matches
        // their language and CEFR level.
        scenario.IsArchived = false;
        scenario.UpdatedAt = DateTime.UtcNow;

        // Save changes.
        await _context.SaveChangesAsync();

        // Build the response.
        var response = new ArchiveScenarioResponse
        {
            ScenarioId = scenario.Id,
            IsArchived = scenario.IsArchived,
            Message = "Scenario restored successfully.",
            UpdatedAt = scenario.UpdatedAt
        };

        // Return HTTP 200 OK.
        return Ok(response);
    }
}
