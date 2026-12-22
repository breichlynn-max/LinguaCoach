// quick lil note: starter scenario helper code lives here so learners always have basics ready.
using LinguaCoach.Domain.Entities;
using LinguaCoach.Domain.Enums;
using LinguaCoach.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace LinguaCoach.Api.Services.Scenarios;

public sealed class BasicScenarioService : IBasicScenarioService
{
    private const string RestaurantTitle = "Ordering at a Restaurant";
    private const string HotelTitle = "Hotel Check-in";
    private const string PharmacyTitle = "Asking for Medicine at a Pharmacy";

    private readonly AppDbContext _context;

    public BasicScenarioService(AppDbContext context)
    {
        _context = context;
    }

    public async Task EnsureBasicScenariosForLearnerAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var learner = await _context.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(user => user.Id == userId, cancellationToken);

        if (learner == null || learner.Role != Role.Learner)
        {
            return;
        }

        // The current schema stores scenarios globally, not per learner.
        // We create the three starter templates for the learner's language and
        // CEFR level, then the list endpoint filters by those preferences.
        await EnsureBasicScenariosAsync(
            learner.TargetLearningLanguage,
            learner.CefrSelfAssessment,
            cancellationToken);
    }

    private async Task EnsureBasicScenariosAsync(
        Language language,
        CefrLevel cefrLevel,
        CancellationToken cancellationToken)
    {
        var templates = BuildTemplates(language, cefrLevel);
        var titles = templates.Select(template => template.Title).ToArray();

        var existingScenarios = await _context.Scenarios
            .Where(scenario =>
                scenario.Language == language &&
                scenario.CefrLevel == cefrLevel &&
                titles.Contains(scenario.Title))
            .ToListAsync(cancellationToken);

        foreach (var template in templates)
        {
            var scenario = existingScenarios
                .OrderBy(item => item.CreatedAt)
                .FirstOrDefault(item => item.Title == template.Title);

            if (scenario == null)
            {
                _context.Scenarios.Add(new Scenario
                {
                    Id = Guid.NewGuid(),
                    Title = template.Title,
                    Language = language,
                    CefrLevel = cefrLevel,
                    Goals = template.Goal,
                    Hints = template.Hints,
                    Vocabulary = template.Vocabulary,
                    Instructions = template.Instructions,
                    IsArchived = false,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                });

                continue;
            }

            // Keep the starter scenarios broad and demo-ready if an older
            // version already exists locally.
            scenario.Goals = template.Goal;
            scenario.Hints = template.Hints;
            scenario.Vocabulary = template.Vocabulary;
            scenario.Instructions = template.Instructions;
            scenario.IsArchived = false;
            scenario.UpdatedAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync(cancellationToken);
    }

    private static IReadOnlyList<BasicScenarioTemplate> BuildTemplates(
        Language language,
        CefrLevel cefrLevel)
    {
        return
        [
            BuildRestaurantTemplate(language, cefrLevel),
            BuildHotelTemplate(language, cefrLevel),
            BuildPharmacyTemplate(language, cefrLevel)
        ];
    }

    private static BasicScenarioTemplate BuildRestaurantTemplate(
        Language language,
        CefrLevel cefrLevel)
    {
        const string goal = "Practice ordering food and drinks politely.";
        const string learnerRole = "Customer";
        const string linaRole = "Waiter/Waitress";
        const string situation =
            "The learner is at a restaurant or cafe and wants to ask for the menu, order food or drinks, ask about ingredients, ask about the bill, or thank the waiter.";
        const string possibleIntents =
            "greet the waiter; ask for the menu/card; order food; order drinks; ask for sugar/water; ask for a recommendation; ask about ingredients; ask about price; ask for the bill; thank the waiter";
        var usefulPhrases = BuildRestaurantPhrases(language);
        var openingPrompt = language == Language.French
            ? "Bonjour ! Bienvenue. Voulez-vous voir la carte ?"
            : "Hello! Welcome. Would you like to see the menu?";

        return BuildTemplate(
            RestaurantTitle,
            goal,
            language,
            cefrLevel,
            learnerRole,
            linaRole,
            situation,
            possibleIntents,
            usefulPhrases,
            openingPrompt);
    }

    private static BasicScenarioTemplate BuildHotelTemplate(
        Language language,
        CefrLevel cefrLevel)
    {
        const string goal =
            "Practice checking in at a hotel and asking about room details.";
        const string learnerRole = "Hotel guest";
        const string linaRole = "Receptionist";
        const string situation =
            "The learner arrives at a hotel and wants to check in, confirm reservation, show passport, ask about breakfast, room number, Wi-Fi, or checkout time.";
        const string possibleIntents =
            "greet receptionist; say they have a reservation; give passport/reservation; ask about room; ask about breakfast; ask about Wi-Fi; ask about checkout time; thank receptionist";
        var usefulPhrases = BuildHotelPhrases(language);
        var openingPrompt = language == Language.French
            ? "Bonjour, bienvenue a l'hotel. Avez-vous une reservation ?"
            : "Hello, welcome to the hotel. Do you have a reservation?";

        return BuildTemplate(
            HotelTitle,
            goal,
            language,
            cefrLevel,
            learnerRole,
            linaRole,
            situation,
            possibleIntents,
            usefulPhrases,
            openingPrompt);
    }

    private static BasicScenarioTemplate BuildPharmacyTemplate(
        Language language,
        CefrLevel cefrLevel)
    {
        const string goal =
            "Practice describing symptoms and asking for medicine politely.";
        const string learnerRole = "Customer/Patient";
        const string linaRole = "Pharmacist";
        const string situation =
            "The learner is at a pharmacy and wants to describe symptoms, ask for medicine, ask about dosage, price, allergies, or whether a doctor is needed.";
        const string possibleIntents =
            "greet pharmacist; describe pain/symptoms; ask for medicine; ask about dosage; ask about price; mention fever/allergies; ask if doctor is needed; thank pharmacist";
        var usefulPhrases = BuildPharmacyPhrases(language);
        var openingPrompt = language == Language.French
            ? "Bonjour. Comment puis-je vous aider aujourd'hui ?"
            : "Hello. How can I help you today?";

        return BuildTemplate(
            PharmacyTitle,
            goal,
            language,
            cefrLevel,
            learnerRole,
            linaRole,
            situation,
            possibleIntents,
            usefulPhrases,
            openingPrompt);
    }

    private static BasicScenarioTemplate BuildTemplate(
        string title,
        string goal,
        Language language,
        CefrLevel cefrLevel,
        string learnerRole,
        string linaRole,
        string situation,
        string possibleIntents,
        string usefulPhrases,
        string openingPrompt)
    {
        var hints = $"""
        LearnerRole: {learnerRole}
        LinaRole: {linaRole}
        PossibleIntents: {possibleIntents}
        Start with: {openingPrompt}
        """;

        var instructions = $"""
        TargetLanguage: {language}
        CEFR: {cefrLevel}
        LearnerRole: {learnerRole}
        LinaRole: {linaRole}
        Situation: {situation}
        Goal: {goal}
        UsefulPhrases: {usefulPhrases}
        PossibleIntents: {possibleIntents}
        ConversationRules:
        - Lina Coach is the natural other speaker in this scenario, never the learner.
        - Lina Coach replies only in {language}.
        - Lina Coach keeps replies short and appropriate for {cefrLevel}.
        - Lina Coach continues from the latest learner message.
        - Lina Coach uses the previous question to understand short answers like yes, no, of course, sure, or here it is.
        - Lina Coach should support relevant learner answers without forcing one fixed script.
        - Small learner mistakes should produce correction metadata while the roleplay continues.
        OpeningPrompt: {openingPrompt}
        """;

        return new BasicScenarioTemplate(
            title,
            goal,
            hints,
            usefulPhrases,
            instructions);
    }

    private static string BuildRestaurantPhrases(Language language)
    {
        return language switch
        {
            Language.French =>
                "Je voudrais..., Est-ce que je peux avoir... ?, La carte, s'il vous plait., Combien ca coute ?, Merci.",
            Language.Arabic =>
                "اريد..., هل يمكنني الحصول على...؟, القائمة من فضلك., كم السعر؟, شكرا.",
            Language.Spanish =>
                "Quisiera..., Puedo tener...?, El menu, por favor., Cuanto cuesta?, Gracias.",
            Language.German =>
                "Ich mochte..., Kann ich ... haben?, Die Speisekarte, bitte., Wie viel kostet das?, Danke.",
            _ =>
                "menu, coffee, water, sugar, bill, thank you"
        };
    }

    private static string BuildHotelPhrases(Language language)
    {
        return language switch
        {
            Language.French =>
                "J'ai une reservation., Voici mon passeport., Quel est le numero de la chambre ?, Le petit-dejeuner est inclus ?, Merci.",
            Language.Arabic =>
                "لدي حجز., هذا جواز سفري., ما رقم الغرفة؟, هل الفطور مشمول؟, شكرا.",
            Language.Spanish =>
                "Tengo una reserva., Aqui esta mi pasaporte., Cual es el numero de la habitacion?, Esta incluido el desayuno?, Gracias.",
            Language.German =>
                "Ich habe eine Reservierung., Hier ist mein Pass., Wie lautet die Zimmernummer?, Ist Fruhstuck inbegriffen?, Danke.",
            _ =>
                "reservation, passport, room, breakfast, Wi-Fi, checkout"
        };
    }

    private static string BuildPharmacyPhrases(Language language)
    {
        return language switch
        {
            Language.French =>
                "J'ai mal a la tete., Je voudrais un medicament., Quelle dose dois-je prendre ?, Combien ca coute ?, Dois-je voir un medecin ?",
            Language.Arabic =>
                "اشعر بألم في الرأس., اريد دواء., ما الجرعة؟, كم السعر؟, هل يجب ان ارى طبيبا؟",
            Language.Spanish =>
                "Me duele la cabeza., Quisiera un medicamento., Que dosis debo tomar?, Cuanto cuesta?, Debo ver a un medico?",
            Language.German =>
                "Ich habe Kopfschmerzen., Ich mochte ein Medikament., Welche Dosis soll ich nehmen?, Wie viel kostet es?, Soll ich einen Arzt sehen?",
            _ =>
                "headache, fever, medicine, allergy, dosage, price"
        };
    }

    private sealed record BasicScenarioTemplate(
        string Title,
        string Goal,
        string Hints,
        string Vocabulary,
        string Instructions);
}
