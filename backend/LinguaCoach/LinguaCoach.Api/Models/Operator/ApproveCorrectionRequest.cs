// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Operator;

// This class represents the request sent by an operator
// when approving a correction.
public class ApproveCorrectionRequest
{
    // This stores the operator session token.
    public string SessionToken { get; set; } = string.Empty;

    // This stores the correction ID to approve.
    public Guid CorrectionId { get; set; }

    // This optionally stores an approval note.
    public string? ApprovalNote { get; set; }
}