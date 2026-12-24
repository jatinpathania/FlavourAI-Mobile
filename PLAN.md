# FlavourAI Mobile — Build Plan

The working plan for building the app. Pick the next unchecked task, build it, run the checks, tick it off.
One task per session/PR — don't build several phases at once.

**Goal:** the FlavourAI web app's kitchen (`flavour-ai.vercel.app/kitchen`), rebuilt as a native Android/iOS app
that feels native, not like a wrapped website. Same features, same data rules, same brand.

**Source of truth for behaviour:** the web app in `../AI-Driven-Recipe-and-Diet-Planning-Assistant`.
Each screen below names the web page and files to read before building it. Copy *behaviour and rules*, not markup —
web components (Tailwind, Radix, Framer Motion, localStorage) don't port; rebuild with React Native primitives.

---

## Key decisions

1. **Where data lives — same split as the web app.**
   - **Backend (API):** sign-in/accounts, profile, and every AI call (chat, recipe generation, calorie estimate, day/week planning, dish photos).
   - **On the device:** recipes, favourites, cook history and progress, calorie log and goal, meal plan, pantry, shopping list, timers, settings.
     The web keeps these in `localStorage` (keys and shapes: `lib/store/local.js`, `lib/store/hooks.js`). Mobile uses a small typed key-value store
     wrapper (`src/lib/store.ts`) — check the Expo SDK 58 docs for the recommended storage module before choosing one. Reuse the web's key names and data shapes
     so a future cloud sync can map them 1:1.
2. **Don't use** `/api/calories*`, `/api/meal-plans*`, `/api/cooking-sessions*` or `/api/recipes` yet — the web app doesn't either, and mobile keeps that data on the
   device to match. (The first three were secured in Dec 2026: they now require a Bearer token, scope everything to that user, and return
   `{ success, data }`. They're the starting point for cloud sync later.)
3. **Auth = email/password JWT**, or Google sign-in traded for the same JWT (`POST /auth/google`, see the feedback round below). Token in `expo-secure-store`.
4. **Guests** can use the app with 3 free AI prompts (the backend counts them with a cookie). On native, check early that the cookie
   persists between requests; if it doesn't, require sign-in before AI features instead.
   *Status:* requests send `credentials: 'include'`, and the on-device mirror (`guest-quota.ts`) enforces the limit even if the cookie
   is lost. The server does set it (`flavour_gq`, Secure, HttpOnly, 30 days) and returns `quota` with each reply. Still to confirm on a
   real device: as a guest, the server's `quota.used` should climb 1 → 2 → 3 across chat messages (if it stays at 1, the cookie isn't kept).
5. **Dark theme by default** (like the web kitchen), with a light theme and a setting to switch.

---

## Design

Match the web kitchen (`app/kitchen/kitchen.css`, `app/layout.js`). Put these in `src/theme/` as typed tokens — never hardcode colours in screens.

| Token | Dark (default) | Light |
|---|---|---|
| `bgBase` | `#070b09` | `#f7faf8` |
| `bgPanel` | `#0b120e` | `#ffffff` |
| `bgCard` | `#111a14` | `#ffffff` |
| `bgHover` / pressed | `#1a271e` | `#ecf7f1` |
| `textMain` | `#f3f4f6` | `#0f1f17` |
| `textMuted` | `#829a8b` | `#5f7769` |
| `brand` | `#10b981` | `#10b981` |
| `brandText` (brand-coloured text and icons) | `#10b981` | `#047857` |
| `brandHover` / pressed | `#34d399` | `#059669` |
| `brandLight` (tints) | `rgba(16,185,129,0.10)` | `rgba(16,185,129,0.10)` |
| `border` | `#1a271e` | `#e2ebe5` |
| `borderLight` | `#24362a` | `#cfdcd4` |
| `accent` (sparing highlights) | `#a3e635` | `#b5f542` |

- **Font:** Plus Jakarta Sans (400/500/600/700/800) for the whole app.
- **Feel:** rounded cards (≈16px radius), soft shadows in light mode, emerald brand, food emoji on dishes (the AI returns an `emoji` per dish).
  Primary buttons: brand background with black text (as on the web).
- **App icon & splash:** replace the Expo defaults in `app.json` (splash `#208AEF`, adaptive icon `#E6F4FE`) with brand colours and the FlavourAI logo (`../AI-Driven-Recipe-and-Diet-Planning-Assistant/app/logo.png`, `app/icon.png`).

