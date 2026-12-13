@AGENTS.md

# FlavourAI mobile app

Expo SDK 58 + React Native + TypeScript (strict), Expo Router with file-based routes in `src/app/`.
`@/` maps to `src/`. Android package / iOS bundle id: `com.flavourai.app`. Deep-link scheme: `flavourai://`.

This app is a client of the FlavourAI Next.js backend. The backend source is in the sibling repo
`../AI-Driven-Recipe-and-Diet-Planning-Assistant` — read its route files instead of guessing what an endpoint returns.

## Status

Early scaffold: only `src/app/_layout.tsx`, `src/app/index.tsx` (placeholder) and `src/lib/config.ts` exist so far.
Planned screens mirror the web app: Kitchen AI chat, recipes & favourites, meal plans, calorie log, cooking sessions, profile.

## Backend API

- Base URL: `API_URL` from `src/lib/config.ts` (`EXPO_PUBLIC_API_URL`, defaults to https://flavourai.vercel.app). All routes are under `/api/...`.
- Never hardcode the URL elsewhere, and never put server secrets in this app — anything `EXPO_PUBLIC_*` ships inside the app bundle.
- Auth: `POST /api/auth/login` with `{ emailOrUsername, password }` → token at `data.token`. Send it as `Authorization: Bearer <token>` on every authed request.
  Tokens last 14 days; treat a 401 as "signed out" and send the user back to login.
- Store the token in `expo-secure-store`, not AsyncStorage.
- Google sign-in on the web uses NextAuth cookies, which don't carry over to the app; use email/password (JWT) unless a mobile Google flow is built on the backend first.
- Responses are mostly `{ success, message, data }`; on failure `success` is `false` and `message` is user-readable. Some AI routes (e.g. `chat/plan-week`) differ — check the route file and rely on the HTTP status, not just `success`.
- Guests get 3 free AI prompts, counted by a cookie on the backend.

## Checks

Before saying a task is done: `npx tsc --noEmit` and `npx expo lint` (see AGENTS.md).

## Git

- Repo: github.com/jatinpathania/FlavourAI-Mobile (public) — keep `.env` out of commits.
- Commit messages: short, lowercase, imperative.
- **No `Co-Authored-By` or any AI attribution lines in commits or PRs.**
- Only commit or push when asked.
