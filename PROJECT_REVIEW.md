# GW2 WvW Replay project review

The supplied fight imports, plays in 2D, loads the real terrain in 3D, and exports to an HTML file that reopens offline. Three bugs surfaced in the review. The highest priorities are preserving the working replay after a failed import and preventing stale map loads from overriding a newer fight.

## Project layout

- [index.html](index.html) is the hosted version. It loads terrain, map images, and props from `maps/`.
- [gw2-wvw-replay.html](gw2-wvw-replay.html) is the single-file version with embedded map assets. The two versions contain the same relevant import and map-loading code, so keep both in sync when fixing it.
- `20261201-205008.zevtc` is the real fight supplied for testing.

## Findings

### P1 — A failed import can export the wrong log

**Reproduced with the supplied fight in Edge.** Open the valid fight, try opening a file named `broken.zevtc` containing invalid log bytes, then use **Share Replay**. The app reports an import error and the prior replay stays on screen. The download is named `broken-replay.html` and uses the failed import as its source.

[`openFile` assigns `LASTLOG`](index.html#L916) before decompression and parsing succeed. [`shareReplay`](index.html#L875) combines state from the active replay with bytes and a filename from `LASTLOG`. Stage the candidate log locally and update the active replay and export source together after validation. Include the no-player-positions check, which currently runs after assigning the parsed replay to `D`.

**Verify the fix:** Open the supplied fight, attempt an invalid import, and export again. The download should still contain the original fight and reopen with its map, players, and selected playback position.

### P1 — A slow map request can overwrite a newer fight’s map

**Reproduced with controlled API responses in a JavaScript harness.** Start loading map A, start loading map B, resolve B first, then resolve A. The final map is A. This may show the wrong map and objectives when someone switches between fights on different maps. The supplied log covers one map, so this reproduction used fixtures.

[`loadMap`](index.html#L505) runs asynchronously and writes shared map state when its requests finish. [`openFile`](index.html#L912) starts the map loaders after activating the new replay. Tie asynchronous work to the active fight load and check that identity before committing results. Review [`loadRealBld`](index.html#L1965) and [`loadRealTrn`](index.html#L1986) as well, since these also write shared image, terrain, and prop state across asynchronous steps.

**Verify the fix:** Resolve the first fight’s map requests after the second fight’s and confirm the second fight keeps its map, objectives, terrain, and props.

### P2 — Different files with the same name collapse into one fight

**Reproduced with two file fixtures.** Import two files named `fight.zevtc` with different bytes. The fight list retains just the first file.

[`addToEvening`](index.html#L854) looks up existing entries by filename. Allow distinct files to keep distinct entries. If deduplication is intentional, use content to detect duplicates and use a stable entry identity when opening fights and restoring the active fight from a shared evening.

**Verify the fix:** Import two valid, different logs with the same name, then open both from the fight list. Export and reopen the evening and check that both entries still select the correct logs.

### P3 — The offline map status contradicts itself

**Observed with the supplied fight.** The status said the map image needed an internet connection and then said the map picture came from the game files. The local Seared Borderlands map pack loaded with external requests blocked.

[`loadMap`](index.html#L517) uses generic offline copy, and [`loadRealBld`](index.html#L1965) adds a separate note about the local map pack. Base the status on whether the local image loaded and whether API data is available. The image and API objectives can have different availability.

## What passed

| Check | Result |
| --- | --- |
| HTML script syntax | Both app scripts passed Node.js syntax checks during the initial review. |
| Compressed map assets | All 10 gzip files decompressed successfully. |
| Real log import | Seared Borderlands, map ID 1651, 56 players, 97.273 seconds, and 14,065 parsed hit records. |
| Hosted build in Edge | The 2D playback clock advanced. Switching to 3D activated WebGL and loaded the real terrain mesh and 7,302 prop instances. |
| Share Replay | Exported an approximately 7.9 MB HTML file. Reopened it from disk with external requests blocked. It restored the fight, 3D view, local map assets, and the saved position at 25 seconds. |
| Single-file build in Edge | Opened from disk and imported the same log with external requests blocked. The embedded Seared Borderlands terrain and props loaded. |

No uncaught page errors were recorded during the completed browser checks.

## Verification limits

- External requests were blocked during the browser checks. Live GW2 API icons, objectives, and sector data were outside the test.
- The real-log test covered one fight and one map. Cross-map switching and multi-fight sharing still need coverage with real logs.
- Rendering checks verified playback state, WebGL, and loaded assets. Visual map alignment and the accuracy of combat analysis were outside the test.

## Suggested task for Claude

Fix the findings in both HTML versions, starting with the two P1 issues. Use `20261201-205008.zevtc` to verify 2D playback, real 3D terrain, and offline sharing after the changes. Use controlled response ordering for the map race and two distinct logs with the same filename for the fight-list case.
