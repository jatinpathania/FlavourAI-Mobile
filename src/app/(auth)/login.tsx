import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Text, View, type TextInputInstance } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';
import { AuthFooter, AuthHeading, AuthScreen } from '@/features/auth/AuthScreen';
import { GoogleButton } from '@/features/auth/GoogleButton';
import { errorMessage } from '@/lib/api';
import { authApi, PASSWORD_MIN } from '@/lib/auth-api';
import { GUEST_PROMPT_LIMIT } from '@/lib/guest-quota';
import { clearSessionNotice, continueAsGuest, signIn, useSession } from '@/lib/session';
import { useTheme } from '@/theme';

export default function LoginScreen() {
  const { colors, spacing, type } = useTheme();
  const { status, notice } = useSession();
  const isGuest = status === 'guest';

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);

  const submit = async () => {
    if (loading) return;
    const id = identifier.trim();
    if (!id) return setError('Email or username is required');
    if (password.length < PASSWORD_MIN) return setError(`Password must be at least ${PASSWORD_MIN} characters`);

    setError(null);
    clearSessionNotice();
    setLoading(true);
    try {
      // Emails are stored lower-case; usernames are matched exactly.
      await signIn(await authApi.login(id.includes('@') ? id.toLowerCase() : id, password));
      // The navigator swaps to the app on its own once signed in.
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  const browseAsGuest = () => {
    continueAsGuest();
    router.replace('/');
  };

  return (
    <AuthScreen safeTop={!isGuest}>
      <AuthHeading lead="Welcome" accent="back" subtitle="Sign in to cook with AI, save recipes and plan your week." />

      {notice && !error ? <Notice tone="error">{notice}</Notice> : null}

      <View style={{ gap: spacing.md }}>
        <TextField
          icon={(c) => <Icon ios="person" android="person" color={c} />}
          placeholder="Email or username"
          value={identifier}
          onChangeText={setIdentifier}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          keyboardType="email-address"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          accessibilityLabel="Email or username"
        />
        <TextField
          ref={passwordRef}
          icon={(c) => <Icon ios="lock" android="lock" color={c} />}
          password
          placeholder="Password"
          value={password}
          onChangeText={setPassword}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          accessibilityLabel="Password"
        />
        <Text
          accessibilityRole="link"
          suppressHighlighting
          onPress={() =>
            router.push({
              pathname: '/forgot-password',
              params: identifier.includes('@') ? { email: identifier.trim() } : {},
            })
          }
          style={[type.bodyStrong, { color: colors.brandText, alignSelf: 'flex-end', paddingVertical: spacing.xs }]}>
          Forgot password?
        </Text>
      </View>

      {error ? <Notice tone="error">{error}</Notice> : null}

      <Button onPress={submit} loading={loading} loadingLabel="Signing in">
        Sign in
      </Button>

      <GoogleButton onError={setError} />

      <AuthFooter question="New to Flavour.AI?" action="Create an account" onPress={() => router.push('/signup')} />

      {!isGuest ? (
        <View style={{ marginTop: 'auto', gap: spacing.sm, paddingTop: spacing.xl }}>
          <Button variant="secondary" onPress={browseAsGuest}>
            Continue as guest
          </Button>
          <Text style={[type.caption, { color: colors.textMuted, textAlign: 'center' }]}>
            Try it out with {GUEST_PROMPT_LIMIT} free AI prompts, no account needed.
          </Text>
        </View>
      ) : null}
    </AuthScreen>
  );
}
