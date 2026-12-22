// quick lil note: this entity maps app data to the database, so keep it lined up with ef.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

// This namespace tells C# where this entity belongs.
namespace LinguaCoach.Domain.Entities;

// This class represents one utterance (one conversation turn)
// inside a practice session.
public class Utterance
{
    // This is the unique identifier of the utterance.
    public Guid Id { get; set; }

    // This stores the practice session to which this utterance belongs.
    public Guid PracticeSessionId { get; set; }

    // This stores who produced the utterance.
    // Examples:
    // - learner
    // - tutor
    public string Speaker { get; set; } = string.Empty;

    // This stores the text content of the utterance.
    public string Text { get; set; } = string.Empty;

    // This stores the order of the utterance inside the session.
    // Example:
    // 1 = first turn
    // 2 = second turn
    public int SequenceNumber { get; set; }

    // This stores when the utterance was created.
    public DateTime CreatedAt { get; set; }

    // This navigation property links the utterance
    // to its parent practice session.
    public PracticeSession PracticeSession { get; set; } = null!;

    // This navigation property stores all corrections
    // that belong to this practice session.
    public ICollection<Correction> Corrections { get; set; } = new List<Correction>();
}