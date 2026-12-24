import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Button } from '@/components/ui/Button';
import { errorMessage } from '@/lib/api';
import { authApi } from '@/lib/auth-api';
import { getGoogleIdToken, googleSignInAvailable } from '@/lib/google-signin';
import { signIn } from '@/lib/session';
import { useTheme } from '@/theme';

/** Google's "G". Its four colours are Google's brand, not ours, so they are not theme tokens. */
function GoogleLogo({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <Path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <Path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <Path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </Svg>
  );
}

/**
 * "or — Continue with Google", under the login and sign-up forms. Signs in, or makes the account the
 * first time (no email code needed: Google has already verified the address). Renders nothing where
 * Google sign-in can't work (web). `onError` gets the message to show, or null when a new try starts.
 */
export function GoogleButton({ onError }: { onError: (message: string | null) => void }) {
  const { colors, spacing, type } = useTheme();
  const [loading, setLoading] = useState(false);
  if (!googleSignInAvailable) return null;

  const press = async () => {
    if (loading) return;
    onError(null);
    setLoading(true);
    try {
      const idToken = await getGoogleIdToken();
      if (idToken) await signIn(await authApi.google(idToken));
      // Signed in: the navigator swaps to the app on its own.
    } catch (error) {
      onError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
        <Text style={[type.caption, { color: colors.textMuted }]}>or</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
      </View>
      <Button variant="secondary" onPress={press} loading={loading} loadingLabel="Signing in" icon={<GoogleLogo />}>
        Continue with Google
      </Button>
    </View>
  );
}
