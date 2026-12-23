// The app talks to the live Next.js backend. Only public values belong here:
// every server secret (Gemini, MongoDB, Cloudinary) stays on Vercel.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://flavour-ai.vercel.app').replace(/\/+$/, '');
