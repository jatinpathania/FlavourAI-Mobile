import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { View, type TextInputInstance } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';
import { AuthFooter, AuthHeading, AuthScreen } from '@/features/auth/AuthScreen';
import { GoogleButton } from '@/features/auth/GoogleButton';
import { ApiError, errorMessage } from '@/lib/api';
import { authApi, EMAIL_RE, PASSWORD_MAX, PASSWORD_MIN, USERNAME_RE } from '@/lib/auth-api';

type Field = 'username' | 'fullName' | 'email' | 'password';

/** Same checks and messages as the web form and the backend. */
function validate(form: Record<Field, string>): { field: Field; message: string } | null {
  if (!form.username.trim()) return { field: 'username', message: 'Username is required' };
  if (!USERNAME_RE.test(form.username.trim()))
    return { field: 'username', message: 'Username must be 3–30 characters: letters, numbers, dot, dash or underscore' };
  if (!form.fullName.trim()) return { field: 'fullName', message: 'Full name is required' };
  if (!form.email.trim()) return { field: 'email', message: 'Email is required' };
  if (!EMAIL_RE.test(form.email.trim())) return { field: 'email', message: 'Please enter a valid email address' };
  if (form.password.length < PASSWORD_MIN) return { field: 'password', message: `Password must be at least ${PASSWORD_MIN} characters` };
  if (form.password.length > PASSWORD_MAX) return { field: 'password', message: 'Password is too long' };
  return null;
}

export default function SignupScreen() {
  const [form, setForm] = useState<Record<Field, string>>({ username: '', fullName: '', email: '', password: '' });
  const [error, setError] = useState<{ message: string; field?: Field; emailExists?: boolean } | null>(null);
  const [loading, setLoading] = useState(false);
  const fullNameRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const set = (field: Field) => (value: string) => setForm((f) => ({ ...f, [field]: value }));

  const submit = async () => {
    if (loading) return;
    const invalid = validate(form);
    if (invalid) return setError(invalid);

    setError(null);
    setLoading(true);
    try {
      const res = await authApi.signup({
        username: form.username.trim(),
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });
      router.push({
        pathname: '/verify-code',
        params: {
          purpose: 'signup',
          email: res.email,
          resendIn: String(res.resendInSec ?? 0),
          // The heading already says a code was sent; only repeat the server when it adds something.
          notice: /already/i.test(res.message ?? '') ? res.message : '',
        },
      });
    } catch (err) {
      const code = err instanceof ApiError ? err.code : undefined;
      setError({
        message: errorMessage(err),
        field: code === 'USERNAME_TAKEN' ? 'username' : code === 'EMAIL_EXISTS' ? 'email' : undefined,
        emailExists: code === 'EMAIL_EXISTS',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreen>
      <AuthHeading lead="Create an" accent="account" subtitle="Free forever. We'll email you a code to confirm it's you." />

      <View style={{ gap: 12 }}>
        <TextField
          icon={(c) => <Icon ios="at" android="alternate_email" color={c} />}
          placeholder="Username"
          value={form.username}
          onChangeText={set('username')}
          invalid={error?.field === 'username'}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username-new"
          textContentType="username"
          maxLength={30}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => fullNameRef.current?.focus()}
          accessibilityLabel="Username"
        />
        <TextField
          ref={fullNameRef}
          icon={(c) => <Icon ios="person" android="person" color={c} />}
          placeholder="Full name"
          value={form.fullName}
          onChangeText={set('fullName')}
          invalid={error?.field === 'fullName'}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          maxLength={80}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => emailRef.current?.focus()}
          accessibilityLabel="Full name"
        />
        <TextField
          ref={emailRef}
          icon={(c) => <Icon ios="envelope" android="mail" color={c} />}
          placeholder="Email"
          value={form.email}
          onChangeText={set('email')}
          invalid={error?.field === 'email'}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          keyboardType="email-address"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          accessibilityLabel="Email"
        />
        <TextField
          ref={passwordRef}
          icon={(c) => <Icon ios="lock" android="lock" color={c} />}
          password
          placeholder={`Password (${PASSWORD_MIN}+ characters)`}
          value={form.password}
          onChangeText={set('password')}
          invalid={error?.field === 'password'}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          maxLength={PASSWORD_MAX}
          returnKeyType="go"
          onSubmitEditing={submit}
          accessibilityLabel="Password"
        />
      </View>

      {error ? <Notice tone="error">{error.message}</Notice> : null}

      <Button onPress={submit} loading={loading} loadingLabel="Sending code">
        Create account
      </Button>

      {error?.emailExists ? (
        <Button variant="secondary" onPress={() => router.dismissTo('/login')}>
          Sign in instead
        </Button>
      ) : null}

      <GoogleButton onError={(message) => setError(message ? { message } : null)} />

      <AuthFooter question="Already have an account?" action="Sign in" onPress={() => router.dismissTo('/login')} />
    </AuthScreen>
  );
}
