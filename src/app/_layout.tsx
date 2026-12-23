import { useFonts } from 'expo-font';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { GuestGate } from '@/components/GuestGate';
import { ScreenError } from '@/components/ScreenError';
import { Toaster } from '@/components/ui/Toast';
import { seedKitchen } from '@/lib/recipes';
import { restoreSession, useSession } from '@/lib/session';
import { fontAssets, ThemeProvider, useTheme } from '@/theme';

// Keep the splash up until fonts are loaded and the saved session is read,
// so text never flashes in the system font and the login screen never flashes for signed-in users.
SplashScreen.preventAutoHideAsync();
void restoreSession();
// First launch: the sample recipes, as on the web.
seedKitchen();

// A screen that crashes is replaced by ScreenError; the tab bar and the other screens keep working.
export const unstable_settings = { screenErrorBoundary: ScreenError };

/** Last resort, for a crash in the layout itself (outside the theme and with the splash possibly still up). */
export function ErrorBoundary(props: ErrorBoundaryProps) {
  useEffect(() => {
    SplashScreen.hide();
  }, []);
  return (
    <ThemeProvider>
      <ScreenError {...props} />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const { status } = useSession();
  const ready = (fontsLoaded || fontError !== null) && status !== 'loading';

  useEffect(() => {
    if (fontError) console.warn('Plus Jakarta Sans failed to load; using the system font.', fontError);
  }, [fontError]);

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  return (
    <ThemeProvider>
      <RootNavigator />
      <GuestGate />
      <Toaster />
    </ThemeProvider>
  );
}

function RootNavigator() {
  const { status } = useSession();
  const { colors } = useTheme();
  const inApp = status === 'signedIn' || status === 'guest';

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bgBase } }}>
      {/* Signed in or browsing as a guest. */}
      <Stack.Protected guard={inApp}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="recipe/[key]" />
        <Stack.Screen name="create-recipe" options={{ presentation: 'modal' }} />
        <Stack.Screen name="cook" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="timers" />
        <Stack.Screen name="log-food" options={{ presentation: 'modal' }} />
        <Stack.Screen name="week-planner" />
        <Stack.Screen name="plan-meal" options={{ presentation: 'modal' }} />
        <Stack.Screen name="shopping" />
        <Stack.Screen name="settings" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedIn'}>
        <Stack.Screen name="edit-profile" options={{ presentation: 'modal' }} />
      </Stack.Protected>
      {/* Account screens: the start screen when signed out; a sheet over the app for guests. */}
      <Stack.Protected guard={status !== 'signedIn'}>
        <Stack.Screen name="(auth)" options={{ presentation: status === 'guest' ? 'modal' : 'card' }} />
      </Stack.Protected>
    </Stack>
  );
}
