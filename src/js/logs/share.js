// Saves one HTML file with the fight inside.
import { logWhen, openEve, scanEve } from './evening.js';
import { assetTag } from '../map/assets.js';
import { MAPPACK, packKey } from '../map/map-packs.js';
import { cam } from '../render/camera2d.js';
import { draw } from '../render/draw.js';
import { c3 } from '../render3d/camera3d.js';
import { state } from '../state.js';
import { alertBox } from '../ui/alert.js';
import { fromBase64, toBase64 } from '../util/base64.js';
import { $ } from '../util/dom.js';

// one HTML file with this replay, the log and only this map's data; it opens the fight by itself
async function shareReplay(all) {
  if (!state.fight || !state.lastLog) {
    alertBox('Open a log first, then Share replay saves it as one file.');
    return;
  }
  if (all && state.evening.length < 2) all = false;
  alertBox(all ? `Building one file with all ${state.evening.length} fights…` : 'Building the replay file…');
  await new Promise(r => setTimeout(r, 40));
  try {
    if (all) {
      await scanEve();
    }
    const keys = new Set([packKey(state.fight.mapid)]);
    if (all) for (const e of state.evening) if (e.st && e.st.map) keys.add(packKey(e.st.map));
    const assets = [];
    for (const k of keys) {
      const pk = MAPPACK[k];
      if (pk) for (const path of [pk.ground, pk.img, pk.props]) assets.push(await assetTag(path));
    }
    const st = {
      t: state.time,
      v3: state.view3d,
      c3: { tx: c3.tx, ty: c3.ty, tz: c3.tz, yaw: c3.yaw, pitch: c3.pitch, dist: c3.dist },
      cam: { x: cam.x, y: cam.y, z: cam.z },
      sel: state.selected ? state.agents.indexOf(state.selected) : -1,
    };
    const emb = all
      ? {
          logs: state.evening.map(e => ({ name: e.name, b64: toBase64(e.ab), st: e.st })),
          cur: Math.max(0, state.evening.indexOf(state.openFight)),
          state: st,
        }
      : { name: state.lastLog.name, b64: toBase64(state.lastLog.ab), state: st };
    // the page as it was served, up to the data and the app (see src/index.html)
    const head = window.__SRC0.replace(/<\/body>\s*<\/html>\s*$/, '');
    const html = [
      '<!DOCTYPE html>',
      head,
      ...assets,
      '<script id="embed">window.__EMBED=' + JSON.stringify(emb).replaceAll('<', '\\u003c') + '</script>',
      '<script id="app">' + $('#app').textContent + '</script>',
      '</body></html>',
    ].join('\n');
    const blob = new Blob([html], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const d0 = state.evening.length ? state.evening[0].when : new Date();
    const pad = x => String(x).padStart(2, '0');
    a.download = all
      ? `wvw-evening-${d0.getFullYear()}${pad(d0.getMonth() + 1)}${pad(d0.getDate())}-${state.evening.length}-fights.html`
      : state.lastLog.name.replace(/\.(zevtc|evtc|zip|gz|json)$/i, '') + '-replay.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    alertBox(
      `Saved ${a.download} (${(blob.size / 1e6).toFixed(1)} MB). Open it in Chrome, Edge or Opera${all ? ': every fight is in the Fights list' : ''}.`,
    );
  } catch (e) {
    alertBox('Could not build the replay file: ' + (e.message || e));
  }
}

export async function openEmbedded() {
  const E = window.__EMBED;
  if (!E) return;
  const logs = E.logs || [{ name: E.name, b64: E.b64, st: null }];
  const ents = logs.map(l => ({ name: l.name, ab: fromBase64(l.b64).buffer, when: logWhen(l.name), st: l.st || null }));
  const want = ents[E.logs ? E.cur || 0 : 0] || ents[0];
  state.evening = ents.slice().sort((a, b) => a.when - b.when);
  await openEve(Math.max(0, state.evening.indexOf(want)));
  const s = E.state || {};
  if (!state.fight) return;
  if (s.cam) Object.assign(cam, s.cam);
  if (typeof s.t === 'number') state.time = s.t;
  if (s.sel >= 0 && state.agents[s.sel]) state.selected = state.agents[s.sel];
  if (s.v3) {
    $('#v3').click();
    await new Promise(r => setTimeout(r, 300));
    if (s.c3) Object.assign(c3, s.c3);
  }
  draw();
  alertBox(
    state.evening.length > 1
      ? `Shared evening: ${state.evening.length} fights · use Fights or ◀ ▶ to switch, space to play.`
      : 'Shared replay of ' + state.evening[0].name + ' · press space to play. You can still open your own logs here.',
  );
  scanEve();
}

export function initShare() {
  $('#evsave').onclick = () => shareReplay(true);
  $('#share').onclick = () => shareReplay(false);
}
