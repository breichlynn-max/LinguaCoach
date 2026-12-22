// quick lil note: starter scenario helper code lives here so learners always have basics ready.
// Interface for the service that guarantees starter practice scenarios exist for each learner.
namespace LinguaCoach.Api.Services.Scenarios;

public interface IBasicScenarioService
{
    // Ensures the starter Restaurant, Hotel, and Pharmacy scenarios are available
    // in the learner's target language and CEFR level.
    Task EnsureBasicScenariosForLearnerAsync(Guid userId, CancellationToken cancellationToken = default);
}
