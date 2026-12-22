// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Operator;

// This class represents the request sent by an operator
// when opening one specific practice session.
public class OperatorSessionDetailsRequest
{
    // This stores the operator session token.
    public string SessionToken { get; set; } = string.Empty;

    // This stores the session ID to open.
    public Guid SessionId { get; set; }
}