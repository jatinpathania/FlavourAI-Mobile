@AGENTS.md

# FlavourAI mobile app

Expo SDK 58 + React Native + TypeScript (strict), Expo Router with file-based routes in `src/app/`.
`@/` maps to `src/`. Android package / iOS bundle id: `com.flavourai.app`. Deep-link scheme: `flavourai://`.

This app is a client of the FlavourAI Next.js backend. The backend source is in the sibling repo
`../AI-Driven-Recipe-and-Diet-Planning-Assistant` — read its route files instead of guessing what an endpoint returns.

## Status & plan

**Read [PLAN.md](PLAN.md) before starting any feature.** It holds the screens, navigation, design tokens, the API routes each
screen uses, what stays on-device vs. on the server, and the build order. Work on the next unchecked task, and tick it off when done.

The backend repo is added as an extra working directory (`.claude/settings.local.json`), so its files can be read without prompts.

## Backend API

- Base URL: `API_URL` from `src/lib/config.ts` (`EXPO_PUBLIC_API_URL`, defaults to https://flavour-ai.vercel.app). All routes are under `/api/...`.
- Never hardcode the URL elsewhere, and never put server secrets in this app — anything `EXPO_PUBLIC_*` ships inside the app bundle.
- Auth: `POST /api/auth/login` with `{ emailOrUsername, password }` → token at `data.token`. Send it as `Authorization: Bearer <token>` on every authed request.
  Tokens last 14 days; treat a 401 as "signed out" and send the user back to login.
- Store the token in `expo-secure-store`, not AsyncStorage.
- Google sign-in on the web uses NextAuth cookies, which don't carry over to the app. The app uses native Google sign-in instead and trades Google's ID token for the same JWT: `POST /api/auth/google` with `{ idToken }` (`src/lib/google-signin.ts`). It needs an installed build; it is not in Expo Go.
- Responses are mostly `{ success, message, data }`; on failure `success` is `false` and `message` is user-readable. Some AI routes (e.g. `chat/plan-week`) differ — check the route file and rely on the HTTP status, not just `success`.
- Guests get 3 free AI prompts, counted by a cookie on the backend.

## Checks

Before saying a task is done: `npx tsc --noEmit` and `npx expo lint` (see AGENTS.md).

## Git

- Repo: github.com/jatinpathania/FlavourAI-Mobile (public) — keep `.env` out of commits.
- Commit messages: short, lowercase, imperative.
- **No `Co-Authored-By` or any AI attribution lines in commits or PRs.**
- Only commit or push when asked.
