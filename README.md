# Magin-play

Magin-play is a game-first Android Home app and library, built on the open-source OpenArcade project. Its responsive dashboard works in portrait and landscape and puts a quick-play shelf, installed games and gaming tools within reach.

## What is included

- A visual Home shelf, searchable library, favorites, custom tags, notes, cover/backdrop imports, and HTTPS game shortcuts. Images and preferences stay on the device.
- An Android app drawer, installed-game discovery and a link to the original OpenArcade library manager. Android controls the default Home app; choose Magin-play in **Settings → Default home app** if desired.
- Eight small offline arcade games with local scores, play sessions and trophies. They are original mini-games, not the commercial games their artwork may evoke.
- A session timer, game shuffle, input tester, ambient sounds, reaction test, journal, local scoreboard and device monitor. Timer reminders appear inside Magin-play when it is open or resumed; they are not background system notifications.
- Touch, keyboard and gamepad navigation. On Home, use left/right to select, Enter to play, X for details, slash to search and Q/E to switch sections. Controls can also be viewed from Gadgets.

Installed-app and usage statistics depend on Android package visibility and optional Usage Access. Web shortcuts open in an external browser; the launcher does not expose its native bridge to those pages. Imported art is stored in the local WebView/browser database; clearing app data removes it. Android package icons are provided locally. The browser preview shows the dashboard and arcade but cannot access Android apps or device settings.

## Development

For the browser preview, run `npm start` and open the printed URL. Run the pure library tests with `npm test` (Node.js required). The dashboard is in `app/src/main/assets/maginplay/`; its `theme.json` controls basic theme and grid settings.

The Android app uses the Gradle wrapper and the Android SDK. Use a JDK and SDK compatible with the versions declared in the Gradle configuration, then run `./gradlew assembleDebug` or open the project in Android Studio. The launchable Home activity hosts only bundled dashboard assets at a local HTTPS origin and routes platform operations through a restricted bridge. The original Compose manager remains available from dashboard settings. Android build and on-device behavior should be verified on a device before distributing an APK.

## License and attribution

Magin-play builds on **OpenArcade** and retains its MIT `LICENSE` and copyright notices. Third-party font and icon licenses are included with the dashboard assets.
