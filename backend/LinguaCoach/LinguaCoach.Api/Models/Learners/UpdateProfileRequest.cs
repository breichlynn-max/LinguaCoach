// quick lil note: this dto file is just the data shape moving in or out of the api.
// This using lets us access the enums used by the User entity.
using LinguaCoach.Domain.Enums;

// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Learners;

// This class represents the data sent by the client
// when updating the learner profile.
public class UpdateProfileRequest
{
    // This stores the current session token.
    public string SessionToken { get; set; } = string.Empty;

    // This stores the updated full name.
    public string FullName { get; set; } = string.Empty;

    // This stores the updated preferred interface language.
    public Language PreferredInterfaceLanguage { get; set; }

    // This stores the updated target learning language.
    public Language TargetLearningLanguage { get; set; }

    // This stores the updated CEFR self-assessment.
    public CefrLevel CefrSelfAssessment { get; set; }

    // This stores the updated analytics consent.
    public bool AnalyticsConsent { get; set; }

    // This stores the updated audio retention consent.
    public bool AudioRetentionConsent { get; set; }
}