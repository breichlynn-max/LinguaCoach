// quick lil note: this dto file is just the data shape moving in or out of the api.
using LinguaCoach.Domain.Enums;

namespace LinguaCoach.Api.Models.Ai;

// This request is used when an admin wants the AI
// to generate a scenario and save it directly into the database.
public sealed class GenerateAndSaveScenarioRequest
{
    // The admin session token.
    // We use this to make sure only admins can save AI-generated scenarios.
    public string SessionToken { get; set; } = string.Empty;

    // The language enum used by the database.
    // Example: French
    public Language Language { get; set; }

    // The CEFR level enum used by the database.
    // Example: A2
    public CefrLevel CefrLevel { get; set; }

    // The topic sent to the AI.
    // Example: Restaurant
    public string Topic { get; set; } = string.Empty;

    // Optional learning goal sent to the AI.
    // Example: Practice ordering food politely
    public string? Goal { get; set; }
}