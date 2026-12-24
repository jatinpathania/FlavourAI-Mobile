// The app talks to the live Next.js backend. Only public values belong here:
// every server secret (Gemini, MongoDB, Cloudinary) stays on Vercel.
/** Where "Email us" on the Help & support screen sends mail. Setting the variable to nothing hides that button. */
export const SUPPORT_EMAIL = (process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? 'theflavourai@gmail.com').trim();

/**
 * The backend's Google OAuth client id (type "Web application"), the same one the website signs in with.
 * Google sign-in in the app asks for an ID token made out to it, which `POST /api/auth/google` then accepts.
 * A client id is public. Setting the variable to nothing hides the Google button.
 */
export const GOOGLE_WEB_CLIENT_ID = (
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '816303022321-4pn80lm7so20v4tflicvvh3eidedttlu.apps.googleusercontent.com'
).trim();

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://flavour-ai.vercel.app').replace(/\/+$/, '');
