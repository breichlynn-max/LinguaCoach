// quick lil note: this entity maps app data to the database, so keep it lined up with ef.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

// This namespace tells C# where this entity belongs.
namespace LinguaCoach.Domain.Entities;

// This class represents one review event for an SRS card.
public class SrsReviewLog
{
    // This is the unique identifier of the review log entry.
    public Guid Id { get; set; }

    // This stores the related SRS card ID.
    public Guid SrsCardId { get; set; }

    // This stores the learner's rating.
    // Supported values in your MVP:
    // - Again
    // - Good
    // - Easy
    public string Rating { get; set; } = string.Empty;

    // This stores the interval after the review.
    public int IntervalDaysAfterReview { get; set; }

    // This stores the next review date after the review.
    public DateTime NextReviewAtUtc { get; set; }

    // This stores when the review happened.
    public DateTime ReviewedAtUtc { get; set; }

    // This links the log entry to its SRS card.
    public SrsCard SrsCard { get; set; } = null!;
}