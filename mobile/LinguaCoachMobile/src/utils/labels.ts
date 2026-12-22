// quick lil note: small mobile helper stuff lives here so labels and lists stay consistent.
// Shared option lists and label helpers used by the mobile screens.
import { CefrValue, LanguageValue } from '@/services/linguacoachApi';

export const LANGUAGE_OPTIONS: { label: string; value: LanguageValue }[] = [
  { label: 'English', value: 1 },
  { label: 'French', value: 2 },
  { label: 'Arabic', value: 3 },
  { label: 'Spanish', value: 4 },
  { label: 'German', value: 5 },
];

export const CEFR_OPTIONS: { label: string; value: CefrValue }[] = [
  { label: 'A1', value: 1 },
  { label: 'A2', value: 2 },
  { label: 'B1', value: 3 },
  { label: 'B2', value: 4 },
  { label: 'C1', value: 5 },
  { label: 'C2', value: 6 },
];

export function getLanguageLabel(value?: LanguageValue | number | string | null) {
  if (typeof value === 'string') {
    const numeric = Number(value);

    if (!Number.isNaN(numeric)) {
      return getLanguageLabel(numeric);
    }

    const match = LANGUAGE_OPTIONS.find(
      (option) => option.label.toLowerCase() === value.trim().toLowerCase(),
    );

    return match?.label ?? 'Language';
  }

  return LANGUAGE_OPTIONS.find((option) => option.value === value)?.label ?? 'Language';
}

export function getCefrLabel(value?: CefrValue | number | string | null) {
  if (typeof value === 'string') {
    const numeric = Number(value);

    if (!Number.isNaN(numeric)) {
      return getCefrLabel(numeric);
    }

    const match = CEFR_OPTIONS.find(
      (option) => option.label.toLowerCase() === value.trim().toLowerCase(),
    );

    return match?.label ?? 'Level';
  }

  return CEFR_OPTIONS.find((option) => option.value === value)?.label ?? 'Level';
}

export function splitList(value?: string | null, limit = 6) {
  if (!value) {
    return [];
  }

  return value
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, limit);
}
