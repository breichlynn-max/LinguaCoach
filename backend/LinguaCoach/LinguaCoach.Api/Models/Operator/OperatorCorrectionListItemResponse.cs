// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Operator;

// This class represents one correction item returned to the operator.
public class OperatorCorrectionListItemResponse
{
    public Guid CorrectionId { get; set; }
    public Guid PracticeSessionId { get; set; }
    public Guid? UtteranceId { get; set; }
    public string SourceText { get; set; } = string.Empty;
    public string CorrectedText { get; set; } = string.Empty;
    public string Explanation { get; set; } = string.Empty;
    public string CorrectionType { get; set; } = string.Empty;
    public bool IsApproved { get; set; }
    public string? ApprovalNote { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ApprovedAt { get; set; }
}