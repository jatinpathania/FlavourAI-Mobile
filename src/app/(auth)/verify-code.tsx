import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Text, View, type TextInputInstance } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { AuthHeading, AuthScreen } from '@/features/auth/AuthScreen';
import { CodeInput } from '@/features/auth/CodeInput';
import { resetSession } from '@/features/auth/reset-session';
import { useNow } from '@/lib/use-now';
import { ApiError, errorMessage } from '@/lib/api';
import { authApi, CODE_LENGTH } from '@/lib/auth-api';
import { signIn } from '@/lib/session';
import { useTheme } from '@/theme';

type Params = { purpose?: string; email?: string; resendIn?: string; notice?: string };

/** What the error offers as a way out, beyond retyping the code. */
type ErrorAction = 'back' | 'login';

// Errors after which this code can't succeed: send the user back to fix the form or start again.
const BACK_CODES = new Set(['NO_PENDING', 'USERNAME_TAKEN', 'OTP_USED']);

const formatWait = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * Enter the 6-digit emailed code. Shared by sign-up (`purpose=signup`: creates
 * the account and signs in) and forgot password (`purpose=reset`: unlocks the
 * new-password screen).
 */
export default function VerifyCodeScreen() {
  const params = useLocalSearchParams<Params>();
  const purpose = params.purpose === 'reset' ? 'reset' : 'signup';
  const email = params.email ?? '';
  const { colors, spacing, type } = useTheme();

  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<{ message: string; action?: ErrorAction } | null>(null);
  const [notice, setNotice] = useState<string | null>(params.notice || null);
  const [resendAt, setResendAt] = useState(() => Date.now() + Number(params.resendIn || 0) * 1000);
  const inputRef = useRef<TextInputInstance>(null);

  const now = useNow();
  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));

  const verify = async (value: string) => {
    if (value.length !== CODE_LENGTH || verifying) return;
    setVerifying(true);
    setError(null);
    try {
      if (purpose === 'signup') {
        await signIn(await authApi.verifySignup(email, value));
        return; // the navigator moves to the app
      }
      const { resetToken } = await authApi.verifyReset(email, value);
      resetSession.set({ email, resetToken });
      router.replace('/reset-password');
    } catch (err) {
      const errCode = err instanceof ApiError ? err.code : undefined;
      const action: ErrorAction | undefined =
        errCode === 'EMAIL_EXISTS' ? 'login' : errCode && BACK_CODES.has(errCode) ? 'back' : undefined;
      // OTP_INVALID's message already says how many tries are left.
      setError({ message: errorMessage(err), action });
      setNotice(null);
      setCode('');
      setVerifying(false);
      if (!action) inputRef.current?.focus();
    }
  };

  const onChange = (next: string) => {
    setCode(next);
    if (error && next) setError(null);
    if (next.length === CODE_LENGTH) void verify(next);
  };

  const resend = async () => {
    if (wait > 0 || resending) return;
    setResending(true);
    setError(null);
    try {
      const res = purpose === 'signup' ? await authApi.resendSignup(email) : await authApi.resendReset(email);
      setResendAt(Date.now() + (res.resendInSec || 60) * 1000);
      setNotice(res.message || 'New code sent.');
      setCode('');
      inputRef.current?.focus();
    } catch (err) {
      const retryIn = err instanceof ApiError ? err.num('resendInSec') : undefined;
      if (retryIn) setResendAt(Date.now() + retryIn * 1000);
      const errCode = err instanceof ApiError ? err.code : undefined;
      setError({ message: errorMessage(err, 'Could not send a new code'), action: errCode === 'NO_PENDING' ? 'back' : undefined });
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthScreen>
      <AuthHeading
        icon={{ ios: 'envelope.badge', android: 'mark_email_read' }}
        lead="Check your"
        accent="email"
        subtitle={
          <>
            We sent a {CODE_LENGTH}-digit code to{' '}
            <Text style={{ color: colors.textMain, fontFamily: type.bodyStrong.fontFamily }}>{email}</Text>. Enter it below to{' '}
            {purpose === 'signup' ? 'finish creating your account' : 'reset your password'}.
          </>
        }
      />

      <CodeInput ref={inputRef} value={code} onChange={onChange} length={CODE_LENGTH} disabled={verifying} invalid={!!error} />

      {error ? <Notice tone="error">{error.message}</Notice> : notice ? <Notice tone="info">{notice}</Notice> : null}

      {error?.action === 'back' ? (
        <Button onPress={() => router.back()}>{purpose === 'signup' ? 'Edit my details' : 'Start again'}</Button>
      ) : error?.action === 'login' ? (
        <Button onPress={() => router.dismissTo('/login')}>Go to sign in</Button>
      ) : (
        <Button
          onPress={() => verify(code)}
          loading={verifying}
          loadingLabel="Verifying"
          disabled={code.length !== CODE_LENGTH}>
          {purpose === 'signup' ? 'Verify & create account' : 'Continue'}
        </Button>
      )}

      <View style={{ alignItems: 'center', gap: spacing.xs }}>
        <Text style={[type.body, { color: colors.textMuted, textAlign: 'center' }]}>
          Didn’t get it? Check your spam folder, or{' '}
          {wait > 0 ? (
            <Text style={{ color: colors.textMain, fontVariant: ['tabular-nums'] }}>resend in {formatWait(wait)}</Text>
          ) : (
            <Text
              accessibilityRole="button"
              accessibilityState={{ disabled: resending }}
              onPress={resend}
              suppressHighlighting
              style={{ color: colors.brandText, fontFamily: type.bodyStrong.fontFamily }}>
              {resending ? 'sending…' : 'resend the code'}
            </Text>
          )}
          .
        </Text>
        <Text style={[type.caption, { color: colors.textMuted }]}>The code expires in 10 minutes.</Text>
      </View>
    </AuthScreen>
  );
}
