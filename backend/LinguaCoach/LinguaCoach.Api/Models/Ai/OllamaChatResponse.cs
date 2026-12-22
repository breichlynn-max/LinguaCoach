// quick lil note: this dto file is just the data shape moving in or out of the api.
using System.Text.Json.Serialization;

namespace LinguaCoach.Api.Models.Ai;

// This class matches the response returned by Ollama's /api/chat endpoint.
// We only need the "message.content" value because that contains the AI answer.
public sealed class OllamaChatResponse
{
    // Ollama returns a "message" object.
    [JsonPropertyName("message")]
    public OllamaMessage Message { get; set; } = new();
}

// This class represents the message returned by Ollama.
public sealed class OllamaMessage
{
    // Example: "assistant"
    [JsonPropertyName("role")]
    public string Role { get; set; } = string.Empty;

    // This contains the actual AI-generated text.
    [JsonPropertyName("content")]
    public string Content { get; set; } = string.Empty;
}