import { ApiError, apiRequest, type ApiEnvelope } from './api';

/**
 * Account endpoints. Shapes come from the backend's `app/api/auth/**` route files.
 */

export type User = {
  _id: string;
  username: string;
  fullName: string;
  email: string;
  profileImage?: string;
  bio?: string;
  authMethods?: ('email' | 'google')[];
  createdAt?: string;
};

/** What login, sign-up verify and password reset return: the user plus a 14-day token. */
export type SignedInUser = Pick<User, '_id' | 'username' | 'fullName' | 'email' | 'profileImage'> & { token: string };

/** "We emailed you a code" — from sign-up, forgot password, and both resends. */
export type CodeSent = {
  success: true;
  otpRequired: true;
  email: string;
  codeLength: number;
  expiresInSec: number;
  resendInSec: number;
  message?: string;
};

export type SignupForm = { username: string; fullName: string; email: string; password: string };

/** Same rules as the backend (`lib/auth/username.js`, `lib/auth/otp.js`). */
export const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,30}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PASSWORD_MIN = 6;
export const PASSWORD_MAX = 128;
export const CODE_LENGTH = 6;
export const FULL_NAME_MAX = 60;
export const BIO_MAX = 300;

const post = <T>(path: string, body: unknown) => apiRequest<T>(path, { method: 'POST', body });

const withToken = (response: ApiEnvelope<SignedInUser>): SignedInUser => {
  if (!response.data?.token) throw new ApiError(response.message || 'Could not sign you in. Please try again.', 200, null);
  return response.data;
};

export const authApi = {
  login: (emailOrUsername: string, password: string) =>
    post<ApiEnvelope<SignedInUser>>('/auth/login', { emailOrUsername, password }).then(withToken),

  /** Google sign-in: trades the ID token from the native Google sign-in for our own token. Makes the account on first use. */
  google: (idToken: string) => post<ApiEnvelope<SignedInUser>>('/auth/google', { idToken }).then(withToken),

  me: (signal?: AbortSignal) => apiRequest<ApiEnvelope<User>>('/auth/me', { signal }).then((r) => r.data),

  /** The username is fixed; only these two can change. */
  updateProfile: (patch: { fullName?: string; bio?: string }) =>
    apiRequest<ApiEnvelope<Partial<User>>>('/users/profile', { method: 'PUT', body: patch }).then((r) => r.data),

  /** Step 1 of sign-up: validates the form and emails a code. */
  signup: (form: SignupForm) => post<CodeSent>('/auth/signup', form),
  /** Step 2 of sign-up: the account is created and signed in. */
  verifySignup: (email: string, code: string) =>
    post<ApiEnvelope<SignedInUser>>('/auth/signup/verify', { email, code }).then(withToken),
  resendSignup: (email: string) => post<CodeSent>('/auth/signup/resend', { email }),

  /** Forgot password step 1: emails a code. */
  forgotPassword: (email: string) => post<CodeSent>('/auth/password/forgot', { email }),
  resendReset: (email: string) => post<CodeSent>('/auth/password/resend', { email }),
  /** Step 2: trades the code for a one-time reset token (valid 15 minutes). */
  verifyReset: (email: string, code: string) =>
    post<{ success: true; resetToken: string; expiresInSec: number }>('/auth/password/verify', { email, code }),
  /** Step 3: sets the password and signs in (other devices are signed out). */
  resetPassword: (email: string, resetToken: string, password: string) =>
    post<ApiEnvelope<SignedInUser>>('/auth/password/reset', { email, resetToken, password }).then(withToken),
};

/** Milliseconds until a JWT expires, or null if it can't be read. */
export function tokenExpiresInMs(token: string): number | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    let b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const payload = JSON.parse(atob(b64)) as { exp?: number };
    return typeof payload.exp === 'number' ? payload.exp * 1000 - Date.now() : null;
  } catch {
    return null;
  }
}
