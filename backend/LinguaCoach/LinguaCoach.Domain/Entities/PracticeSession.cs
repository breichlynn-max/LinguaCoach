// quick lil note: this entity maps app data to the database, so keep it lined up with ef.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

// This namespace tells C# where this file belongs.
namespace LinguaCoach.Domain.Entities;

// This class represents one tracked practice session.
// A learner starts a session by choosing a scenario.
public class PracticeSession
{
    // This is the unique identifier of the practice session.
    public Guid Id { get; set; }

    // This stores the learner user ID who started the session.
    public Guid UserId { get; set; }

    // This stores the scenario ID chosen for the session.
    public Guid ScenarioId { get; set; }

    // This stores when the practice session started.
    public DateTime StartedAt { get; set; }

    // This stores when the practice session ended.
    // It is nullable because the session may still be active.
    public DateTime? EndedAt { get; set; }

    // This stores the overall score for the session.
    // It is nullable because the session may not be scored yet.
    public decimal? OverallScore { get; set; }

    // This tells whether the session is completed.
    public bool IsCompleted { get; set; }

    // This navigation property links the session to the learner user.
    public User User { get; set; } = null!;

    // This navigation property links the session to the chosen scenario.
    public Scenario Scenario { get; set; } = null!;

    // This navigation property stores all utterances
    // that belong to this practice session.
    public ICollection<Utterance> Utterances { get; set; } = new List<Utterance>();

    // This navigation property stores all corrections
    // that belong to this practice session.
    public ICollection<Correction> Corrections { get; set; } = new List<Correction>();
}