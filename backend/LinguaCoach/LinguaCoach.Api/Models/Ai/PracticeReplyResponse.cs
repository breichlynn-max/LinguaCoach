// quick lil note: this dto file is just the data shape moving in or out of the api.
namespace LinguaCoach.Api.Models.Ai;

// This response contains the AI reply shown to the learner.
public sealed class PracticeReplyResponse
{
    public bool IsSimulated { get; set; }

    public string? ModeMessage { get; set; }

    // Lina's roleplay answer in the target language.
    public string AiReply { get; set; } = string.Empty;

    // True when the learner wrote mostly in the wrong language.
    // The frontend can still display AiReply as a normal Lina Coach message.
    public bool IsLanguageWarning { get; set; }

    // A short tip for small learner mistakes.
    public string? CorrectionNote { get; set; }

    // A natural corrected version of the learner sentence.
    public string? CorrectedLearnerText { get; set; }

    // The main mistake type used later by SRS/review.
    public string CorrectionType { get; set; } = "none";

    // A small 0-10 quality score for this learner turn.
    public decimal ScoreDelta { get; set; }

    // True when this correction was saved as a learner review card.
    public bool ReviewCardAdded { get; set; }

    // Same value as ReviewCardAdded, named for the learner UI.
    public bool ReviewCardCreated { get; set; }
}
