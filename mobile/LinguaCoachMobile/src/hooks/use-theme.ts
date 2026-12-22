// quick lil note: tiny mobile hook helper, so theme/color logic stays reusable.
/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function useTheme() {
  const scheme = useColorScheme();
  // React Native returns 'light', 'dark', or null. Null means "use a safe default".
  const theme = scheme ?? 'light';

  return Colors[theme];
}
