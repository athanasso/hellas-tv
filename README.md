# Hellas/Cyprus

Live TV & radio for **Greece** and **Cyprus** — Expo/React Native app with channels from [iptv-org](https://github.com/iptv-org/iptv), [sportfmtv.gr](https://www.sportfmtv.gr), and stations from [radio-browser.info](https://www.radio-browser.info).

## Features

- **Greek & Cypriot TV** from iptv-org (National / Cyprus filters)
- **Live Sports Streams**: basketball and football match streams via SPORT FM TV
- **Radio** (GR + CY) via radio-browser.info with station favorites
- **Android Auto**: Car App Library interface for safe in-car radio & TV audio streaming, steering wheel controls, navigation audio ducking, and phone favorites sync
- **Picture-in-Picture (PiP)** for live streams and recordings (one-tap button + auto-PiP on app minimize)
- **DVR / Stream Recording**: capture live TV (.mp4) and radio (.mp3) for offline playback, with sharing and save-to-device gallery/storage options
- **Chromecast** streaming support for TV broadcasts
- **Official website embeds** for majors (Mega, ERTFLIX, Open, SKAI, Mad…)
- **HLS + website fallback** player (`expo-video` + WebView)
- **Favorites**, search, category chips
- **Real EPG** when a public guide match exists
- High-quality logos from iptv-org `logos.json`

## Stack

- Expo SDK 57 + Expo Router
- TypeScript + React Native 0.86 (React 19)
- `expo-video`, `expo-image`, `expo-media-library`, `react-native-google-cast`, `expo-linear-gradient`, AsyncStorage
- Android Auto (`androidx.car.app:app:1.4.0`, `androidx.media:media:1.7.0`)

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
assets/
  data/                # Curated car radio stations & TV audio streams
plugins/
  android-auto-src/    # Native Kotlin Car App Library implementation
  withAndroidAuto.js   # Expo config plugin for Android Auto
  withProguardRules.js # Custom Proguard keep rules
src/
  app/                 # Expo Router screens
  components/          # UI components (player, channel lists, EPG)
  context/             # App state providers
  lib/                 # Stream parsers, recording engine, storage
  theme/               # Colors and styles
```
