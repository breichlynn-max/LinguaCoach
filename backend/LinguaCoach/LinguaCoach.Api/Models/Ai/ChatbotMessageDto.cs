// quick lil note: this dto file is just the data shape moving in or out of the api.
namespace LinguaCoach.Api.Models.Ai;

// This DTO represents one short message sent to the general AI chatbot.
public sealed class ChatbotMessageDto
{
    // Use "user" for learner messages and "assistant" for AI messages.
    public string Role { get; set; } = string.Empty;

    // The visible message text.
    public string Content { get; set; } = string.Empty;
}
