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

// This sets the base route to /api/operator/corrections
[Route("api/operator/corrections")]
public class OperatorCorrectionsController : ControllerBase
{
    // This private field stores the database context.
    private readonly AppDbContext _context;

    // This constructor receives the database context automatically.
    public OperatorCorrectionsController(AppDbContext context)
    {
        _context = context;
    }

    // This endpoint lists corrections for operator review.
    // Route: POST /api/operator/corrections/list
    [HttpPost("list")]
    public async Task<ActionResult<IEnumerable<OperatorCorrectionListItemResponse>>> List(OperatorCorrectionsListRequest request)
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

        // Start the correction query.
        var query = _context.Corrections.AsQueryable();

        // Apply optional session filter.
        if (request.SessionId.HasValue)
        {
            query = query.Where(c => c.PracticeSessionId == request.SessionId.Value);
        }

        // Apply optional approval filter.
        if (request.IsApproved.HasValue)
        {
            query = query.Where(c => c.IsApproved == request.IsApproved.Value);
        }

        // Build the response list.
        var corrections = await query
            .OrderByDescending(c => c.CreatedAt)
            .Select(c => new OperatorCorrectionListItemResponse
            {
                CorrectionId = c.Id,
                PracticeSessionId = c.PracticeSessionId,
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

        // Return HTTP 200 OK with the corrections list.
        return Ok(corrections);
    }

    // This endpoint approves a correction.
    // Route: POST /api/operator/corrections/approve
    [HttpPost("approve")]
    public async Task<ActionResult<ApproveCorrectionResponse>> Approve(ApproveCorrectionRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Check that the correction ID was provided.
        if (request.CorrectionId == Guid.Empty)
        {
            return BadRequest("Correction ID is required.");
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

        // Find the correction.
        var correction = await _context.Corrections.FirstOrDefaultAsync(c =>
            c.Id == request.CorrectionId);

        // If not found, return 404.
        if (correction == null)
        {
            return NotFound("Correction not found.");
        }

        // If already approved, return BadRequest.
        if (correction.IsApproved)
        {
            return BadRequest("Correction is already approved.");
        }

        // Mark it as approved.
        correction.IsApproved = true;

        // Save the operator note if provided.
        correction.ApprovalNote = string.IsNullOrWhiteSpace(request.ApprovalNote)
            ? null
            : request.ApprovalNote.Trim();

        // Save when approval happened.
        correction.ApprovedAt = DateTime.UtcNow;

        // Save the changes.
        await _context.SaveChangesAsync();

        // Build the response.
        var response = new ApproveCorrectionResponse
        {
            CorrectionId = correction.Id,
            IsApproved = correction.IsApproved,
            ApprovalNote = correction.ApprovalNote,
            ApprovedAt = correction.ApprovedAt.Value,
            Message = "Correction approved successfully."
        };

        // Return HTTP 200 OK.
        return Ok(response);
    }
}