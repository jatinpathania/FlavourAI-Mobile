// Per-weight imports: the package root would bundle all 14 faces (italics, light weights).
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_400Regular_Italic } from '@expo-google-fonts/plus-jakarta-sans/400Regular_Italic';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import type { TextStyle } from 'react-native';

import type { ColorScheme } from './colors';

// Each weight is registered as its own family, so pick the weight with
// `fontFamily` and leave `fontWeight` unset: setting both makes Android
// fake a bold on top of an already-bold face.
export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  /** For *italic* in AI replies (iOS won't fake italics for a custom font). */
  italic: 'PlusJakartaSans_400Regular_Italic',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

/** Passed to `useFonts` in the root layout. */
export const fontAssets = {
  [fonts.regular]: PlusJakartaSans_400Regular,
  [fonts.italic]: PlusJakartaSans_400Regular_Italic,
  [fonts.medium]: PlusJakartaSans_500Medium,
  [fonts.semibold]: PlusJakartaSans_600SemiBold,
  [fonts.bold]: PlusJakartaSans_700Bold,
  [fonts.extrabold]: PlusJakartaSans_800ExtraBold,
};

/** Text presets. Add a colour at the call site (`theme.colors.textMain` / `textMuted`). */
export const typography = {
  display: { fontFamily: fonts.extrabold, fontSize: 26, lineHeight: 32, letterSpacing: -0.5 },
  title: { fontFamily: fonts.extrabold, fontSize: 21, lineHeight: 27, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, letterSpacing: -0.2 },
  body: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 21 },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 17 },
  label: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 14, letterSpacing: 0.8, textTransform: 'uppercase' },
  button: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20 },
} satisfies Record<string, TextStyle>;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  /** Cards — matches the web kitchen. */
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

/** Card shadow, as on the web (`--shadow-card`). */
export const shadows: Record<ColorScheme, { card: string }> = {
  dark: { card: '0px 10px 30px -12px rgba(0, 0, 0, 0.6)' },
  light: { card: '0px 4px 20px -4px rgba(15, 40, 25, 0.08)' },
};
