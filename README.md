# Hellas/Cyprus

Live TV & radio for **Greece** and **Cyprus** — Expo/React Native app with channels from [iptv-org](https://github.com/iptv-org/iptv) and stations from [radio-browser.info](https://www.radio-browser.info).

## Features

- **Greek & Cypriot TV** from iptv-org (National / Cyprus filters)
- **Radio** (GR + CY) via radio-browser.info
- **Official website embeds** for majors (Mega, ERTFLIX, Open, SKAI, Mad…)
- **HLS + website fallback** player (`expo-video` + WebView)
- **Favorites**, search, category chips
- **Real EPG** when a public guide match exists
- High-quality logos from iptv-org `logos.json`

## Stack

- Expo SDK 57 + Expo Router
- TypeScript
- `expo-video`, `expo-image`, `expo-linear-gradient`, AsyncStorage

## Run

```bash
npm install
npx expo start
```

```bash
npm run android
npm run ios       # macOS only
npm run typecheck
```

## App structure

```
src/
  app/                 # Expo Router screens
  components/
  context/
  lib/
  theme/
```
