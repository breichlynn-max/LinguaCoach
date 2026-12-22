// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Operator;

// This class represents the request sent by an operator/admin
// when loading the analytics dashboard.
public class OperatorAnalyticsDashboardRequest
{
    // This stores the operator or admin session token.
    public string SessionToken { get; set; } = string.Empty;
}