// quick lil note: this controller catches api calls and sends them to the right backend logic.
// This using lets us access the scenario request and response models.
using LinguaCoach.Api.Models.Scenarios;

// This using lets the list endpoint create starter scenarios when needed.
using LinguaCoach.Api.Services.Scenarios;

// This using lets us check whether the signed-in user is a learner.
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

// This sets the base route to /api/scenarios
[Route("api/[controller]")]
public class ScenariosController : ControllerBase
{
    // This private field stores the database context.
    private readonly AppDbContext _context;

    // This service creates the three basic learner scenarios when needed.
    private readonly IBasicScenarioService _basicScenarioService;

    // This constructor receives the needed services automatically.
    public ScenariosController(
        AppDbContext context,
        IBasicScenarioService basicScenarioService)
    {
        // Save the injected database context in the private field.
        _context = context;

        // Save the injected starter scenario service in the private field.
        _basicScenarioService = basicScenarioService;
    }

    // This endpoint returns the list of active scenarios
    // for an authenticated learner.
    // Route: POST /api/scenarios/list
    [HttpPost("list")]
    public async Task<ActionResult<IEnumerable<ScenarioListItemResponse>>> List(ListScenariosRequest request)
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

        if (session.User.Role == Role.Learner)
        {
            await _basicScenarioService.EnsureBasicScenariosForLearnerAsync(
                session.UserId,
                HttpContext.RequestAborted);
        }

        // Learners should only see active scenarios for their chosen target
        // language and CEFR level. Operators/admins keep the broader list so
        // the management page can show active and archived sections.
        var query = _context.Scenarios.AsQueryable();

        if (session.User.Role == Role.Learner)
        {
            query = query.Where(s =>
                !s.IsArchived &&
                s.Language == session.User.TargetLearningLanguage &&
                s.CefrLevel == session.User.CefrSelfAssessment);
        }

        var scenarioEntities = await query
            .OrderBy(s => s.Title)
            .ThenBy(s => s.CreatedAt)
            .ToListAsync();

        if (session.User.Role == Role.Learner)
        {
            scenarioEntities = scenarioEntities
                .GroupBy(s => new
                {
                    Title = s.Title.Trim().ToLowerInvariant(),
                    s.Language,
                    s.CefrLevel
                })
                .Select(group => group.OrderBy(s => s.CreatedAt).First())
                .OrderBy(s => s.Title)
                .ToList();
        }

        // Convert entity rows into API response models.
        var scenarios = scenarioEntities
            .Select(s => new ScenarioListItemResponse
            {
                // Copy the scenario ID.
                Id = s.Id,

                // Copy the title.
                Title = s.Title,

                // Copy the language.
                Language = s.Language,

                // Copy the CEFR level.
                CefrLevel = s.CefrLevel,

                // Copy the goals.
                Goals = s.Goals,

                // Copy the hints.
                Hints = s.Hints,

                // Copy the vocabulary.
                Vocabulary = s.Vocabulary,

                // Copy the instructions.
                Instructions = s.Instructions,

                // Copy the archive status for operator/admin pages.
                IsArchived = s.IsArchived
            })
            .ToList();

        // Return HTTP 200 OK with the list of scenarios.
        return Ok(scenarios);
    }
}
