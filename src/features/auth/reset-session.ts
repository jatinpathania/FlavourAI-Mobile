/**
 * The one-time reset token from step 2 of "forgot password", handed to the
 * new-password screen in memory rather than as a route param, so it never
 * appears in a URL or navigation state. Lost if the app restarts — the
 * screen then asks for a new code.
 */
type ResetSession = { email: string; resetToken: string };

let current: ResetSession | null = null;

export const resetSession = {
  get: (): ResetSession | null => current,
  set: (session: ResetSession) => {
    current = session;
  },
  clear: () => {
    current = null;
  },
};
