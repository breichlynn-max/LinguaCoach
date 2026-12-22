// quick lil note: this dto file is just the data shape moving in or out of the api.
namespace LinguaCoach.Api.Models.Ai;

// This request is used by the learner-facing general AI chatbot.
public sealed class ChatbotRequest
{
    // The learner session token.
    public string SessionToken { get; set; } = string.Empty;

    // The learner's latest message.
    public string Message { get; set; } = string.Empty;

    // Conversation practice uses the saved learning language; help permits explanations.
    public string Mode { get; set; } = "help";

    // Recent chat messages for context. The backend keeps this optional.
    public List<ChatbotMessageDto> ConversationHistory { get; set; } = new();
}
