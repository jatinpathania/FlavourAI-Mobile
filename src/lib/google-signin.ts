import { Platform } from 'react-native';

import { GOOGLE_WEB_CLIENT_ID } from './config';

/**
 * Native Google sign-in (Android / iOS). It hands back a Google ID token,
 * which the backend trades for our own session token (`authApi.google`).
 *
 * The library is native code: it is in installed builds (APK, development
 * build) but not in Expo Go or on the web, so it is loaded only when the
 * button is pressed and a missing module becomes a readable message.
 *
 * Android also needs an OAuth client of type "Android" in the same Google
 * Cloud project, with this app's package name and the SHA-1 of the key the
 * build is signed with. Without it Google answers DEVELOPER_ERROR (code 10).
 */

export const googleSignInAvailable = Platform.OS !== 'web' && GOOGLE_WEB_CLIENT_ID !== '';

/** A failure with a message that can be shown as it is. */
export class GoogleSignInError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GoogleSignInError';
  }
}

let configured = false;

async function load() {
  const mod = await import('@react-native-google-signin/google-signin');
  if (!configured) {
    mod.GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
    configured = true;
  }
  return mod;
}

/** Opens Google's account chooser. Resolves the ID token, or null when the person closed it. */
export async function getGoogleIdToken(): Promise<string | null> {
  let mod: Awaited<ReturnType<typeof load>>;
  try {
    mod = await load();
  } catch {
    throw new GoogleSignInError('Google sign-in isn’t part of this build of the app. Use your email and password instead.');
  }
  const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = mod;

  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Forget the account used last time, so the chooser always opens and a second account can be picked.
    await GoogleSignin.signOut().catch(() => {});
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return null;
    if (!response.data.idToken) throw new GoogleSignInError('Google didn’t finish signing you in. Please try again.');
    return response.data.idToken;
  } catch (error) {
    if (error instanceof GoogleSignInError) throw error;
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED || error.code === statusCodes.IN_PROGRESS) return null;
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new GoogleSignInError('Google Play services are missing or out of date on this phone.');
      }
      // Code 10 (DEVELOPER_ERROR): the Android OAuth client's package name or SHA-1 doesn't match this build.
      console.warn('[google-signin] failed with code', error.code);
    }
    throw new GoogleSignInError('Google sign-in didn’t work. Please try again, or use your email and password.');
  }
}
