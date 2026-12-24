import { KEYS, useStored, writeJSON } from './store';

/**
 * First-run setup (`OnboardingGate`): shown once per phone, the first time someone
 * signs in or continues as a guest. It covers the app until it is finished or skipped. "Clear kitchen data" does not bring it back.
 */
export const useOnboarded = (): boolean => useStored<boolean>(KEYS.onboarded, false) === true;

export function completeOnboarding(): void {
  writeJSON(KEYS.onboarded, true);
}
