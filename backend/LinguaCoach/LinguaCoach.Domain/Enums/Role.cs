// quick lil note: tiny enum list here, shared meaning for backend values.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

// This namespace tells C# that this enum belongs
// to the Enums folder inside the Domain project.
namespace LinguaCoach.Domain.Enums;

// This enum defines the possible roles in the system.
// For now, we include the main roles from your project structure.
public enum Role
{
    // Learner is the mobile application user.
    Learner = 1,

    // Operator is the coach/operator using the web portal.
    Operator = 2,

    // Admin is the higher-access operator.
    Admin = 3
}