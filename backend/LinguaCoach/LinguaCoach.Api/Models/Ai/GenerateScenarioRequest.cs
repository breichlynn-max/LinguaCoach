// quick lil note: this dto file is just the data shape moving in or out of the api.
using System.ComponentModel.DataAnnotations;

namespace LinguaCoach.Api.Models.Ai;

// This class represents the data sent from Swagger or the frontend
// when the user asks the AI to generate a practice scenario.
public sealed class GenerateScenarioRequest
{
    // The language the learner wants to practice.
    // Example: "French", "English", "Spanish"
    [Required]
    public string TargetLanguage { get; set; } = string.Empty;

    // The learner's CEFR level.
    // Example: "A1", "A2", "B1", "B2"
    [Required]
    public string Level { get; set; } = string.Empty;

    // The real-life situation of the scenario.
    // Example: "Restaurant", "Airport", "Doctor Appointment"
    [Required]
    public string Topic { get; set; } = string.Empty;

    // Optional learning goal.
    // Example: "Practice ordering food politely"
    public string? Goal { get; set; }
}