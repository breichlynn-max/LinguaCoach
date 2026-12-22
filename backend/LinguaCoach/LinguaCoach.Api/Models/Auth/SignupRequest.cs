// quick lil note: this dto file is just the data shape moving in or out of the api.
// This using lets us access the enums from the Domain project
// so the signup request can use the same language and CEFR values.
using LinguaCoach.Domain.Enums;

// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Auth;

// This class represents the data that the mobile app
// will send to the backend when a learner signs up.
public class SignupRequest
{
    // This stores the learner's full name.
    public string FullName { get; set; } = string.Empty;

    // This stores the learner's chosen username.
    public string Username { get; set; } = string.Empty;

    // This stores the learner's email address.
    public string Email { get; set; } = string.Empty;

    // This stores the learner's password.
    // Later we will hash this before saving it.
    public string Password { get; set; } = string.Empty;

    // This stores the repeated password
    // so we can check that both passwords match.
    public string PasswordConfirmation { get; set; } = string.Empty;

    // This stores the learner's preferred interface language.
    public Language PreferredInterfaceLanguage { get; set; }

    // This stores the learner's target learning language.
    public Language TargetLearningLanguage { get; set; }

    // This stores the learner's self-assessed CEFR level.
    public CefrLevel CefrSelfAssessment { get; set; }

    // This stores whether the learner accepted analytics tracking.
    public bool AnalyticsConsent { get; set; }

    // This stores whether the learner accepted audio retention.
    public bool AudioRetentionConsent { get; set; }
}