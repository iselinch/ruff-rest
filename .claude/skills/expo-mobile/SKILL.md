---
name: expo-mobile
description: Use when building or changing the React Native (Expo) owner app in mobile/ — screens, components, styling, navigation, live data from the Pi API, local storage, or running the app on a phone or emulator.
---

# Expo / React Native app (mobile/)

## Stack

- Expo (managed workflow), TypeScript, **expo-router** (file-based routes in `mobile/app/`).
- Add native packages with `npx expo install <pkg>` so the version matches the Expo SDK.
- Don't run `npx expo prebuild` or commit `ios/`/`android/` folders; EAS builds generate them.

## React Native is not React DOM

| Web (React DOM) | React Native — use this |
|---|---|
| `<div>` | `<View>` |
| `<span>`, `<p>`, `<h1>` | `<Text>` (ALL text must be inside `<Text>`, or the app crashes) |
| `<button onClick>` | `<Pressable onPress>` |
| `<input>` | `<TextInput onChangeText>` |
| `<img src>` | `<Image source>` (or `expo-image`) |
| long lists with `.map()` | `<FlatList data renderItem>` (virtualised) |
| CSS files, classes, Tailwind | `StyleSheet.create({...})`, style objects, numbers without `px` |
| flexbox is row by default | flexbox is **column** by default; no grid, no `float` |
| `react-router`, URLs | `expo-router`: files in `app/`, `<Link href>`, `router.push()` |
| `localStorage` | `@react-native-async-storage/async-storage` (async!); `expo-secure-store` for tokens |
| `window`, `document` | don't exist |
| `EventSource` (SSE) | `react-native-sse` (same API) |
| hover states | none on phones; use `Pressable`'s `pressed` state |

What stays the same: components, props, hooks (`useState`, `useEffect`), context, `fetch`, TypeScript, npm.

## Our screens (mobile/app/)

1. `index.tsx` Home: "Leaving now", last tip, device online/offline.
2. `away.tsx` While away: live state via SSE from `GET /api/live`, time since leaving, "I'm home".
3. `report/[id].tsx` Report: numbers in plain language, calm/restless timeline, tip,
   and the line "This is a suggestion, not a diagnosis."
4. `history.tsx` Past sessions.
5. `settings.tsx` Notifications permission (see expo-push skill).

## Talking to the Pi

- API base URL from `process.env.EXPO_PUBLIC_API_URL` (the tunnel's HTTPS address). Public value only.
- iOS blocks plain `http://`; always use the HTTPS tunnel address, also during development.
- `localhost` on a phone is the phone itself, not your laptop. Use the tunnel URL or your laptop's LAN IP.
- Put all API calls in `mobile/src/api.ts` so screens never build URLs themselves.
- The app only shows states the API returns. Never compute resting/restless in the app.

## Running

- `npx expo start` → scan the QR code with **Expo Go** (Android/iOS). Good for all UI work.
- Android emulator: Android Studio → Device Manager, then press `a` in the Expo terminal.
- iOS simulator needs a Mac (press `i`). Without a Mac, use Expo Go on a real iPhone.
- Debugging: press `j` in the Expo terminal to open React Native DevTools.
- Push notifications do NOT work in Expo Go: use a development build (expo-push skill).

## Accessibility

- Every `Pressable` gets `accessibilityRole="button"` and an `accessibilityLabel` if it has no text.
- Touch targets at least 44×44 pt. Respect the system font size (don't fix `allowFontScaling={false}`).

## Checklist before finishing

- [ ] Ran it in Expo Go or an emulator and looked at the screen
- [ ] No web-only elements or APIs (`div`, `window`, CSS)
- [ ] Tests pass (`npm test` in mobile/)
- [ ] Text describes settling/restlessness, never emotions
