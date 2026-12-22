// quick lil note: tiny enum list here, shared meaning for backend values.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

// This namespace tells C# where this enum belongs.
namespace LinguaCoach.Domain.Enums;

// This enum defines the CEFR self-assessment levels
// used by learners in the application.
public enum CefrLevel
{
    A1 = 1,
    A2 = 2,
    B1 = 3,
    B2 = 4,
    C1 = 5,
    C2 = 6
}