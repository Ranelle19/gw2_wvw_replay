# GW2 WvW Replay

Watch your Guild Wars 2 WvW fights again from arcdps logs, in 2D or 3D, on the real maps.
Made by Ranelle. Free, non-commercial fan project.

Open the page, drop one or more `.zevtc` / `.evtc` logs on it, and the fight plays back.
Logs are read in your browser and are never uploaded anywhere.

Website: https://ranelle19.github.io/gw2_wvw_replay/

## Features

- 2D and 3D replay of every player, with class icons, health, downs and deaths
- Real ground, map pictures, water, keeps, towers, walls, gates, stairs, rocks and trees for
  Eternal Battlegrounds (incl. Obsidian Sanctum), Alpine, Desert and Seared Borderlands and Edge of the Mists
- Live scoreboard: downs and kills per side
- Squad analysis: boons, spikes, pushes, hits taken, dodges and blocks
- Hide trees, rocks, buildings or single objects (Alt+click), and slice keeps open to look inside
- Several logs from one evening in a fight list (Page Up / Page Down to switch)
- **Share replay**: saves one HTML file with the fight inside, for friends who don't have the site open

## Development

Needs Node 22.18 or newer.

```
npm install
npm run dev       build, serve on http://localhost:8000 and rebuild on every change
npm run build     write the site to dist/
npm run lint      ESLint, TypeScript and Prettier
npm run format    apply Prettier
npm test          open the built pages in headless Chrome
```

`npm test -- fight.zevtc` also plays that log and reopens it as a shared replay.
`node test/roundtrip.ts <log or folder>` checks the replay file format against your logs.

The build writes two versions of the same page to `dist/`. Don't edit them, they are not in git.

- `index.html` loads `maps/` when you open a log. This is the website.
- `gw2-wvw-replay.html` has every map inside and works offline as a single file.

The page is TypeScript. Everything that makes HTML is a [Solid 2](https://docs.solidjs.com) component in `src/js/ui/`.
Drawing, log reading and analysis are plain TypeScript modules without Solid components.

- Components read shared state from `state.ts`. Only the fields listed in `SIGNALS` there update them.
- Components take the playback time from `clock.ts`, which ticks up to 2, 5 or 10 times per second of the fight.
  `state.time` changes every frame and does not update them.
- `npm run dev` uses Solid's development build, which reports mistakes in the browser console.

[PORT-FIXES.md](PORT-FIXES.md) lists the bugs of the JavaScript version that the move to Solid fixed.

A push to `main` publishes `dist/` through `.github/workflows/pages.yml`. The repository's Pages source
(Settings > Pages) has to be "GitHub Actions" for that.

## Files

```
src/index.html      empty page; the build fills in css/ and js/
src/css/            index.css lists the files; their order matters
src/js/main.tsx     entry point, puts the components on the page
src/js/state.ts     state that more than one module assigns
src/js/types.ts     shapes of the parsed log
src/js/core/        reads logs and replay files; also runs in Node
src/js/fight/       works out what happened: positions, boons, spikes, pressure, score
src/js/map/         map info from the GW2 API and the files in maps/
src/js/render/      2D drawing, and overlays the 3D view shares
src/js/render3d/    3D camera, ground, buildings and water
src/js/models/      hand-drawn pets, summons, banners and siege
src/js/playback/    play, pause and video recording
src/js/logs/        opening, sharing and listing logs
src/js/ui/          Solid components, mouse and keyboard; app.tsx puts them together
tools/build.ts          builds dist/
tools/replay-parse.ts   turns a log into a replay file, see src/js/core/FORMAT.md
tools/map-extract       builds the props files and prints the water from Gw2.dat
maps/               map data, loaded only for the map of the log you open
  <map>-ground.bin.gz   ground heights
  <map>.jpg             top-down map picture
  <map>-props.bin.gz    buildings, walls, rocks and trees
```

Map keys: `seared`, `alpine`, `desert`, `eb`, `eotm`.

To rebuild the objects after a game update, with Rust installed:

```
cargo run --release --manifest-path tools/map-extract/Cargo.toml -- "<Guild Wars 2 folder>" maps \
  alpine=1918037 eb=2263889 desert=2112733 seared=3839724 eotm=736241
```

The numbers are the map files' ids in `Gw2.dat`. The lines it prints go into `MAPWATER` in `src/js/map/water-data.ts`.
Categories of known objects come from the files already in `maps/`, so keep those in place.

## Legal

Free, non-commercial fan project. Not affiliated with, endorsed by, or sponsored by ArenaNet, LLC or
NCSoft Corporation. Guild Wars 2 and all related game content, map data and images
© 2010–2026 ArenaNet, LLC. All rights reserved. Use of game content follows the
[ArenaNet Content Terms of Use](https://www.guildwars2.com/en/legal/guild-wars-2-content-terms-of-use/).

Map data was extracted from the game files with help from the open-source
[Tyria 3D](https://github.com/njibhu/t3d) project, gw2DatTools and
[gw2viewer](https://git.bel.st/belst/gw2viewer). Skill and map icons are loaded from the
official [Guild Wars 2 API](https://wiki.guildwars2.com/wiki/API:Main).
