// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Srs;

// This class represents one item returned in the SRS queue.
public class SrsQueueItemResponse
{
    public Guid CardId { get; set; }
    public Guid? CorrectionId { get; set; }
    public string FrontText { get; set; } = string.Empty;
    public string BackText { get; set; } = string.Empty;
    public int IntervalDays { get; set; }
    public decimal EaseFactor { get; set; }
    public DateTime NextReviewAtUtc { get; set; }
    public int ReviewCount { get; set; }
}