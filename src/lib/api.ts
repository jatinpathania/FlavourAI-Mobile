import { API_URL } from './config';

/**
 * The one way the app talks to the FlavourAI backend.
 *
 * - JSON in and out, Bearer token on every request once signed in.
 * - Errors are thrown as `ApiError` (with the server's user-readable `message`
 *   and its `code`, e.g. OTP_INVALID), `GuestLimitError`, or `NetworkError`.
 * - Success is decided by the HTTP status: some AI routes have no `success` field.
 * - A 401 on an authed request tells the auth layer the session is over
 *   (`onUnauthorized`); a 403 GUEST_LIMIT opens the sign-in prompt (`onGuestLimit`).
 */

/** The usual `{ success, message, data }` body. */
export type ApiEnvelope<T> = { success: boolean; message?: string; data: T };

/** Guest prompt allowance, returned with every guest AI response. */
export type GuestQuota = { limit: number; used: number; remaining: number };

type ErrorBody = Record<string, unknown> | null;

export class ApiError extends Error {
  readonly status: number;
  /** Machine-readable error code from the server, e.g. `OTP_INVALID`, `USERNAME_TAKEN`. */
  readonly code: string | undefined;
  readonly body: ErrorBody;

  constructor(message: string, status: number, body: ErrorBody = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
    this.code = typeof body?.code === 'string' ? body.code : undefined;
  }

  /** A number field from the error body, e.g. `attemptsLeft` or `resendInSec`. */
  num(field: string): number | undefined {
    const value = this.body?.[field];
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  }
}

/** The guest's free AI prompts are used up. */
export class GuestLimitError extends ApiError {
  readonly quota: GuestQuota | undefined;

  constructor(message: string, body: ErrorBody) {
    super(message, 403, body);
    this.name = 'GuestLimitError';
    this.quota = isQuota(body?.quota) ? body.quota : undefined;
  }
}

/** The request never got a (whole) answer: offline, DNS, timeout, cut off, or a Wi-Fi login page in the way. */
export class NetworkError extends Error {
  constructor(message = 'Can’t reach the server. Check your connection and try again.') {
    super(message);
    this.name = 'NetworkError';
  }
}

/** The message to show the user for any error thrown by an API call. */
export const errorMessage = (error: unknown, fallback = 'Something went wrong. Please try again.'): string =>
  error instanceof Error && error.message ? error.message : fallback;

export const isQuota = (value: unknown): value is GuestQuota =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as GuestQuota).used === 'number' &&
  typeof (value as GuestQuota).limit === 'number';

/* ── Session hooks (set by the auth provider) ─────────────────────────── */

let authToken: string | null = null;

/** Called by the auth layer whenever the token changes. */
export function setAuthToken(token: string | null) {
  authToken = token;
}

const unauthorizedListeners = new Set<(rejectedToken: string) => void>();
const guestLimitListeners = new Set<(quota: GuestQuota | undefined) => void>();

/** The server refused a token: the listener gets the token it refused (so a newer sign-in isn't undone). */
export function onUnauthorized(listener: (rejectedToken: string) => void): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

export function onGuestLimit(listener: (quota: GuestQuota | undefined) => void): () => void {
  guestLimitListeners.add(listener);
  return () => guestLimitListeners.delete(listener);
}

/* ── Requests ─────────────────────────────────────────────────────────── */

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Defaults to 30s; AI routes should pass more. */
  timeoutMs?: number;
  signal?: AbortSignal;
};

// On these, 401 means "wrong password", not "session expired".
const CREDENTIAL_ROUTES = ['/auth/login', '/auth/google', '/auth/signup', '/auth/password'];

const statusMessage = (status: number): string => {
  if (status === 401) return 'Please sign in again.';
  if (status === 404) return 'We couldn’t find that.';
  if (status === 429) return 'Too many tries. Please wait a moment and try again.';
  if (status >= 500) return 'Something went wrong on our side. Please try again.';
  return `Request failed (${status}).`;
};

/** Low-level request. `path` starts after `/api`, e.g. `/auth/me`. */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, timeoutMs = 30_000, signal } = options;
  const token = authToken;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  // One controller for both the timeout and the caller's own signal.
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel);

  let response: Response;
  let data: ErrorBody = null;
  try {
    response = await fetch(`${API_URL}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
      // Guests' free-prompt count is a cookie; send and keep it on native too.
      credentials: 'include',
    });
    const isJson = (response.headers.get('content-type') ?? '').includes('application/json');
    data = isJson ? await response.json().catch(() => null) : null;
  } catch (error) {
    if (signal?.aborted) throw error; // the caller cancelled: let it see the AbortError
    throw new NetworkError(timedOut ? 'The server took too long to answer. Please try again.' : undefined);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }

  if (response.status === 401 && token && !CREDENTIAL_ROUTES.some((route) => path.startsWith(route))) {
    unauthorizedListeners.forEach((listener) => listener(token));
  }

  if (!response.ok) {
    const message = typeof data?.message === 'string' && data.message ? data.message : statusMessage(response.status);
    if (response.status === 403 && data?.code === 'GUEST_LIMIT') {
      const error = new GuestLimitError(message, data);
      guestLimitListeners.forEach((listener) => listener(error.quota));
      throw error;
    }
    throw new ApiError(message, response.status, data);
  }

  // Every route answers in JSON. Passing an empty object on would look like success to the caller.
  if (data === null) {
    throw new NetworkError(timedOut ? 'The server took too long to answer. Please try again.' : 'The answer didn’t come through. Please try again.');
  }
  return data as T;
}
