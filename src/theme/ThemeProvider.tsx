import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { createContext, use, useEffect, type ReactNode } from 'react';
import { Appearance, Platform } from 'react-native';

import { KEYS, useStored, writeJSON } from '@/lib/store';

import { palettes, type ColorScheme, type Palette } from './colors';
import { fonts, radius, shadows, spacing, typography } from './tokens';

export type Theme = {
  scheme: ColorScheme;
  dark: boolean;
  colors: Palette;
  fonts: typeof fonts;
  type: typeof typography;
  spacing: typeof spacing;
  radius: typeof radius;
  shadows: (typeof shadows)[ColorScheme];
};

type ThemeContextValue = Theme & {
  setScheme: (scheme: ColorScheme) => void;
  toggleScheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function buildTheme(scheme: ColorScheme): Theme {
  return {
    scheme,
    dark: scheme === 'dark',
    colors: palettes[scheme],
    fonts,
    type: typography,
    spacing,
    radius,
    shadows: shadows[scheme],
  };
}

/** Maps our tokens onto React Navigation's theme so headers, tab bars and screen backgrounds match. */
function navigationTheme(theme: Theme) {
  const base = theme.dark ? DarkTheme : DefaultTheme;
  const c = theme.colors;
  return {
    ...base,
    dark: theme.dark,
    colors: {
      ...base.colors,
      primary: c.brand,
      background: c.bgBase,
      card: c.bgPanel,
      text: c.textMain,
      border: c.border,
      notification: c.brand,
    },
    fonts: {
      regular: { fontFamily: fonts.regular, fontWeight: 'normal' as const },
      medium: { fontFamily: fonts.medium, fontWeight: 'normal' as const },
      bold: { fontFamily: fonts.bold, fontWeight: 'normal' as const },
      heavy: { fontFamily: fonts.extrabold, fontWeight: 'normal' as const },
    },
  };
}

const setScheme = (scheme: ColorScheme) => writeJSON(KEYS.theme, scheme);

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Dark by default, like the web kitchen; the choice is saved under the web's `kitchen-theme` key.
  const scheme: ColorScheme = useStored<string>(KEYS.theme, 'dark') === 'light' ? 'light' : 'dark';
  const theme = buildTheme(scheme);

  useEffect(() => {
    // Native pickers, alerts and keyboards follow the app's theme, not the system's.
    if (Platform.OS !== 'web') Appearance.setColorScheme(scheme);
    // The root view shows briefly during transitions and behind the keyboard.
    SystemUI.setBackgroundColorAsync(palettes[scheme].bgBase).catch(() => {});
  }, [scheme]);

  const value: ThemeContextValue = {
    ...theme,
    setScheme,
    toggleScheme: () => setScheme(scheme === 'dark' ? 'light' : 'dark'),
  };

  return (
    <ThemeContext value={value}>
      <NavigationThemeProvider value={navigationTheme(theme)}>
        <StatusBar style={theme.dark ? 'light' : 'dark'} />
        {children}
      </NavigationThemeProvider>
    </ThemeContext>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = use(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
