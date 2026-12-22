// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Operator;

// This class represents the request sent by an operator
// when listing corrections that need review.
public class OperatorCorrectionsListRequest
{
    // This stores the operator session token.
    public string SessionToken { get; set; } = string.Empty;

    // This optionally filters by practice session ID.
    public Guid? SessionId { get; set; }

    // This optionally filters by approval status.
    public bool? IsApproved { get; set; }
}