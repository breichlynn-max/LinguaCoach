// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Operator;

// This class represents one correction item returned
// in the operator session details response.
public class OperatorSessionCorrectionResponse
{
    // This stores the correction ID.
    public Guid CorrectionId { get; set; }

    // This stores the related utterance ID if any.
    public Guid? UtteranceId { get; set; }

    // This stores the original text.
    public string SourceText { get; set; } = string.Empty;

    // This stores the corrected text.
    public string CorrectedText { get; set; } = string.Empty;

    // This stores the explanation.
    public string Explanation { get; set; } = string.Empty;

    // This stores the correction type.
    public string CorrectionType { get; set; } = string.Empty;

    // This tells whether the correction is approved.
    public bool IsApproved { get; set; }

    // This stores the approval note.
    public string? ApprovalNote { get; set; }

    // This stores when the correction was created.
    public DateTime CreatedAt { get; set; }

    // This stores when it was approved.
    public DateTime? ApprovedAt { get; set; }
}