// quick lil note: this controller catches api calls and sends them to the right backend logic.
// This using lets us access the SRS request and response models.
using LinguaCoach.Api.Models.Srs;

// This using lets us access the entity classes.
using LinguaCoach.Domain.Entities;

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

// This sets the base route to /api/srs
[Route("api/[controller]")]
public class SrsController : ControllerBase
{
    // This private field stores the database context.
    private readonly AppDbContext _context;

    // This constructor receives the database context automatically.
    public SrsController(AppDbContext context)
    {
        _context = context;
    }

    // This endpoint returns the learner's due SRS queue.
    // Route: POST /api/srs/queue
    [HttpPost("queue")]
    public async Task<ActionResult<IEnumerable<SrsQueueItemResponse>>> Queue(SrsQueueRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Look for an active learner session.
        var authSession = await _context.AuthSessions.FirstOrDefaultAsync(s =>
            s.SessionToken == request.SessionToken &&
            !s.IsRevoked &&
            s.ExpiresAtUtc > DateTime.UtcNow);

        // If no valid session is found, return Unauthorized.
        if (authSession == null)
        {
            return Unauthorized("Invalid or expired session token.");
        }

        // Query all active cards due now or earlier.
        var queue = await _context.SrsCards
            .Where(c =>
                c.UserId == authSession.UserId &&
                c.IsActive &&
                c.NextReviewAtUtc <= DateTime.UtcNow)
            .OrderBy(c => c.NextReviewAtUtc)
            .Select(c => new SrsQueueItemResponse
            {
                CardId = c.Id,
                CorrectionId = c.CorrectionId,
                FrontText = c.FrontText,
                BackText = c.BackText,
                IntervalDays = c.IntervalDays,
                EaseFactor = c.EaseFactor,
                NextReviewAtUtc = c.NextReviewAtUtc,
                ReviewCount = c.ReviewCount
            })
            .ToListAsync();

        // Return HTTP 200 OK with the queue.
        return Ok(queue);
    }

    // This endpoint answers one SRS card.
    // Route: POST /api/srs/answer
    [HttpPost("answer")]
    public async Task<ActionResult<AnswerSrsResponse>> Answer(AnswerSrsRequest request)
    {
        // Check that the session token was provided.
        if (string.IsNullOrWhiteSpace(request.SessionToken))
        {
            return BadRequest("Session token is required.");
        }

        // Check that the card ID was provided.
        if (request.CardId == Guid.Empty)
        {
            return BadRequest("Card ID is required.");
        }

        // Check that the rating was provided.
        if (string.IsNullOrWhiteSpace(request.Rating))
        {
            return BadRequest("Rating is required.");
        }

        // Normalize the rating value.
        var rating = request.Rating.Trim();

        // Allow only the MVP rating values from your documentation.
        if (rating != "Again" && rating != "Good" && rating != "Easy")
        {
            return BadRequest("Rating must be Again, Good, or Easy.");
        }

        // Look for an active learner session.
        var authSession = await _context.AuthSessions.FirstOrDefaultAsync(s =>
            s.SessionToken == request.SessionToken &&
            !s.IsRevoked &&
            s.ExpiresAtUtc > DateTime.UtcNow);

        // If no valid session is found, return Unauthorized.
        if (authSession == null)
        {
            return Unauthorized("Invalid or expired session token.");
        }

        // Find the card, but only if it belongs to the learner.
        var card = await _context.SrsCards.FirstOrDefaultAsync(c =>
            c.Id == request.CardId &&
            c.UserId == authSession.UserId &&
            c.IsActive);

        // If not found, return 404.
        if (card == null)
        {
            return NotFound("SRS card not found.");
        }

        // Update the card scheduling based on the rating.
        if (rating == "Again")
        {
            // Reset the interval to 1 day for a failed review.
            card.IntervalDays = 1;

            // Slightly reduce ease factor, but do not let it go too low.
            card.EaseFactor = Math.Max(1.30m, card.EaseFactor - 0.20m);
        }
        else if (rating == "Good")
        {
            // Increase interval moderately for a successful review.
            card.IntervalDays = card.IntervalDays <= 0
                ? 1
                : Math.Max(1, (int)Math.Round(card.IntervalDays * (double)card.EaseFactor));

            // Keep ease factor the same for Good.
        }
        else if (rating == "Easy")
        {
            // Increase interval more aggressively for an easy review.
            card.IntervalDays = card.IntervalDays <= 0
                ? 2
                : Math.Max(2, (int)Math.Round(card.IntervalDays * (double)(card.EaseFactor + 0.30m)));

            // Increase ease factor slightly.
            card.EaseFactor += 0.15m;
        }

        // Increase the review count.
        card.ReviewCount += 1;

        // Set the next review time based on the new interval.
        card.NextReviewAtUtc = DateTime.UtcNow.AddDays(card.IntervalDays);

        // Update the last modified timestamp.
        card.UpdatedAt = DateTime.UtcNow;

        // Create a review log entry.
        var reviewLog = new SrsReviewLog
        {
            Id = Guid.NewGuid(),
            SrsCardId = card.Id,
            Rating = rating,
            IntervalDaysAfterReview = card.IntervalDays,
            NextReviewAtUtc = card.NextReviewAtUtc,
            ReviewedAtUtc = DateTime.UtcNow
        };

        // Add the review log to EF Core tracking.
        _context.SrsReviewLogs.Add(reviewLog);

        // Save all changes.
        await _context.SaveChangesAsync();

        // Build the response.
        var response = new AnswerSrsResponse
        {
            CardId = card.Id,
            Rating = rating,
            IntervalDays = card.IntervalDays,
            EaseFactor = card.EaseFactor,
            NextReviewAtUtc = card.NextReviewAtUtc,
            ReviewCount = card.ReviewCount,
            Message = "SRS answer saved successfully."
        };

        // Return HTTP 200 OK with the updated scheduling info.
        return Ok(response);
    }
}