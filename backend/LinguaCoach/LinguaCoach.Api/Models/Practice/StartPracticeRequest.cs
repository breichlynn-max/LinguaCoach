// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Practice;

// This class represents the request sent by the client
// when starting a new tracked practice session.
public class StartPracticeRequest
{
    // This stores the current learner session token.
    public string SessionToken { get; set; } = string.Empty;

    // This stores the scenario selected by the learner.
    public Guid ScenarioId { get; set; }

    // When true, the learner explicitly wants a fresh attempt
    // instead of resuming an unfinished session.
    public bool ForceNewAttempt { get; set; }
}
