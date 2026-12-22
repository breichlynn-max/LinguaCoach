// quick lil note: this controller catches api calls and sends them to the right backend logic.
// This using lets us access the operator request and response models.
using LinguaCoach.Api.Models.Operator;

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

// This sets the base route to /api/operator/sessions
[Route("api/operator/sessions")]
public class OperatorSessionsController : ControllerBase
{
    // This private field stores the database context.
    private readonly AppDbContext _context;

    // This constructor receives the database context automatically.
    public OperatorSessionsController(AppDbContext context)
    {
        _context = context;
    }

    // This endpoint lists practice sessions for operators.
    // Route: POST /api/operator/sessions/list
    [HttpPost("list")]
    public async Task<ActionResult<IEnumerable<OperatorSessionListItemResponse>>> List(OperatorSessionsListRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Look for an active operator/admin session.
        var authSession = await _context.AuthSessions
            .Include(s => s.User)
            .FirstOrDefaultAsync(s =>
                s.SessionToken == request.SessionToken &&
                !s.IsRevoked &&
                s.ExpiresAtUtc > DateTime.UtcNow);

        // If no valid session is found, return Unauthorized.
        if (authSession == null)
        {
            return Unauthorized("Invalid or expired session token.");
        }

        // Allow only Operator or Admin.
        if (authSession.User.Role != Role.Operator && authSession.User.Role != Role.Admin)
        {
            return Forbid();
        }

        // Start the query and include related User and Scenario.
        var query = _context.PracticeSessions
            .Include(p => p.User)
            .Include(p => p.Scenario)
            .AsQueryable();

        // Apply optional learner filter.
        if (request.UserId.HasValue)
        {
            query = query.Where(p => p.UserId == request.UserId.Value);
        }

        // Apply optional scenario filter.
        if (request.ScenarioId.HasValue)
        {
            query = query.Where(p => p.ScenarioId == request.ScenarioId.Value);
        }

        // Apply optional completed filter.
        if (request.IsCompleted.HasValue)
        {
            query = query.Where(p => p.IsCompleted == request.IsCompleted.Value);
        }

        // Build the response list, newest first.
        var sessions = await query
            .OrderByDescending(p => p.StartedAt)
            .Select(p => new OperatorSessionListItemResponse
            {
                SessionId = p.Id,
                UserId = p.UserId,
                LearnerFullName = p.User.FullName,
                LearnerUsername = p.User.Username,
                ScenarioId = p.ScenarioId,
                ScenarioTitle = p.Scenario.Title,
                StartedAt = p.StartedAt,
                EndedAt = p.EndedAt,
                OverallScore = p.OverallScore,
                IsCompleted = p.IsCompleted
            })
            .ToListAsync();

        // Keep the operator demo view tidy: if old data already has multiple
        // unfinished sessions for the same learner + scenario, show only the
        // newest unfinished one. Completed attempts still remain visible.
        if (request.IsCompleted != true)
        {
            var visibleSessions = new List<OperatorSessionListItemResponse>();
            var seenActivePairs = new HashSet<string>();

            foreach (var session in sessions)
            {
                if (session.IsCompleted)
                {
                    visibleSessions.Add(session);
                    continue;
                }

                var activeKey = $"{session.UserId}:{session.ScenarioId}";

                if (seenActivePairs.Add(activeKey))
                {
                    visibleSessions.Add(session);
                }
            }

            sessions = visibleSessions;
        }

        // Return HTTP 200 OK with the session list.
        return Ok(sessions);
    }

    // This endpoint returns the details of one practice session for operators.
    // Route: POST /api/operator/sessions/details
    [HttpPost("details")]
    public async Task<ActionResult<OperatorSessionDetailsResponse>> Details(OperatorSessionDetailsRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Check that the session ID was provided.
        if (request.SessionId == Guid.Empty)
        {
            return BadRequest("Session ID is required.");
        }

        // Look for an active operator/admin session.
        var authSession = await _context.AuthSessions
            .Include(s => s.User)
            .FirstOrDefaultAsync(s =>
                s.SessionToken == request.SessionToken &&
                !s.IsRevoked &&
                s.ExpiresAtUtc > DateTime.UtcNow);

        // If no valid session is found, return Unauthorized.
        if (authSession == null)
        {
            return Unauthorized("Invalid or expired session token.");
        }

        // Allow only Operator or Admin.
        if (authSession.User.Role != Role.Operator && authSession.User.Role != Role.Admin)
        {
            return Forbid();
        }

        // Find the requested practice session and load its User and Scenario.
        var practiceSession = await _context.PracticeSessions
            .Include(p => p.User)
            .Include(p => p.Scenario)
            .FirstOrDefaultAsync(p => p.Id == request.SessionId);

        // If not found, return 404.
        if (practiceSession == null)
        {
            return NotFound("Practice session not found.");
        }

        // Load utterances for the session.
        var utterances = await _context.Utterances
            .Where(u => u.PracticeSessionId == practiceSession.Id)
            .OrderBy(u => u.SequenceNumber)
            .Select(u => new OperatorSessionUtteranceResponse
            {
                UtteranceId = u.Id,
                Speaker = u.Speaker,
                Text = u.Text,
                SequenceNumber = u.SequenceNumber,
                CreatedAt = u.CreatedAt
            })
            .ToListAsync();

        // Load corrections for the session.
        var corrections = await _context.Corrections
            .Where(c => c.PracticeSessionId == practiceSession.Id)
            .OrderBy(c => c.CreatedAt)
            .Select(c => new OperatorSessionCorrectionResponse
            {
                CorrectionId = c.Id,
                UtteranceId = c.UtteranceId,
                SourceText = c.SourceText,
                CorrectedText = c.CorrectedText,
                Explanation = c.Explanation,
                CorrectionType = c.CorrectionType,
                IsApproved = c.IsApproved,
                ApprovalNote = c.ApprovalNote,
                CreatedAt = c.CreatedAt,
                ApprovedAt = c.ApprovedAt
            })
            .ToListAsync();

        // Build the full response.
        var response = new OperatorSessionDetailsResponse
        {
            SessionId = practiceSession.Id,
            UserId = practiceSession.UserId,
            LearnerFullName = practiceSession.User.FullName,
            LearnerUsername = practiceSession.User.Username,
            LearnerEmail = practiceSession.User.Email,
            ScenarioId = practiceSession.ScenarioId,
            ScenarioTitle = practiceSession.Scenario.Title,
            StartedAt = practiceSession.StartedAt,
            EndedAt = practiceSession.EndedAt,
            OverallScore = practiceSession.OverallScore,
            IsCompleted = practiceSession.IsCompleted,
            Utterances = utterances,
            Corrections = corrections
        };

        // Return HTTP 200 OK with the session details.
        return Ok(response);
    }
}
