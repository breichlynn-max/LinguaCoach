// quick lil note: tiny enum list here, shared meaning for backend values.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace LinguaCoach.Domain.Enums;

// This enum defines supported languages.
// We can expand this later if my project needs more languages.
public enum Language
{
    English = 1,
    French = 2,
    Arabic = 3,
    Spanish = 4,
    German = 5
}