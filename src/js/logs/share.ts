// Saves one HTML file with the fight inside.
import { createEntry, logWhen, openEve, scanEve, sortEvening } from './evening.ts';
import { pause } from './open.ts';
import { assetTag } from '../map/assets.ts';
import { MAPPACK, packKey } from '../map/map-packs.ts';
import { cam } from '../render/camera2d.ts';
import { draw } from '../render/draw.ts';
import { c3 } from '../render3d/camera3d.ts';
import { set3d } from '../render3d/view-mode.ts';
import { state } from '../state.ts';
import { alertBox, errorText } from '../toast.ts';
import type { EveningEntry } from '../types.ts';
import { fromBase64, toBase64 } from '../util/base64.ts';
import { download } from '../util/download.ts';

interface SavedLog {
  name: string;
  b64: string;
  st?: EveningEntry['st'];
}

interface SavedView {
  t: number;
  v3: boolean;
  c3: Partial<typeof c3>;
  cam: typeof cam;
  /** Index of the followed player in state.agents, or -1. */
  sel: number;
}

/** A whole evening has `logs`, a single fight `name` and `b64`. */
type Embedded = { state?: Partial<SavedView> } & (
  { logs: SavedLog[]; cur?: number } | (SavedLog & { logs?: undefined })
);

declare global {
  interface Window {
    /** The fights inside a shared replay. */
    __EMBED?: Embedded;
    /** The page as it was served, set in src/index.html. */
    __SRC0: string;
  }
}

/** One HTML file with this replay, the log and only this map's data. It opens the fight by itself. */
export async function shareReplay(all: boolean) {
  const { fight, lastLog, evening } = state;
  if (!fight || !lastLog) {
    alertBox('Open a log first, then Share replay saves it as one file.');
    return;
  }
  if (evening.length < 2) all = false;
  alertBox(all ? `Building one file with all ${evening.length} fights…` : 'Building the replay file…');
  await pause(40);
  try {
    if (all) await scanEve();
    const keys = new Set([packKey(fight.mapid)]);
    if (all) for (const e of evening) if (e.st && 'map' in e.st) keys.add(packKey(e.st.map));
    const assets = [];
    for (const k of keys) {
      const pk = k && MAPPACK[k];
      if (pk) for (const path of [pk.ground, pk.img, pk.props]) assets.push(await assetTag(path));
    }
    const view: SavedView = {
      t: state.time,
      v3: state.view3d,
      c3: { tx: c3.tx, ty: c3.ty, tz: c3.tz, yaw: c3.yaw, pitch: c3.pitch, dist: c3.dist },
      cam: { x: cam.x, y: cam.y, z: cam.z },
      sel: state.selected ? state.agents.indexOf(state.selected) : -1,
    };
    const embedded: Embedded = all
      ? {
          logs: evening.map(e => ({ name: e.name, b64: toBase64(e.ab), st: e.st })),
          cur: Math.max(0, state.openFight ? evening.indexOf(state.openFight) : -1),
          state: view,
        }
      : { name: lastLog.name, b64: toBase64(lastLog.ab), state: view };
    // the page as it was served, up to the data and the app (see src/index.html)
    const head = window.__SRC0.replace(/<\/body>\s*<\/html>\s*$/, '');
    const html = [
      '<!DOCTYPE html>',
      head,
      ...assets,
      '<script id="embed">window.__EMBED=' + JSON.stringify(embedded).replaceAll('<', '\\u003c') + '</script>',
      '<script id="app">' + document.getElementById('app')!.textContent + '</script>',
      '</body></html>',
    ].join('\n');
    const blob = new Blob([html], { type: 'text/html' });
    const day = evening.length ? evening[0].when : new Date();
    const pad = (x: number) => String(x).padStart(2, '0');
    const name = all
      ? `wvw-evening-${day.getFullYear()}${pad(day.getMonth() + 1)}${pad(day.getDate())}-${evening.length}-fights.html`
      : lastLog.name.replace(/\.(zevtc|evtc|zip|gz|json)$/i, '') + '-replay.html';
    download(name, blob);
    alertBox(
      `Saved ${name} (${(blob.size / 1e6).toFixed(1)} MB). Open it in Chrome, Edge or Opera${all ? ': every fight is in the Fights list' : ''}.`,
    );
  } catch (e) {
    alertBox('Could not build the replay file: ' + errorText(e));
  }
}

export async function openEmbedded() {
  const saved = window.__EMBED;
  if (!saved) return;
  const logs = saved.logs ?? [saved];
  const entries = logs.map(l => createEntry(l.name, fromBase64(l.b64).buffer, logWhen(l.name), l.st ?? null));
  const want = entries[(saved.logs && saved.cur) || 0] ?? entries[0];
  state.evening = sortEvening(entries);
  await openEve(Math.max(0, state.evening.indexOf(want)));
  const view = saved.state ?? {};
  if (!state.fight) return;
  if (view.cam) Object.assign(cam, view.cam);
  if (typeof view.t === 'number') state.time = view.t;
  if (view.sel !== undefined && view.sel >= 0) state.selected = state.agents[view.sel] ?? null;
  if (view.v3) {
    set3d(true);
    await pause(300);
    if (view.c3) Object.assign(c3, view.c3);
  }
  draw();
  alertBox(
    state.evening.length > 1
      ? `Shared evening: ${state.evening.length} fights · use Fights or ◀ ▶ to switch, space to play.`
      : 'Shared replay of ' + state.evening[0].name + ' · press space to play. You can still open your own logs here.',
  );
  scanEve();
}
