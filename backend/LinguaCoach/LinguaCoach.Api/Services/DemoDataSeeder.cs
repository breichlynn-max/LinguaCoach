using LinguaCoach.Domain.Entities;
using LinguaCoach.Domain.Enums;
using LinguaCoach.Infrastructure.Persistence;
using LinguaCoach.Api.Services.Scenarios;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace LinguaCoach.Api.Services;

public sealed class DemoDataSeeder
{
    private const string PasswordFormat = "identity-v1:";
    private static readonly PasswordHasher<User> PasswordHasher = new();

    private static readonly Guid DemoUserId =
        Guid.Parse("11111111-1111-4111-8111-111111111111");
    private static readonly Guid CompletedSessionId =
        Guid.Parse("22222222-2222-4222-8222-222222222222");
    private static readonly Guid ActiveSessionId =
        Guid.Parse("33333333-3333-4333-8333-333333333333");
    private static readonly Guid CorrectionId =
        Guid.Parse("44444444-4444-4444-8444-444444444444");
    private static readonly Guid SrsCardId =
        Guid.Parse("55555555-5555-4555-8555-555555555555");
    private static readonly Guid SrsReviewLogId =
        Guid.Parse("66666666-6666-4666-8666-666666666666");

    private readonly AppDbContext _context;
    private readonly IBasicScenarioService _basicScenarioService;

    public DemoDataSeeder(
        AppDbContext context,
        IBasicScenarioService basicScenarioService)
    {
        _context = context;
        _basicScenarioService = basicScenarioService;
    }

    public async Task SeedAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        var demoUser = await _context.Users
            .FirstOrDefaultAsync(
                user => user.Email == "demo@linguacoach.local" ||
                        user.Username == "demo",
                cancellationToken);

        if (demoUser is null)
        {
            demoUser = new User
            {
                Id = DemoUserId,
                FullName = "Demo Learner",
                Email = "demo@linguacoach.local",
                Username = "demo",
                Role = Role.Learner,
                PreferredInterfaceLanguage = Language.English,
                TargetLearningLanguage = Language.French,
                CefrSelfAssessment = CefrLevel.A2,
                AnalyticsConsent = true,
                AudioRetentionConsent = false,
                CreatedAt = now.AddDays(-30),
                UpdatedAt = now
            };

            _context.Users.Add(demoUser);
        }

        demoUser.PasswordHash =
            PasswordFormat + PasswordHasher.HashPassword(demoUser, "Demo123!");
        demoUser.FullName = "Demo Learner";
        demoUser.PreferredInterfaceLanguage = Language.English;
        demoUser.TargetLearningLanguage = Language.French;
        demoUser.CefrSelfAssessment = CefrLevel.A2;
        demoUser.AnalyticsConsent = true;
        demoUser.AudioRetentionConsent = false;
        demoUser.UpdatedAt = now;

        await _context.SaveChangesAsync(cancellationToken);
        await _basicScenarioService.EnsureBasicScenariosForLearnerAsync(
            demoUser.Id,
            cancellationToken);

        var restaurant = await _context.Scenarios
            .FirstOrDefaultAsync(
                scenario =>
                    scenario.Language == Language.French &&
                    scenario.CefrLevel == CefrLevel.A2 &&
                    scenario.Title == "Ordering at a Restaurant",
                cancellationToken);
        var hotel = await _context.Scenarios
            .FirstOrDefaultAsync(
                scenario =>
                    scenario.Language == Language.French &&
                    scenario.CefrLevel == CefrLevel.A2 &&
                    scenario.Title == "Hotel Check-in",
                cancellationToken);

        if (restaurant is null || hotel is null)
        {
            throw new InvalidOperationException(
                "Demo scenarios could not be initialized.");
        }

        await EnsureCompletedSessionAsync(
            demoUser.Id,
            restaurant.Id,
            now,
            cancellationToken);
        await EnsureActiveSessionAsync(
            demoUser.Id,
            hotel.Id,
            now,
            cancellationToken);

