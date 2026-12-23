import { useSyncExternalStore } from 'react';

import { ApiError, GuestLimitError, isQuota, NetworkError, onGuestLimit, type GuestQuota } from './api';
import { getSession, useSession } from './session';
import { KEYS, readJSON, useStored, writeJSON } from './store';

/**
 * Guests get 3 free AI prompts (chat, recipe generation, calorie estimates and
 * plans all draw from them), then the sign-in prompt opens.
 *
 * The server's count (an httpOnly cookie) is the real limit; this mirror lets
 * the UI show "2 free prompts left" and block before a round-trip, and still
 * enforces the limit if the cookie doesn't survive between native requests.
 * When they disagree the higher count wins.
 */

export const GUEST_PROMPT_LIMIT = 3;

const clamp = (n: number) => Math.max(0, Math.min(Math.floor(n), GUEST_PROMPT_LIMIT));
const usedNow = () => clamp(readJSON<number>(KEYS.guestPrompts, 0));
const isGuest = () => getSession().status === 'guest';

/* ── The sign-in prompt ("gate") ──────────────────────────────────────── */

let gateOpen = false;
const gateListeners = new Set<() => void>();
const setGate = (open: boolean) => {
  gateOpen = open;
  gateListeners.forEach((listener) => listener());
};

export const openGuestGate = () => setGate(true);
export const closeGuestGate = () => setGate(false);

export function useGuestGateOpen(): boolean {
  return useSyncExternalStore(
    (listener) => {
      gateListeners.add(listener);
      return () => gateListeners.delete(listener);
    },
    () => gateOpen,
    () => false,
  );
}

/* ── Counting ─────────────────────────────────────────────────────────── */

export const guestQuota = {
  /** Call before an AI request. Returns false (and opens the sign-in prompt) when the free prompts are used up. */
  guard(): boolean {
    if (!isGuest()) return true;
    if (usedNow() >= GUEST_PROMPT_LIMIT) {
      openGuestGate();
      return false;
    }
    return true;
  },

  /**
   * Call after every guest AI request the server answered: each one counts.
   * Pass the server's `quota` when the response had one. Returns the prompts left.
   */
  record(serverQuota?: GuestQuota): number {
    if (!isGuest()) return Infinity;
    const local = usedNow();
    const next = clamp(Math.max(serverQuota?.used ?? 0, local + 1));
    writeJSON(KEYS.guestPrompts, next);
    return GUEST_PROMPT_LIMIT - next;
  },

  /**
   * Call when an AI request threw. An error from the server counts (it counted it too). No answer at all doesn't:
   * being offline shouldn't use up the free prompts. Returns the prompts left.
   */
  recordFailure(error: unknown): number {
    if (!isGuest()) return Infinity;
    if (error instanceof GuestLimitError || error instanceof NetworkError) return GUEST_PROMPT_LIMIT - usedNow();
    return guestQuota.record(error instanceof ApiError && isQuota(error.body?.quota) ? error.body.quota : undefined);
  },

  /** The server said the allowance is spent. */
  exhaust(): void {
    writeJSON(KEYS.guestPrompts, GUEST_PROMPT_LIMIT);
    openGuestGate();
  },
};

// Any API call that comes back 403 GUEST_LIMIT pins the count and opens the prompt.
onGuestLimit(() => {
  if (isGuest()) guestQuota.exhaust();
});

/** Prompts left for display. `limited` is false for signed-in users (unlimited). */
export function useGuestQuota() {
  const { status } = useSession();
  const used = clamp(useStored<number>(KEYS.guestPrompts, 0));
  const limited = status === 'guest';
  return {
    limited,
    limit: GUEST_PROMPT_LIMIT,
    used,
    remaining: limited ? GUEST_PROMPT_LIMIT - used : Infinity,
  };
}
