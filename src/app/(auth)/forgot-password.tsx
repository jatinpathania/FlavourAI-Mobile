import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';
import { AuthFooter, AuthHeading, AuthScreen } from '@/features/auth/AuthScreen';
import { ApiError, errorMessage } from '@/lib/api';
import { authApi, EMAIL_RE } from '@/lib/auth-api';

/** Forgot password, step 1 of 3: email a code to the account's address. */
export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [error, setError] = useState<{ message: string; noAccount?: boolean } | null>(null);
  const [sending, setSending] = useState(false);

  const submit = async () => {
    if (sending) return;
    const value = email.trim().toLowerCase();
    if (!value) return setError({ message: 'Please enter your email' });
    if (!EMAIL_RE.test(value)) return setError({ message: 'Please enter a valid email address' });

    setError(null);
    setSending(true);
    try {
      const res = await authApi.forgotPassword(value);
      router.push({
        pathname: '/verify-code',
        params: {
          purpose: 'reset',
          email: res.email || value,
          resendIn: String(res.resendInSec ?? 0),
          notice: /already/i.test(res.message ?? '') ? res.message : '',
        },
      });
    } catch (err) {
      setError({ message: errorMessage(err), noAccount: err instanceof ApiError && err.code === 'NO_ACCOUNT' });
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthScreen>
      <AuthHeading
        icon={{ ios: 'key', android: 'key' }}
        lead="Forgot your"
        accent="password?"
        subtitle="No worries. Enter the email on your account and we'll send you a 6-digit code to reset it."
      />

      <TextField
        icon={(c) => <Icon ios="envelope" android="mail" color={c} />}
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        invalid={!!error}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
        returnKeyType="send"
        onSubmitEditing={submit}
        accessibilityLabel="Email"
      />

      {error ? <Notice tone="error">{error.message}</Notice> : null}

      <Button onPress={submit} loading={sending} loadingLabel="Sending code">
        Send code
      </Button>

      {error?.noAccount ? (
        <Button variant="secondary" onPress={() => router.replace('/signup')}>
          Create an account
        </Button>
      ) : null}

      <AuthFooter question="Remembered it?" action="Sign in" onPress={() => router.dismissTo('/login')} />
    </AuthScreen>
  );
}
