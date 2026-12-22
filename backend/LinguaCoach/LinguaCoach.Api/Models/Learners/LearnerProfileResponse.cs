// quick lil note: this dto file is just the data shape moving in or out of the api.
// This using lets us access the enums used by the User entity.
using LinguaCoach.Domain.Enums;

// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Learners;

// This class represents the learner profile data
// returned by the API.
public class LearnerProfileResponse
{
    // This stores the learner's unique ID.
    public Guid Id { get; set; }

    // This stores the learner's full name.
    public string FullName { get; set; } = string.Empty;

    // This stores the learner's username.
    public string Username { get; set; } = string.Empty;

    // This stores the learner's email address.
    public string Email { get; set; } = string.Empty;

    // This stores the learner's role.
    public Role Role { get; set; }

    // This stores the preferred interface language.
    public Language PreferredInterfaceLanguage { get; set; }

    // This stores the target learning language.
    public Language TargetLearningLanguage { get; set; }

    // This stores the learner's CEFR self-assessment.
    public CefrLevel CefrSelfAssessment { get; set; }

    // This stores whether analytics consent was given.
    public bool AnalyticsConsent { get; set; }

    // This stores whether audio retention consent was given.
    public bool AudioRetentionConsent { get; set; }

    // This stores when the account was created.
    public DateTime CreatedAt { get; set; }

    // This stores when the account was last updated.
    public DateTime UpdatedAt { get; set; }
}