---

## Navigation

```
(auth) stack            login · signup · verify-code · forgot-password · reset-password
(tabs)
 ├─ Chat                Kitchen AI chat (home)
 ├─ Recipes             My recipes | Favourites  →  recipe/[key]  →  cook (full screen)
 ├─ Plan                Meal plan (by date)  →  week-planner
 ├─ Calories            Today's log, goal ring, AI estimate
 └─ Me                  Profile · Settings · Shopping list · Timers · Sign out
```

Use Expo Router (routes in `src/app/`). Check the SDK 58 docs for native tabs before building the tab bar.

---

## API reference (what the app uses)

Base: `API_URL` + `/api`. Authed requests send `Authorization: Bearer <token>`. Read the route file for exact shapes before building a screen.

| Endpoint | Body / query | Returns |
|---|---|---|
| `POST /auth/login` | `{ emailOrUsername, password }` | `data: { _id, username, fullName, email, profileImage, token }` |
| `GET /auth/me` | — | `data: user` |
| `POST /auth/signup` | `{ username, fullName, email, password }` | `{ otpRequired, email, codeLength, expiresInSec, resendInSec }` |
| `POST /auth/signup/verify` | `{ email, code }` | `data: { …user, token }` · errors carry `code` (`OTP_INVALID` + `attemptsLeft`, `OTP_EXPIRED`, `USERNAME_TAKEN`, …) |
| `POST /auth/signup/resend` | `{ email }` | new code (429 if too soon) |
| `POST /auth/password/forgot` → `/verify` → `/reset` (+ `/resend`) | `{ email }` → `{ email, code }` → `{ email, resetToken, password }` | 3-step reset; `/reset` returns `data: { …user, token }` |
| `PUT /users/profile` | `{ fullName?, bio? }` (username can't change) | `data: user` |
| `POST /chat` | `{ message, history?, mode?: 'chat'\|'estimate'\|'plan', preferences?, portion? }` | `chat`: `{ success, message }` (markdown), `offTopic` possible · `estimate`: `{ calories }` · `plan`: `{ meals }` |
| `POST /chat/generate-recipe` | `{ ingredients, preferences? }` | `{ success, recipe }` — recipe: `recipeName, description, servings, time, difficulty, ingredients[], instructions[], calories, protein, carbs, fat, tags[], emoji` |
| `POST /chat/plan-week` | `{ vegetables[], staples?, days[], preferences? }` | `{ success, days: [{ Breakfast, Lunch, Dinner }] }`, each dish `{ name, emoji, calories, uses }` |
| `GET /recipes/photo?name=` | dish name | `{ success, url }` (`url: null` if none) |

- **Every AI call** sends `preferences` = `{ diet, avoid, skill, units, maxCookTime }` from Settings (web: `utils/api.js` → `preferences()`).
- **Guest limit:** AI routes return **403 `{ code: 'GUEST_LIMIT' }`** when the 3 free prompts are used → show a sign-in prompt. Guest responses include `quota` (prompts left).
- Some AI routes return only `{ message }` on errors (no `success` field) — always check the HTTP status.

---

## Build phases

### Phase 0 — Foundation
- [x] Theme tokens (`src/theme/`) for dark + light, a `useTheme()` hook, Plus Jakarta Sans loaded
- [x] API client `src/lib/api.ts`: base URL, JSON, Bearer token, typed responses, 401 → sign out, `GUEST_LIMIT` → typed error
- [x] Local store `src/lib/store.ts`: typed get/set/subscribe, same keys as web `lib/store/local.js` (theme saved under `kitchen-theme`)
- [x] Auth state: token in secure store, current user, sign in / sign out (`src/lib/session.ts`, read with `useSession()`)
- [x] Route skeleton: `(auth)` stack + `(tabs)` with 5 empty tab screens, themed
- [x] Brand app icon + splash in `app.json`

**Where things live** (use these in later phases):
- `src/lib/api.ts` — `apiRequest()`, `ApiError` (`.code`, `.num('attemptsLeft')`), `GuestLimitError`, `NetworkError`, `errorMessage()`. AI calls: pass a longer `timeoutMs`.
- `src/lib/auth-api.ts` — typed account endpoints + `User`. Add other endpoint groups as sibling files (e.g. `chat-api.ts`).
- `src/lib/store.ts` — `KEYS`, `readJSON` / `writeJSON` / `updateJSON` / `useStored` (SQLite kv-store on native, localStorage on web).
- `src/lib/session.ts` — `useSession()` → `{ status: 'signedIn' | 'guest' | 'signedOut', user }`, `signIn`, `signOut`, `continueAsGuest`.
- `src/lib/guest-quota.ts` — every AI call: `guestQuota.guard()` before, `guestQuota.record(res.quota)` after; `useGuestQuota()` for "N prompts left". A 403 `GUEST_LIMIT` opens the sign-in sheet on its own.
- `src/components/ui/` — `Button`, `TextField`, `Notice`, `Icon` (SF Symbols / Material Symbols), `IconButton`, `Segmented`,
  `TabScreen`, `EmptyState`, and `toast()` (feedback with an optional Undo / View action).
- `src/lib/recipes.ts` — `Recipe` type, `normalizeRecipe`, `parseRecipeText`, library / favourites / shopping / `startCooking`
  (web: `lib/recipe/normalize.js` + KitchenDataContext). `src/lib/recipe-parse.ts` — scaling, units, durations (identical output to
  the web's `parse.js`, checked on 857 cases).
- `src/lib/settings.ts` — `useSettings()`, defaults as on the web; `aiPreferences()` goes with every AI call.
- `src/lib/chat-api.ts` — `/chat`, `/chat/generate-recipe`, `/recipes/photo`. `src/lib/recipe-photos.ts` — background photo lookups.
- `src/features/chat/chat-store.ts` — transcript (`flavour:chat`) and the send / retry flow; `src/components/Markdown.tsx` renders replies.
- `src/lib/timers.ts` — `addTimer` / pause / resume / `useTimers()` (+ notifications); `src/lib/cooking.ts` — cook session, history,
  `useStreak()`; `src/lib/calories.ts` — the calorie log; `src/lib/date.ts` — local-day keys (never UTC); `src/lib/use-now.ts`.
- `src/components/ui/ProgressRing.tsx` (react-native-svg), `Stepper.tsx`.
- `src/lib/meal-plan.ts` — the plan (add / fill / tick / remove with undo), `ingredientsForDays`; `pantry.ts`, `vegetables.ts` (week planner);
  `shopping.ts` (the list screen's side); `reset-kitchen.ts`; `navigation.ts` — `goToTab()` from any screen.
- `src/features/plan/` — `ai-plan.ts` (both AI planners), `plan-day.ts` (`openPlanDay(date)`), `SlotCard`, `PlanRecipeSheet`.
- `src/components/ui/Chip.tsx`, `Sheet.tsx` (bottom sheet), `ScreenHeader.tsx` (back or close + title).
- Routes: `/recipe/[key]` (detail, by recipe key), `/create-recipe` (modal), `/cook` (full-screen), `/timers`, `/log-food` (modal),
  `/week-planner`, `/plan-meal` (modal), `/shopping`, `/settings`, `/edit-profile` (modal).

### Phase 1 — Accounts  · web: `components/Auth/AuthPage.jsx`, `app/api/auth/**`
- [x] Login (email or username + password)
- [x] Sign up → 6-digit code screen (resend timer, attempts left, error codes)
- [x] Forgot password → code → new password
- [x] Session restore on launch (`/auth/me`), sign out
- [x] Guest mode: browse without an account; sign-in prompt on `GUEST_LIMIT`

### Phase 2 — Kitchen AI chat  · web: `app/kitchen/page.jsx`, `components/AIChef/ChatMessage.jsx`, `lib/chat/format.jsx`
- [x] Chat list with user/AI bubbles, send box, typing indicator, history kept on device
- [x] Render the AI's markdown (bold/italic/code + lists) as RN `Text` — never as HTML
- [x] Recipe replies shown as a recipe card (title, servings, kcal/protein/time line, ingredients, steps) with **Save** and **Cook**
- [x] Off-topic and error replies, guest prompts-left indicator
- Added later: "add to meal plan" on recipe cards and recipe requests from planned meals (Phase 6), the local "20 min timer" intent (Phase 4).

### Phase 3 — Recipes  · web: `app/kitchen/recipes/page.jsx`, `app/kitchen/favourites/page.jsx`, `lib/recipe/*`
- [x] Recipes list (search, empty state) + favourites toggle and Favourites view
- [x] Generate a recipe from ingredients (`/chat/generate-recipe`)
- [x] Recipe detail: servings scaling and metric/imperial (port `lib/recipe/parse.js`), nutrition
- [x] Dish photos via `/recipes/photo` (cache the URL on the recipe), emoji fallback
- [x] Add ingredients to shopping list
- The sample library is seeded on first launch, as on the web. Items land in `flavourai_shopping`; the list screen is Phase 7.

### Phase 4 — Cook mode  · web: `app/kitchen/cook/page.jsx`, `app/kitchen/timer/page.jsx`, `context/TimersContext.jsx`
- [x] Full-screen step-by-step, big text, swipe/next, progress saved
- [x] Screen stays awake while cooking
- [x] Timers detected from steps ("simmer for 8 minutes") + manual timers, still running when the app is in the background (notification when done)
- [x] Log a finished cook (cook history / streak)
- Route is `/cook` (it reads the active recipe, like the web). Timers: `/timers` (also from Me). Each running timer schedules a local
  notification for its end time (`expo-notifications`), so it rings with the app closed. Chat's "20 min timer" starts one locally.
- Check on a device: notification permission prompt, and a timer ringing with the app in the background.

### Phase 5 — Calories  · web: `app/kitchen/calories/page.jsx`
- [x] Today's log by date, daily goal (default 2000) with progress ring
- [x] Add food: name + portion → AI estimate (`/chat` `mode: 'estimate'`) or manual kcal
- [x] Edit/delete entries, change goal
- Calories tab + `/log-food` (modal; add and edit). Goal lives in `settings.dailyCalorieGoal` (as on the web).

### Phase 6 — Planning  · web: `app/kitchen/meal-plan/page.jsx`, `app/kitchen/veg-planner/page.jsx`, `context/KitchenDataContext.jsx`, `lib/kitchen/vegetables.js`
- [x] Meal plan by real date (slots: Breakfast, Lunch, Snack, Dinner), add from recipes
- [x] "Fill with AI" for a day (`/chat` `mode: 'plan'`) — only fills empty slots
- [x] Week planner: pick vegetables + staples + days → `/chat/plan-week` → the plan lands straight in the meal plan
- Plan tab + `/week-planner` + `/plan-meal` (modal; add and edit, `date`, `slot`, `id?`). Recipes go on the plan from the recipe detail and
  chat cards (`PlanRecipeSheet`). Ticking a meal logs its calories; unticking, removing or replacing it takes them back out.
- A meal's recipe button opens the saved recipe, or asks the chat for one (this replaces the web's `?ask=` hand-off).
- `src/lib/vegetables.ts` is a copy of the web's catalogue: update both together, the server checks plans against its own.

### Phase 7 — Me  · web: `app/kitchen/profile/page.jsx`, `app/kitchen/settings/page.jsx`, `app/kitchen/shopping/page.jsx`
- [x] Profile: name, bio (editable), username (read-only), stats
- [x] Settings: diet, foods to avoid, skill, units, max cook time, theme
- [x] Shopping list (check off, clear, add from recipes)
- Me tab + `/edit-profile` (modal, signed in only), `/settings`, `/shopping`. Settings also has the calorie goal, auto step timers and
  "Clear kitchen data". Not ported: the web's "Export as JSON".
- Foods to avoid are capped at 12 × 30 characters because the server only passes that much to the AI.

### Phase 8 — Release
- [x] Polish: haptics, pull-to-refresh, loading/empty/error states everywhere, accessibility labels, small-screen check
  - Haptics go through `src/lib/haptics.ts`; success and error toasts already buzz, so don't add one next to a `toast()`.
  - Pull-to-refresh (`useRefreshControl`) only where something comes from the server: the profile on Me, and missing dish photos on Recipes.
  - A screen that crashes shows `ScreenError` (Try again) instead of closing the app; unknown links show `+not-found`.
  - Timers use Android's alarm-clock delivery so battery saving can't delay them. That needs the exact-alarm permissions in `app.json`.
    Before any Play Store release, re-check `USE_EXACT_ALARM` against Google's exact-alarm policy.
  - Text and icons in the brand colour use `brandText`, not `brand`: the emerald is too pale to read on white.
  - UI pass: empty meals are one line each on Plan, Log food offers recent foods ("Log again"), Create with AI offers starting points.
  - Bug pass (differs from the web on purpose): `startCooking` cooks the exact recipe given, not a saved one with the same name, and resumes it if
    it's already underway; planning or saving a recipe replaces the saved version; `recipeKey` keeps non-Latin names (Hindi…) apart.
  - Guest prompts: any answer from the server counts, no answer (offline, timeout) doesn't. After a failed AI call use `guestQuota.recordFailure(err)`.
  - Checked at 320×568 in both themes (web export). Not yet checked on a phone: haptics, large system font, TalkBack/VoiceOver.
- [x] `eas.json` (development, preview = installable APK, production = store bundle)
  - The development profile needs `npx expo install expo-dev-client` first.
- [x] EAS project: `npx eas-cli@latest login`, then `npx eas-cli@latest init` (needs the owner's Expo account)
- [ ] Preview APK on a real Android phone: `npx eas-cli@latest build -p android --profile preview`

---

## Feedback round — 23 Dec 2026

Progress: 7 of 9 done · `███████░░` (3 is built and waits on setup outside the code; 6 is parked)

- [x] **1. Launch logo stays longer** — `src/components/LaunchScreen.tsx`: the logo with a loading bar takes over from the native splash and stays at least `MIN_LAUNCH_MS` (2.2 s), then fades into the app.
- [x] **2. Smaller text** — the type scale in `src/theme/tokens.ts` is one step down (display 30→26, title 24→21, heading 18→16, body 15→14, caption 13→12, button 15→14).
- [ ] **3. Google sign-in** — built, not yet working end to end. App: "Continue with Google" on login and sign-up (`GoogleButton`, `src/lib/google-signin.ts`, `@react-native-google-signin/google-signin`). Backend: `POST /api/auth/google` verifies Google's ID token and returns our JWT. Still needed:
  1. Google Cloud project 816303022321 (the one the website's Google login uses): an OAuth client of type **Android**, package `com.flavourai.app`, SHA-1 `F6:8A:6F:08:03:8B:2E:BA:D1:5F:4D:EC:19:D9:7F:47:C5:75:6F:75` (the EAS keystore, read from the v1.0.0 APK).
  2. Deploy the backend with the new route.
  3. A new build: the library is native code, so the v1.0.0 APK and Expo Go don't have it.
  - Not done for iOS: that needs an iOS OAuth client and the library's config plugin with `iosUrlScheme` in `app.json`.
- [x] **4. AI replies too small** — the avatar moved above the reply, so recipe cards and long answers use the full width; short answers get a bubble at least half the screen wide (`MessageBubble.tsx`). To confirm on a phone.
- [x] **5. First-run onboarding** — `OnboardingGate` (`src/features/onboarding/`): welcome, diet, foods to avoid, cooking confidence + cook time; once per phone (`flavour:onboarded`), skippable, saves into Settings.
- [ ] **6. Supabase next to MongoDB** — to be scoped: what should live in Supabase?
- [x] **7. Finding: is saving chat history worth it?** — recommendation: not on the server for now. The transcript stays on the phone; what is worth keeping (recipes, plans) is saved on its own and is what cloud sync should carry.
- [x] **8. Contact / support** — Me → Help & support (`/support`): FAQ + "Email us" (theflavourai@gmail.com, `SUPPORT_EMAIL` in `src/lib/config.ts`) with app and device details filled in.
- [x] **9. Notifications: meal reminders** — a notification at each meal time (8:00, 12:30, 16:30, 19:00) when a meal is planned and not ticked off; tapping it opens that day's plan. Off by default: turned on from the Plan tab's prompt or Settings → Notifications. These are local notifications scheduled on the phone from the plan (`src/lib/meal-reminders.ts`, `useMealReminders`), so no server or Firebase is involved. Server-sent push (news, offers) is still to be decided, and would need Firebase credentials on EAS plus a backend route for push tokens.

Not yet checked on a phone: tasks 1, 2, 4, 5 and 8 were checked in the web build only; Google sign-in and meal reminders can't run on the web at all, so they are untested beyond type-check, lint and an Android bundle.

## Later / needs backend work first
- Cloud sync of recipes, plans and calories (secure the unauthenticated routes, or new authed endpoints)
- Google sign-in on mobile
- Push notifications (meal reminders)
- Voice input in chat, photo-based recipe search

## Later / not now
- Play Store release and store listing assets (decided Dec 2026: share the APK directly first)
