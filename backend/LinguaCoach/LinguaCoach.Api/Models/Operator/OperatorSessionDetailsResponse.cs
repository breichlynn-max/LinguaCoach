// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Operator;

// This class represents the full details returned
// when an operator opens one practice session.
public class OperatorSessionDetailsResponse
{
    // This stores the session ID.
    public Guid SessionId { get; set; }

    // This stores the learner user ID.
    public Guid UserId { get; set; }

    // This stores the learner full name.
    public string LearnerFullName { get; set; } = string.Empty;

    // This stores the learner username.
    public string LearnerUsername { get; set; } = string.Empty;

    // This stores the learner email.
    public string LearnerEmail { get; set; } = string.Empty;

    // This stores the scenario ID.
    public Guid ScenarioId { get; set; }

    // This stores the scenario title.
    public string ScenarioTitle { get; set; } = string.Empty;

    // This stores when the session started.
    public DateTime StartedAt { get; set; }

    // This stores when the session ended.
    public DateTime? EndedAt { get; set; }

    // This stores the overall score.
    public decimal? OverallScore { get; set; }

    // This tells whether the session is completed.
    public bool IsCompleted { get; set; }

    // This stores the utterances of the session.
    public List<OperatorSessionUtteranceResponse> Utterances { get; set; } = new();

    // This stores the corrections of the session.
    public List<OperatorSessionCorrectionResponse> Corrections { get; set; } = new();
}