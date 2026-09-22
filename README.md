# Hellas Live

React Native live-TV app for Greek channels — Hellas Live style UI, powered by the same iptv-org channel/stream logic as [greek-tv](https://github.com/athanasso/greek-tv).

## Features

- **All Greek channels** from [iptv-org](https://github.com/iptv-org/iptv)
- **HLS player** via `expo-video` (fullscreen + picture-in-picture)
- **Search & category filters** on Live TV
- **Favorites** persisted with AsyncStorage
- **Logo fallbacks** via Google Favicon API
- **1-hour local cache** for fast startup after the first fetch

## Stack

- Expo SDK 57 + Expo Router
- TypeScript
- React Native
- `expo-video`, `expo-linear-gradient`, AsyncStorage

## Run

```bash
npm install
npx expo start
```

Then press `a` for Android emulator / Expo Go, or scan the QR code on a device.

```bash
npm run android
npm run ios       # macOS only
npm run typecheck
```

## App structure

```
src/
  app/                 # Expo Router screens
    (tabs)/            # Live TV · Favorites
    watch/[id].tsx     # Player
  components/
  context/
  lib/                 # IPTV fetch, website live, logo helpers
  theme/
```

## Notes

- Some IPTV streams may be geo-blocked, offline, or require specific headers.
- Schedule/EPG is not shown until a real guide feed is wired (no placeholder data).
- After adding native modules beyond Expo Go’s set, use a [development build](https://docs.expo.dev/develop/development-builds/introduction/).
