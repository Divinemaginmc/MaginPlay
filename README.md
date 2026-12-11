# MaginPlay

**MaginPlay** is an open-source, game-first Android shelf and minimal Home screen built for phones with **4 GB of RAM**. Most launchers drown your screen in widgets, notification dots, and gesture clutter. Most game hubs waste memory on video trailers and fake "RAM booster" toggles that do nothing. MaginPlay aims for a sharper lane: bold cover art, fast launches, and zero noise.

Instead of inventing package lookup and shelf plumbing from scratch, MaginPlay stands on **OpenArcade**. Games sit front and center while everyday apps tuck cleanly into a `Utilities` drawer—so games stay off your normal home screen without fighting One UI Home or chasing fragile app-cloner hacks.

## What Makes It Different

- **High visual impact, low memory cost:** One focused hero backdrop, a static poster grid, and a `Palette` accent tint pulled only from the active cover.
- **Portrait and landscape from one file:** Switch between `3` portrait columns and `5` landscape columns through `app/src/main/assets/maginplay/theme.json` instead of maintaining two layouts.
- **Honest customization:** Pair custom local posters and backdrops with a short launch curtain, `offline` / `controller` / `unfinished` tags, and a 1-line "next step" note.
- **Real APK handling:** Catalog `.apk` files, inspect metadata, and hand installs to Android's normal installer—no broken virtual containers.
- **Cloud-compiled APKs:** Builds run in GitHub Actions so everything ships from a phone without a desktop rig.

## How It Fits the Magin Set

MaginPlay stays focused on starting games fast. Validate `theme.json` tweaks in **MaginX**, and send short session notes ("beat chapter 2") to **MaginMemory** through Android's normal Share sheet instead of wiring heavy bridges.

## Project Status

MaginPlay is in early setup: locking down a green debug APK baseline first, then adding `HOME` + `Utilities` together, reading `theme.json`, and layering local covers and the launch curtain one commit at a time.

## License & Attribution

MaginPlay builds on **OpenArcade** and keeps its **MIT** `LICENSE` and copyright notices intact.