        await _context.SaveChangesAsync(cancellationToken);
    }

    private async Task EnsureCompletedSessionAsync(
        Guid userId,
        Guid scenarioId,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var session = await _context.PracticeSessions
            .FirstOrDefaultAsync(
                item => item.Id == CompletedSessionId,
                cancellationToken);

        if (session is null)
        {
            session = new PracticeSession
            {
                Id = CompletedSessionId,
                UserId = userId,
                ScenarioId = scenarioId,
                StartedAt = now.AddDays(-2).AddHours(-1),
                EndedAt = now.AddDays(-2),
                OverallScore = 82m,
                IsCompleted = true
            };
            _context.PracticeSessions.Add(session);
        }

        await EnsureUtteranceAsync(
            Guid.Parse("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"),
            CompletedSessionId,
            "learner",
            "Bonjour, je voudrais une table pour deux.",
            1,
            now.AddDays(-2).AddHours(-1),
            cancellationToken);
        await EnsureUtteranceAsync(
            Guid.Parse("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"),
            CompletedSessionId,
            "tutor",
            "Bonjour ! Bien sur. Pres de la fenetre ?",
            2,
            now.AddDays(-2).AddHours(-1).AddMinutes(1),
            cancellationToken);
        await EnsureUtteranceAsync(
            Guid.Parse("cccccccc-cccc-4ccc-8ccc-cccccccccccc"),
            CompletedSessionId,
            "learner",
            "Oui, merci.",
            3,
            now.AddDays(-2).AddHours(-1).AddMinutes(2),
            cancellationToken);

        if (!await _context.Corrections.AnyAsync(
                item => item.Id == CorrectionId,
                cancellationToken))
        {
            _context.Corrections.Add(new Correction
            {
                Id = CorrectionId,
                PracticeSessionId = CompletedSessionId,
                UtteranceId = Guid.Parse("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"),
                SourceText = "je voudrais une table pour deux",
                CorrectedText = "je voudrais une table pour deux personnes",
                Explanation = "Add \"personnes\" to make the number of guests explicit.",
                CorrectionType = "vocabulary",
                IsApproved = true,
                ApprovalNote = "Demo seed correction",
                CreatedAt = now.AddDays(-2),
                ApprovedAt = now.AddDays(-2)
            });
        }

        if (!await _context.SrsCards.AnyAsync(
                item => item.Id == SrsCardId,
                cancellationToken))
        {
            _context.SrsCards.Add(new SrsCard
            {
                Id = SrsCardId,
                UserId = userId,
                CorrectionId = CorrectionId,
                FrontText = "How do you say \"a table for two\"?",
                BackText = "une table pour deux personnes",
                IntervalDays = 1,
                EaseFactor = 2.5m,
                NextReviewAtUtc = now.AddHours(-1),
                ReviewCount = 1,
                IsActive = true,
                CreatedAt = now.AddDays(-2),
                UpdatedAt = now
            });
        }

        if (!await _context.SrsReviewLogs.AnyAsync(
                item => item.Id == SrsReviewLogId,
                cancellationToken))
        {
            _context.SrsReviewLogs.Add(new SrsReviewLog
            {
                Id = SrsReviewLogId,
                SrsCardId = SrsCardId,
                Rating = "Good",
                IntervalDaysAfterReview = 1,
                NextReviewAtUtc = now.AddHours(-1),
                ReviewedAtUtc = now.AddDays(-1)
            });
        }
    }

    private async Task EnsureActiveSessionAsync(
        Guid userId,
        Guid scenarioId,
        DateTime now,
        CancellationToken cancellationToken)
    {
        if (!await _context.PracticeSessions.AnyAsync(
                item => item.Id == ActiveSessionId,
                cancellationToken))
        {
            _context.PracticeSessions.Add(new PracticeSession
            {
                Id = ActiveSessionId,
                UserId = userId,
                ScenarioId = scenarioId,
                StartedAt = now.AddHours(-1),
                EndedAt = null,
                OverallScore = null,
                IsCompleted = false
            });
        }

        await EnsureUtteranceAsync(
            Guid.Parse("dddddddd-dddd-4ddd-8ddd-dddddddddddd"),
            ActiveSessionId,
            "tutor",
            "Bonjour, bienvenue a l'hotel. Avez-vous une reservation ?",
            1,
            now.AddHours(-1),
            cancellationToken);
        await EnsureUtteranceAsync(
            Guid.Parse("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee"),
            ActiveSessionId,
            "learner",
            "Oui, au nom de Demo.",
            2,
            now.AddHours(-1).AddMinutes(2),
            cancellationToken);
    }

    private async Task EnsureUtteranceAsync(
        Guid id,
        Guid sessionId,
        string speaker,
        string text,
        int sequence,
        DateTime createdAt,
        CancellationToken cancellationToken)
    {
        if (await _context.Utterances.AnyAsync(
                item => item.Id == id,
                cancellationToken))
        {
            return;
        }

        _context.Utterances.Add(new Utterance
        {
            Id = id,
            PracticeSessionId = sessionId,
            Speaker = speaker,
            Text = text,
            SequenceNumber = sequence,
            CreatedAt = createdAt
        });
    }
}
