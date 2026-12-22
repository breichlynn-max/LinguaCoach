// quick lil note: this entity maps app data to the database, so keep it lined up with ef.
// This using lets us access the enums we created
// for role, language, and CEFR level.
using LinguaCoach.Domain.Enums;
using System.Collections.Generic;

// This namespace tells C# where this entity belongs.
namespace LinguaCoach.Domain.Entities;

// This class represents a user in the system.
// It now matches your documented learner signup structure more closely.
public class User
{
    // This is the unique identifier for the user.
    public Guid Id { get; set; }

    // This stores the user's full name.
    public string FullName { get; set; } = string.Empty;

    // This stores the user's email address.
    public string Email { get; set; } = string.Empty;

    // This stores the user's username.
    public string Username { get; set; } = string.Empty;

    // This stores the hashed password.
    // For now, we will still keep the property name correct as PasswordHash.
    public string PasswordHash { get; set; } = string.Empty;

    // This stores the role of the user in the system.
    public Role Role { get; set; }

    // This stores the user's preferred interface language.
    public Language PreferredInterfaceLanguage { get; set; }

    // This stores the learner's target learning language.
    public Language TargetLearningLanguage { get; set; }

    // This stores the learner's self-assessed CEFR level.
    public CefrLevel CefrSelfAssessment { get; set; }

    // This stores whether the learner agreed to analytics tracking.
    public bool AnalyticsConsent { get; set; }

    // This stores whether the learner agreed to audio retention.
    public bool AudioRetentionConsent { get; set; }

    // This stores when the user account was created.
    public DateTime CreatedAt { get; set; }

    // This stores when the user account was last updated.
    public DateTime UpdatedAt { get; set; }

    // This navigation property stores all authentication sessions
    // that belong to this user.
    public ICollection<AuthSession> AuthSessions { get; set; } = new List<AuthSession>();
    // This navigation property stores all practice sessions
    // that belong to this user.
    public ICollection<PracticeSession> PracticeSessions { get; set; } = new List<PracticeSession>();

    // This navigation property stores all SRS cards
    // that belong to this user.
    public ICollection<SrsCard> SrsCards { get; set; } = new List<SrsCard>();

    // This navigation property stores password reset tokens
    // that belong to this user.
    public ICollection<PasswordResetToken> PasswordResetTokens { get; set; } = new List<PasswordResetToken>();

}
