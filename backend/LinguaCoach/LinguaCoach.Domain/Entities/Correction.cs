// quick lil note: this entity maps app data to the database, so keep it lined up with ef.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

// This namespace tells C# where this entity belongs.
namespace LinguaCoach.Domain.Entities;

// This class represents one correction generated during a practice session.
// It can be linked to a whole session and optionally to a specific utterance.
public class Correction
{
    // This is the unique identifier of the correction.
    public Guid Id { get; set; }

    // This stores the practice session to which the correction belongs.
    public Guid PracticeSessionId { get; set; }

    // This optionally stores the utterance to which the correction belongs.
    // It is nullable because some corrections may be attached only to the session.
    public Guid? UtteranceId { get; set; }

    // This stores the original text or mistake.
    public string SourceText { get; set; } = string.Empty;

    // This stores the corrected version.
    public string CorrectedText { get; set; } = string.Empty;

    // This stores an explanation for the correction.
    public string Explanation { get; set; } = string.Empty;

    // This stores the correction category.
    // Examples:
    // - grammar
    // - vocabulary
    // - pronunciation
    public string CorrectionType { get; set; } = string.Empty;

    // This tells whether the correction has been approved by an operator.
    public bool IsApproved { get; set; }

    // This optionally stores the approval note written by the operator.
    public string? ApprovalNote { get; set; }

    // This stores when the correction was created.
    public DateTime CreatedAt { get; set; }

    // This stores when the correction was approved.
    public DateTime? ApprovedAt { get; set; }

    // This navigation property links the correction to its parent practice session.
    public PracticeSession PracticeSession { get; set; } = null!;

    // This navigation property links the correction to its utterance if present.
    public Utterance? Utterance { get; set; }

    // This navigation property stores all SRS cards
    // created from this correction.
    public ICollection<SrsCard> SrsCards { get; set; } = new List<SrsCard>();
}