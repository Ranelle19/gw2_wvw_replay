# GW2 WvW Replay

Watch your Guild Wars 2 WvW fights again from arcdps logs, in 2D or 3D, on the real maps.
Made by Ranelle. Free, non-commercial fan project.

Open the page, drop one or more `.zevtc` / `.evtc` logs on it, and the fight plays back.
Logs are read in your browser and are never uploaded anywhere.

## Features

- 2D and 3D replay of every player, with class icons, health, downs and deaths
- Real ground, map pictures, keeps, towers, walls, gates, rocks and trees for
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
```

Map keys: `seared`, `alpine`, `desert`, `eb`, `eotm`.

## Publish on GitHub Pages

1. Create a new public repository on GitHub, for example `gw2-wvw-replay`.
2. Upload everything in this folder (`index.html`, `README.md`, `.nojekyll` and the `maps` folder)
   with **Add file → Upload files**, then **Commit changes**.
3. In the repository go to **Settings → Pages**.
   Under **Build and deployment** choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
4. After a minute or two the site is live at `https://<your-github-name>.github.io/gw2-wvw-replay/`.

To update the site later, upload the new `index.html` (and changed map files) the same way.

## Opening it without a website

`index.html` loads the map files from the `maps` folder. Browsers block that when the page is opened
straight from your disk (`file://`), so locally use the single-file version (`gw2-wvw-replay.html`)
or run a small web server in this folder, e.g. `python -m http.server`, and open `http://localhost:8000`.

## Legal

Free, non-commercial fan project. Not affiliated with, endorsed by, or sponsored by ArenaNet, LLC or
NCSoft Corporation. Guild Wars 2 and all related game content, map data and images
© 2010–2026 ArenaNet, LLC. All rights reserved. Use of game content follows the
[ArenaNet Content Terms of Use](https://www.guildwars2.com/en/legal/guild-wars-2-content-terms-of-use/).

Map data was extracted from the game files with help from the open-source
[Tyria 3D](https://github.com/njibhu/t3d) project and gw2DatTools. Skill and map icons are loaded from the
official [Guild Wars 2 API](https://wiki.guildwars2.com/wiki/API:Main).
