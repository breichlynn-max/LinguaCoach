// quick lil note: small web helper stuff lives here so pages do not repeat themselves.
// This file converts LinguaCoach language values
// into browser speech language codes.

export function getVoiceLanguageCode(language) {
  const normalizedLanguage =
    typeof language === "string" ? language.trim().toLowerCase() : language;

  if (language === 1 || normalizedLanguage === "1" || normalizedLanguage === "english") {
    return "en-US";
  }

  if (language === 2 || normalizedLanguage === "2" || normalizedLanguage === "french") {
    return "fr-FR";
  }

  if (language === 3 || normalizedLanguage === "3" || normalizedLanguage === "arabic") {
    return "ar-SA";
  }

  if (language === 4 || normalizedLanguage === "4" || normalizedLanguage === "spanish") {
    return "es-ES";
  }

  if (language === 5 || normalizedLanguage === "5" || normalizedLanguage === "german") {
    return "de-DE";
  }

  // Default fallback.
  return "fr-FR";
}
