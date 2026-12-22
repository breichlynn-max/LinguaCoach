// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Operator;

// This class represents the response returned after approving a correction.
public class ApproveCorrectionResponse
{
    public Guid CorrectionId { get; set; }
    public bool IsApproved { get; set; }
    public string? ApprovalNote { get; set; }
    public DateTime ApprovedAt { get; set; }
    public string Message { get; set; } = string.Empty;
}