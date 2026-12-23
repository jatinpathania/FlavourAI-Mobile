import { router, Stack } from 'expo-router';
import { Pressable } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme';

// Opening /signup directly (e.g. from the guest prompt) still puts login underneath it.
export const unstable_settings = { initialRouteName: 'login' };

export default function AuthLayout() {
  const { colors } = useTheme();
  const { status } = useSession();
  const isGuest = status === 'guest';

  return (
    <Stack
      screenOptions={{
        title: '',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bgBase },
        headerTintColor: colors.textMain,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.bgBase },
      }}>
      <Stack.Screen
        name="login"
        options={{
          // Signed out, login is the start screen. Guests open it as a sheet over the app, with a close button.
          headerShown: isGuest,
          headerLeft: isGuest
            ? () => (
                <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={12}>
                  <Icon ios="xmark" android="close" color={colors.textMain} />
                </Pressable>
              )
            : undefined,
        }}
      />
      <Stack.Screen name="signup" />
      <Stack.Screen name="verify-code" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="reset-password" />
    </Stack>
  );
}
