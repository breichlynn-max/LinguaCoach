// quick lil note: this controller catches api calls and sends them to the right backend logic.
// This using lets us access the operator analytics models.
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

// This sets the base route to /api/operator/analytics
[Route("api/operator/analytics")]
public class OperatorAnalyticsController : ControllerBase
{
    // This private field stores the database context.
    private readonly AppDbContext _context;

    // This constructor receives the database context automatically.
    public OperatorAnalyticsController(AppDbContext context)
    {
        _context = context;
    }

    // This endpoint returns the analytics dashboard data.
    // Route: POST /api/operator/analytics/dashboard
    [HttpPost("dashboard")]
    public async Task<ActionResult<OperatorAnalyticsDashboardResponse>> Dashboard(OperatorAnalyticsDashboardRequest request)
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

        // Count all practice sessions.
        var totalSessions = await _context.PracticeSessions.CountAsync();

        // Count completed practice sessions.
        var completedSessions = await _context.PracticeSessions.CountAsync(p => p.IsCompleted);

        // Count sessions that are still in progress.
        var inProgressSessions = await _context.PracticeSessions.CountAsync(p => !p.IsCompleted);

        // Count distinct learners with at least one practice session.
        var activeLearners = await _context.PracticeSessions
            .Select(p => p.UserId)
            .Distinct()
            .CountAsync();

        // Calculate the average score across sessions that have a score.
        var averageScore = await _context.PracticeSessions
            .Where(p => p.OverallScore.HasValue)
            .Select(p => p.OverallScore)
            .AverageAsync();

        if (averageScore.HasValue)
        {
            averageScore = Math.Round(averageScore.Value, 1);
        }

        // Count all scenarios.
        var totalScenarios = await _context.Scenarios.CountAsync();

        // Count active scenarios.
        var activeScenarios = await _context.Scenarios.CountAsync(s => !s.IsArchived);

        // Count all corrections.
        var totalCorrections = await _context.Corrections.CountAsync();

        // Count approved corrections.
        var approvedCorrections = await _context.Corrections.CountAsync(c => c.IsApproved);

        // Count all SRS cards.
        var totalSrsCards = await _context.SrsCards.CountAsync();

        // Count due active SRS cards.
        var dueSrsCards = await _context.SrsCards.CountAsync(c =>
            c.IsActive &&
            c.NextReviewAtUtc <= DateTime.UtcNow);

        // Build the scenario usage summary.
        var scenarioUsage = await _context.PracticeSessions
            .Include(p => p.Scenario)
            .GroupBy(p => new { p.ScenarioId, p.Scenario.Title })
            .Select(g => new ScenarioUsageItemResponse
            {
                ScenarioId = g.Key.ScenarioId,
                ScenarioTitle = g.Key.Title,
                SessionCount = g.Count()
            })
            .OrderByDescending(x => x.SessionCount)
            .ToListAsync();

        // Build the average score per scenario for completed/scored sessions.
        var scenarioAverageScores = await _context.PracticeSessions
            .Include(p => p.Scenario)
            .Where(p => p.OverallScore.HasValue)
            .GroupBy(p => new { p.ScenarioId, p.Scenario.Title })
            .Select(g => new ScenarioAverageScoreItemResponse
            {
                ScenarioId = g.Key.ScenarioId,
                ScenarioTitle = g.Key.Title,
                AverageScore = g.Average(p => p.OverallScore),
                ScoredSessionCount = g.Count()
            })
            .OrderByDescending(x => x.AverageScore)
            .ToListAsync();

        foreach (var scoreItem in scenarioAverageScores)
        {
            if (scoreItem.AverageScore.HasValue)
            {
                scoreItem.AverageScore = Math.Round(scoreItem.AverageScore.Value, 1);
            }
        }

        // Build recent activity for the analytics page.
        var recentActivity = await _context.PracticeSessions
            .Include(p => p.User)
            .Include(p => p.Scenario)
            .OrderByDescending(p => p.StartedAt)
            .Take(10)
            .Select(p => new RecentActivityItemResponse
            {
                SessionId = p.Id,
                LearnerFullName = p.User.FullName,
                LearnerUsername = p.User.Username,
                ScenarioTitle = p.Scenario.Title,
                StartedAt = p.StartedAt,
                EndedAt = p.EndedAt,
                OverallScore = p.OverallScore,
                IsCompleted = p.IsCompleted
            })
            .ToListAsync();

        // Build the dashboard response.
        var response = new OperatorAnalyticsDashboardResponse
        {
            TotalSessions = totalSessions,
            CompletedSessions = completedSessions,
            InProgressSessions = inProgressSessions,
            ActiveLearners = activeLearners,
            AverageScore = averageScore,
            TotalScenarios = totalScenarios,
            ActiveScenarios = activeScenarios,
            TotalCorrections = totalCorrections,
            ApprovedCorrections = approvedCorrections,
            TotalSrsCards = totalSrsCards,
            DueSrsCards = dueSrsCards,
            ScenarioUsage = scenarioUsage,
            ScenarioAverageScores = scenarioAverageScores,
            RecentActivity = recentActivity
        };

        // Return HTTP 200 OK with the analytics dashboard.
        return Ok(response);
    }
}
