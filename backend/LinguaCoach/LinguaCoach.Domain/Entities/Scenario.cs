// quick lil note: this entity maps app data to the database, so keep it lined up with ef.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
// This using lets us access the Language and CefrLevel enums
// that we already created in the Domain project.
using LinguaCoach.Domain.Enums;

// This namespace tells C# where this file belongs.
namespace LinguaCoach.Domain.Entities;

// This class represents a conversation scenario in LinguaCoach.
// Learners will choose from these scenarios when starting practice.
public class Scenario
{
    // This is the unique identifier of the scenario.
    public Guid Id { get; set; }

    // This stores the scenario title shown to users.
    public string Title { get; set; } = string.Empty;

    // This stores the language used for the scenario.
    public Language Language { get; set; }

    // This stores the target CEFR level of the scenario.
    public CefrLevel CefrLevel { get; set; }

    // This stores the learning goals of the scenario.
    public string Goals { get; set; } = string.Empty;

    // This stores hints that may help the learner.
    public string Hints { get; set; } = string.Empty;

    // This stores useful vocabulary for the scenario.
    public string Vocabulary { get; set; } = string.Empty;

    // This stores the scenario instructions.
    public string Instructions { get; set; } = string.Empty;

    // This tells whether the scenario is archived.
    // Archived scenarios should not appear in new learner selections.
    public bool IsArchived { get; set; }

    // This stores when the scenario was created.
    public DateTime CreatedAt { get; set; }

    // This stores when the scenario was last updated.
    public DateTime UpdatedAt { get; set; }
    // This navigation property stores all practice sessions
    // created from this scenario.
    public ICollection<PracticeSession> PracticeSessions { get; set; } = new List<PracticeSession>();
}
