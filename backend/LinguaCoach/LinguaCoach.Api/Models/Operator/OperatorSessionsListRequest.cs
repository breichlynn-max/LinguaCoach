// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Operator;

// This class represents the request sent by an operator
// when listing practice sessions.
public class OperatorSessionsListRequest
{
    // This stores the operator session token.
    public string SessionToken { get; set; } = string.Empty;

    // This optionally filters by learner user ID.
    public Guid? UserId { get; set; }

    // This optionally filters by scenario ID.
    public Guid? ScenarioId { get; set; }

    // This optionally filters by completion status.
    public bool? IsCompleted { get; set; }
}