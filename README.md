<div align="center">

<img src="https://raw.githubusercontent.com/jatinpathania/AI-Driven-Recipe-and-Diet-Planning-Assistant/main/app/logo.png" alt="FlavourAI" width="420" />

# FlavourAI Mobile

### Your AI chef, in your pocket

The native Android & iOS app for [FlavourAI](https://github.com/jatinpathania/AI-Driven-Recipe-and-Diet-Planning-Assistant) — the AI recipe and diet planning assistant.

[![Download APK](https://img.shields.io/badge/Download-Android%20APK-3DDC84?style=for-the-badge&logo=android&logoColor=white)](https://github.com/jatinpathania/FlavourAI-Mobile/releases/latest/download/flavour-ai.apk)
[![Web App](https://img.shields.io/badge/Web%20App-flavour--ai.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://flavour-ai.vercel.app)
[![Backend](https://img.shields.io/badge/Backend-FlavourAI-47A248?style=for-the-badge&logo=github&logoColor=white)](https://github.com/jatinpathania/AI-Driven-Recipe-and-Diet-Planning-Assistant)

![Expo](https://img.shields.io/badge/Expo_SDK_58-000020?style=flat-square&logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React_Native-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Android](https://img.shields.io/badge/Android-3DDC84?style=flat-square&logo=android&logoColor=white)
![iOS](https://img.shields.io/badge/iOS-000000?style=flat-square&logo=apple&logoColor=white)

> 🧪 **Feature complete** — every screen is built; next is testing the first APK on real phones.

</div>

---

## 📲 Download

**[Download the Android app (APK)](https://github.com/jatinpathania/FlavourAI-Mobile/releases/latest/download/flavour-ai.apk)**, about 116 MB. This link always gives the latest version; older ones are on the [releases page](https://github.com/jatinpathania/FlavourAI-Mobile/releases).

1. Open the link on your Android phone and download the file.
2. Open it and allow installs from this source if Android asks.
3. If Play Protect shows a warning, choose **More details → Install anyway**. It can appear because the app isn't on the Play Store.

To update, install the newer APK over the old one; your saved recipes and settings stay.

---

## ✨ Features

| | |
|---|---|
| 🧠 **Kitchen AI chat** | Ask anything about cooking and get answers grounded in a curated recipe knowledge base. |
| 🍳 **Recipe generator** | Turn the ingredients you have into a full recipe with steps, timings and nutrition. |
| 🗓️ **Weekly meal plans** | Plan the week's dishes around what's in your kitchen and your diet. |
| ⚖️ **Calorie tracking** | Log meals and keep an eye on your daily calorie goal. |
| ❤️ **Recipes & favourites** | Your saved recipes, with photos, always at hand. |
| 👩‍🍳 **Cooking mode** | Cook step by step with timers, hands-free. |

---

## 🛠️ Tech Stack

| | |
|---|---|
| **Framework** | [Expo](https://expo.dev) SDK 58 · React Native · React 19 |
| **Language** | TypeScript (strict) |
| **Navigation** | [Expo Router](https://docs.expo.dev/router/introduction/) — file-based routes in `src/app/` |
| **Backend** | FlavourAI Next.js API on Vercel (JWT auth) — [source](https://github.com/jatinpathania/AI-Driven-Recipe-and-Diet-Planning-Assistant) |
| **Builds** | [EAS Build](https://docs.expo.dev/build/introduction/) for Android & iOS |

---

## 🚀 Getting Started

### Prerequisites

- Node.js 20+
- The **Expo Go** app on your phone ([Android](https://play.google.com/store/apps/details?id=host.exp.exponent) · [iOS](https://apps.apple.com/app/expo-go/id982107779)), or an Android emulator / iOS simulator

### Run it

```bash
git clone https://github.com/jatinpathania/FlavourAI-Mobile.git
cd FlavourAI-Mobile
npm install

cp .env.example .env    # points the app at the live backend
npx expo start
```

Scan the QR code with Expo Go (Android) or the Camera app (iOS), or press `a` for Android / `i` for iOS / `w` for web.

### Build an Android APK

APKs are built in the cloud with [EAS Build](https://docs.expo.dev/build/introduction/), so Android Studio isn't needed. You need a free [Expo account](https://expo.dev/signup).

```bash
npx eas-cli@latest login
npx eas-cli@latest init                                   # first time only
npx eas-cli@latest build -p android --profile preview     # gives a link to the .apk
```

Open the link on the phone, download the APK and install it (Android asks to allow installs from this source).

### Publish a new version

Links from Expo expire, so the APK is shared through GitHub Releases. After a build finishes, copy its `.apk` link (`npx eas-cli@latest build:list` shows it) and push a version tag with that link as the message. [A workflow](.github/workflows/release-apk.yml) then creates the release.

```bash
git tag -a v1.0.1 -m "https://expo.dev/artifacts/eas/<id>.apk"
git push origin v1.0.1
```

### Configuration

| Variable | Default | What it does |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | `https://flavour-ai.vercel.app` | Backend the app talks to. Set it to your computer's LAN address (e.g. `http://192.168.1.20:3000`) to use a locally running backend. |

> ⚠️ Every `EXPO_PUBLIC_*` value is bundled into the app and readable by anyone. Never put API keys or secrets here — they stay on the backend.

### Scripts

| Command | What it does |
|---|---|
| `npm start` | Start the Expo dev server |
| `npm run android` / `npm run ios` / `npm run web` | Start and open on a platform |
| `npm run lint` | Lint |
| `npx tsc --noEmit` | Type-check |
| `npx expo install <package>` | Add a package (picks the version that matches the SDK) |

---

## 📁 Project Structure

```
├── src/
│   ├── app/            # screens & layouts (Expo Router: every file is a route)
│   ├── components/     # shared UI
│   ├── features/       # chat, recipes, meal plan, calories, auth
│   ├── lib/            # API client, session, on-device data (config.ts: API base URL)
│   └── theme/          # colours, fonts, spacing
├── assets/             # app icon, splash screen, images
├── app.json            # Expo config (name, icons, bundle id: com.flavourai.app)
├── eas.json            # build profiles (preview = APK)
└── AGENTS.md           # project rules for AI coding assistants
```

---

## 🗺️ Roadmap

- [x] Expo project, routing, and backend config
- [x] Sign in / sign up (email + verification code)
- [x] Kitchen AI chat & recipe generator
- [x] Saved recipes & favourites
- [x] Weekly meal planner
- [x] Calorie log
- [x] Cooking mode with timers
- [x] Android APK on GitHub Releases
- [ ] iOS build

---

## 👥 Contributors

- **Jatin Pathania** — Full-Stack Developer
- **Vaibhav Kumar** — Full-Stack Developer

<div align="center">

---

### ✨ Cook Smart. Eat Smart. Live Healthy.

</div>
