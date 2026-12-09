# Isekai Dragons

Expo React Native idle dragon RPG prototype.

## Run Locally

Install dependencies, then start Expo:

```bash
npm install
npm start
```

Useful scripts:

```bash
npm run typecheck
npm run ios
npm run android
npm run web
```

## Test In Expo Go

Start the tunnel server:

```bash
npm run iphone
```

Open Expo Go on a device and scan the QR code from the terminal or browser dev tools. Use the in-app Settings panel for save export/import, reduced motion, haptics, and number formatting checks.

## Releasing to TestFlight

Everything in the repo is ready: app icon and splash (`assets/app/`), version in `app.json`, and build profiles in `eas.json`. Build numbers are managed by EAS and go up by one on every production build.

One-time setup (needs an Apple Developer Program membership, $99/year):

```bash
npx eas-cli login        # your Expo account (same one as expo login)
npx eas-cli init         # links this project to EAS; adds a projectId to app.json, commit it
```

Each release:

1. Bump `expo.version` in `app.json` (and `package.json`), add a section to `RELEASE_NOTES.md`, and run the checks:

   ```bash
   npm run typecheck
   npx expo-doctor
   ```

2. Build in the cloud. The first time, it asks for your Apple ID and offers to create the signing certificate and provisioning profile: say yes.

   ```bash
   npx eas-cli build --platform ios --profile production
   ```

3. Upload the build to App Store Connect. The first time, it offers to create the app record for `com.logan.isekaidragons`.

   ```bash
   npx eas-cli submit --platform ios --latest
   ```

4. In App Store Connect, open the app, then TestFlight. After Apple finishes processing (usually 5-30 minutes), add testers:
   - Internal testers (people on your App Store Connect team, up to 100) can install right away.
   - External testers (anyone with an email or a public link) need a short Beta App Review for the first build.

Testers install the TestFlight app, accept the invite, and get updates automatically.

## Balance Values

Game tuning lives in `src/balance.ts` under the `BALANCE` object. It controls evolution costs, upgrade pricing/scaling, quest reward scaling, enemy HP scaling, drop rates, and reincarnation constants.

Current balance version: `0.1.0`.

The first 15-minute target balance is stable and should stay frozen until real device playtesting. Expected result: Drake, Ember Woods, about 8-12 defeats, 1 treasure, 0-1 equipment, and Rebirth locked.

## Art Status

The Fire, Water, and Earth hatchlings in `assets/dragons/` are production-approved for the current visual direction. Use them as the continuity reference before generating Drakes so each evolution feels like the same companion growing up.
