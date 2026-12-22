// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Learners;

// This class represents the request sent by the client
// when it wants to retrieve the learner profile.
public class ProfileRequest
{
    // This stores the current session token.
    // The mobile app will send this token after signup or login.
    public string SessionToken { get; set; } = string.Empty;
}