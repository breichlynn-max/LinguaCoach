// quick lil note: this entity maps app data to the database, so keep it lined up with ef.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

// This namespace tells C# where this entity belongs.
namespace LinguaCoach.Domain.Entities;

// This class represents one SRS card for a learner.
// Cards can come from approved corrections and will later
// appear in the learner's review queue.
public class SrsCard
{
    // This is the unique identifier of the SRS card.
    public Guid Id { get; set; }

    // This stores the learner user ID who owns the card.
    public Guid UserId { get; set; }

    // This optionally links the card to a correction.
    public Guid? CorrectionId { get; set; }

    // This stores the prompt shown to the learner.
    public string FrontText { get; set; } = string.Empty;

    // This stores the answer/explanation shown after reveal.
    public string BackText { get; set; } = string.Empty;

    // This stores the current interval in days.
    public int IntervalDays { get; set; }

    // This stores the current ease factor.
    public decimal EaseFactor { get; set; }

    // This stores when the card is next due for review.
    public DateTime NextReviewAtUtc { get; set; }

    // This stores how many reviews were completed.
    public int ReviewCount { get; set; }

    // This stores whether the card is active.
    public bool IsActive { get; set; }

    // This stores when the card was created.
    public DateTime CreatedAt { get; set; }

    // This stores when the card was last updated.
    public DateTime UpdatedAt { get; set; }

    // This links the card to its learner.
    public User User { get; set; } = null!;

    // This optionally links the card to its source correction.
    public Correction? Correction { get; set; }

    // This stores all review log entries for this card.
    public ICollection<SrsReviewLog> ReviewLogs { get; set; } = new List<SrsReviewLog>();
}