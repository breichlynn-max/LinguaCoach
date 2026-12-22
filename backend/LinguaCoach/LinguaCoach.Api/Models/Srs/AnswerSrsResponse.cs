// quick lil note: this dto file is just the data shape moving in or out of the api.
// This namespace tells C# where this file belongs.
namespace LinguaCoach.Api.Models.Srs;

// This class represents the response returned
// after answering an SRS card.
public class AnswerSrsResponse
{
    public Guid CardId { get; set; }
    public string Rating { get; set; } = string.Empty;
    public int IntervalDays { get; set; }
    public decimal EaseFactor { get; set; }
    public DateTime NextReviewAtUtc { get; set; }
    public int ReviewCount { get; set; }
    public string Message { get; set; } = string.Empty;
}