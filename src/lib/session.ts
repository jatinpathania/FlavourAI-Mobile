import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { onUnauthorized, setAuthToken } from './api';
import { authApi, tokenExpiresInMs, type SignedInUser, type User } from './auth-api';
import { tokenStore } from './secure-token';
import { KEYS, readJSON, removeKey, writeJSON } from './store';

/**
 * Who is using the app: the auth state for every screen.
 *
 *   loading   → reading the saved token at launch (the splash stays up)
 *   signedOut → no account and not browsing as a guest: show login
 *   guest     → browsing without an account (3 free AI prompts)
 *   signedIn  → token in SecureStore, profile cached in the store
 *
 * A plain module store rather than a React context, so the API client's 401
 * handling and the token-expiry timer can end the session without a component.
 * Components read it with `useSession()`.
 */

export type SessionStatus = 'loading' | 'signedOut' | 'guest' | 'signedIn';
export type SessionUser = Pick<User, '_id' | 'username' | 'fullName' | 'email'> &
  Partial<Pick<User, 'profileImage' | 'bio' | 'authMethods' | 'createdAt'>>;

type SessionState = {
  status: SessionStatus;
  user: SessionUser | null;
  /** Why the user was signed out (e.g. an expired session), shown on the login screen. */
  notice: string | null;
};

const EXPIRED_NOTICE = 'Your session has expired. Please sign in again.';

let state: SessionState = { status: 'loading', user: null, notice: null };
let token: string | null = null;
let expiryTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

const update = (patch: Partial<SessionState>) => {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
};

export const getSession = () => state;

export function useSession(): SessionState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSession,
    getSession,
  );
}

const pickUser = (u: SessionUser): SessionUser => ({
  _id: u._id,
  username: u.username,
  fullName: u.fullName,
  email: u.email,
  profileImage: u.profileImage,
  bio: u.bio,
  authMethods: u.authMethods,
  createdAt: u.createdAt,
});

/* ── Token & expiry ───────────────────────────────────────────────────── */

function applyToken(next: string | null) {
  token = next;
  setAuthToken(next);
  if (expiryTimer) clearTimeout(expiryTimer);
  expiryTimer = null;
  if (next) scheduleExpiry(next);
}

// Tokens last 14 days. setTimeout overflows past ~24.8 days, so cap the wait and re-check.
function scheduleExpiry(current: string) {
  const ms = tokenExpiresInMs(current);
  if (ms === null) return;
  expiryTimer = setTimeout(
    () => {
      if (token !== current) return;
      const left = tokenExpiresInMs(current);
      if (left !== null && left <= 0) void signOut(EXPIRED_NOTICE);
      else scheduleExpiry(current);
    },
    Math.min(Math.max(ms + 500, 1000), 2_147_483_647),
  );
}

// Timers don't run while the app is suspended: re-check when it comes back.
AppState.addEventListener('change', (appState) => {
  if (appState !== 'active' || !token) return;
  const left = tokenExpiresInMs(token);
  if (left !== null && left <= 0) void signOut(EXPIRED_NOTICE);
});

// The server refused our token (expired, or the password was reset on another device).
onUnauthorized((rejected) => {
  if (rejected === token) void signOut(EXPIRED_NOTICE);
});

/* ── Actions ──────────────────────────────────────────────────────────── */

let restoring: Promise<void> | null = null;

/** Launch: pick up a saved session. Safe to call more than once. */
export function restoreSession(): Promise<void> {
  restoring ??= (async () => {
    let saved: string | null = null;
    try {
      saved = await tokenStore.get();
    } catch (error) {
      console.warn('[session] could not read the saved token', error);
    }

    if (saved) {
      const left = tokenExpiresInMs(saved);
      if (left !== null && left <= 0) {
        await tokenStore.clear().catch(() => {});
        removeKey(KEYS.user);
        removeKey(KEYS.authType);
        update({ status: 'signedOut', notice: EXPIRED_NOTICE });
        return;
      }
      applyToken(saved);
      // Show the cached profile at once (works offline), then refresh it.
      update({ status: 'signedIn', user: readJSON<SessionUser | null>(KEYS.user, null) });
      void refreshUser();
      return;
    }

    update({ status: readJSON<string | null>(KEYS.authType, null) === 'guest' ? 'guest' : 'signedOut' });
  })();
  return restoring;
}

/** Save a session from login, sign-up verification or password reset. */
export async function signIn(result: SignedInUser): Promise<void> {
  const { token: next, ...user } = result;
  await tokenStore.set(next);
  applyToken(next);
  const profile = pickUser(user);
  writeJSON(KEYS.user, profile);
  writeJSON(KEYS.authType, 'user');
  update({ status: 'signedIn', user: profile, notice: null });
  void refreshUser();
}

/** Sign out on this device. `notice` explains why on the login screen (omit for a deliberate sign-out). */
export async function signOut(notice: string | null = null): Promise<void> {
  applyToken(null);
  removeKey(KEYS.user);
  removeKey(KEYS.authType);
  // The chat transcript is per person; it must not carry over to the next account.
  removeKey(KEYS.chat);
  update({ status: 'signedOut', user: null, notice });
  await tokenStore.clear().catch((error) => console.warn('[session] could not clear the token', error));
}

export function continueAsGuest(): void {
  writeJSON(KEYS.authType, 'guest');
  update({ status: 'guest', notice: null });
}

/** Re-fetch the profile; false if it couldn't. Offline or failing: keep the cached one (a 401 signs out via `onUnauthorized`). */
export async function refreshUser(): Promise<boolean> {
  const current = token;
  if (!current) return false;
  try {
    const fresh = pickUser(await authApi.me());
    if (token !== current) return false; // signed out or switched accounts meanwhile
    writeJSON(KEYS.user, fresh);
    update({ user: fresh });
    return true;
  } catch {
    return false; // keep what we have
  }
}

/** Save a new full name / bio on the server, then everywhere in the app. Throws on failure. */
export async function updateProfile(patch: { fullName: string; bio: string }): Promise<void> {
  const current = token;
  const saved = await authApi.updateProfile(patch);
  if (token !== current || !state.user) return; // signed out meanwhile
  const user: SessionUser = { ...state.user, fullName: saved?.fullName ?? patch.fullName, bio: saved?.bio ?? patch.bio };
  writeJSON(KEYS.user, user);
  update({ user });
}

export function clearSessionNotice(): void {
  if (state.notice) update({ notice: null });
}
