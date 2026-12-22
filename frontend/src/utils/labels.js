// quick lil note: small web helper stuff lives here so pages do not repeat themselves.
// Shared label helpers for turning backend enum numbers into readable frontend text.
export function getLanguageLabel(value) {
  switch (value) {
    case 1:
      return "English";
    case 2:
      return "French";
    case 3:
      return "Arabic";
    case 4:
      return "Spanish";
    case 5:
      return "German";
    default:
      return "Language";
  }
}

export function getLanguageFullLabel(value) {
  return getLanguageLabel(value);
}

export function getCefrLabel(value) {
  switch (value) {
    case 1:
      return "A1";
    case 2:
      return "A2";
    case 3:
      return "B1";
    case 4:
      return "B2";
    case 5:
      return "C1";
    case 6:
      return "C2";
    default:
      return "Level";
  }
}
