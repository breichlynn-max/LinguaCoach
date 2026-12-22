// quick lil note: this dto file is just the data shape moving in or out of the api.
namespace LinguaCoach.Api.Models.Ai;

// This response is returned by the learner-facing general AI chatbot.
public sealed class ChatbotResponse
{
    public bool IsSimulated { get; set; }

    public string? ModeMessage { get; set; }

    // The AI chatbot answer shown to the learner.
    public string Reply { get; set; } = string.Empty;

    // The Ollama model used for this reply.
    public string Model { get; set; } = string.Empty;

    // When the backend created this response.
    public DateTime CreatedAtUtc { get; set; }
}
