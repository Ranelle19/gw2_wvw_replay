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

## Files

```
index.html          the whole app
maps/               map data, loaded only for the map of the log you open
  <map>-ground.bin.gz   ground heights
  <map>.jpg             top-down map picture
  <map>-props.bin.gz    buildings, walls, rocks and trees
tools/map-extract   builds the props files and prints the water from Gw2.dat
```

Map keys: `seared`, `alpine`, `desert`, `eb`, `eotm`.

To rebuild the objects after a game update, with Rust installed:

```
cargo run --release --manifest-path tools/map-extract/Cargo.toml -- "<Guild Wars 2 folder>" maps \
  alpine=1918037 eb=2263889 desert=2112733 seared=3839724 eotm=736241
```

The numbers are the map files' ids in `Gw2.dat`. The lines it prints go into `MAPWATER` in `index.html`.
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
