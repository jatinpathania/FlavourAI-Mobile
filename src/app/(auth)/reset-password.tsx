import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Text, View, type TextInputInstance } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';
import { AuthHeading, AuthScreen } from '@/features/auth/AuthScreen';
import { resetSession } from '@/features/auth/reset-session';
import { ApiError, errorMessage } from '@/lib/api';
import { authApi, PASSWORD_MAX, PASSWORD_MIN } from '@/lib/auth-api';
import { signIn } from '@/lib/session';
import { useTheme } from '@/theme';

const EXPIRED = 'Your reset session expired. Send a new code to try again.';

/** Forgot password, step 3 of 3: choose the new password, then sign in. */
export default function ResetPasswordScreen() {
  const { colors, spacing, type } = useTheme();
  const [session] = useState(resetSession.get);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(session ? null : EXPIRED);
  const [expired, setExpired] = useState(!session);
  const [saving, setSaving] = useState(false);
  const confirmRef = useRef<TextInputInstance>(null);

  const matches = confirm.length > 0 && password === confirm;

  const submit = async () => {
    if (saving || !session) return;
    if (password.length < PASSWORD_MIN) return setError(`Password must be at least ${PASSWORD_MIN} characters`);
    if (password.length > PASSWORD_MAX) return setError('Password is too long');
    if (password !== confirm) return setError("The two passwords don't match");

    setError(null);
    setSaving(true);
    try {
      const result = await authApi.resetPassword(session.email, session.resetToken, password);
      resetSession.clear();
      await signIn(result);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'RESET_EXPIRED') {
        resetSession.clear();
        setExpired(true);
      }
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <AuthScreen>
      <AuthHeading
        icon={{ ios: 'checkmark.shield', android: 'verified_user' }}
        lead="Set a new"
        accent="password"
        subtitle={
          session ? (
            <>
              For <Text style={{ color: colors.textMain, fontFamily: type.bodyStrong.fontFamily }}>{session.email}</Text>.
              You’ll be signed in right after, and signed out on your other devices.
            </>
          ) : undefined
        }
      />

      {!expired ? (
        <View style={{ gap: spacing.md }}>
          <TextField
            icon={(c) => <Icon ios="lock" android="lock" color={c} />}
            password
            placeholder={`New password (${PASSWORD_MIN}+ characters)`}
            value={password}
            onChangeText={setPassword}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
            maxLength={PASSWORD_MAX}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => confirmRef.current?.focus()}
            accessibilityLabel="New password"
          />
          <TextField
            ref={confirmRef}
            icon={(c) => <Icon ios="lock" android="lock" color={c} />}
            password
            placeholder="Confirm new password"
            value={confirm}
            onChangeText={setConfirm}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
            maxLength={PASSWORD_MAX}
            returnKeyType="go"
            onSubmitEditing={submit}
            accessibilityLabel="Confirm new password"
          />
          <Text
            accessibilityLiveRegion="polite"
            style={[type.caption, { color: matches ? colors.brandText : colors.textMuted, minHeight: 18 }]}>
            {confirm ? (matches ? 'Passwords match' : "Passwords don't match yet") : ' '}
          </Text>
        </View>
      ) : null}

      {error ? <Notice tone="error">{error}</Notice> : null}

      {expired ? (
        <Button onPress={() => router.back()}>Request a new code</Button>
      ) : (
        <Button onPress={submit} loading={saving} loadingLabel="Saving">
          Reset password
        </Button>
      )}

      <Text style={[type.caption, { color: colors.textMuted, textAlign: 'center' }]}>
        This screen expires 15 minutes after the code was checked.
      </Text>
    </AuthScreen>
  );
}
