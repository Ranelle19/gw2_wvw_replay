// Prepares a parsed log for replay and looks up where players are at a given time.
import { BN } from '../core/game-data.js';
import { analyze, boonAt } from './analysis.js';
import { skillStats } from './skill-settings.js';
import { buildCaptures } from '../map/objectives.js';
import { buildAreas } from '../render/areas.js';
import { addReturns } from '../render/projectile-path.js';
import { sumKind } from '../render/summons.js';
import { buildTerrain } from '../render3d/terrain.js';
import { state } from '../state.js';

export let heat = null;

export let alive = null;

export function sample(a, t) {
  const tr = a.tr;
  if (!tr.length || t < tr[0][0]) return null;
  // summons and other non-player agents are gone ~1 s after the last event that mentions them (unless that is the end of the log); built siege and unknown gadgets stay, as they can sit silent
  if (
    !a.p &&
    a.ls != null &&
    state.fight &&
    a.ls < state.fight.dur - 1500 &&
    t > a.ls + 1000 &&
    (a.gad ? (k => k && k !== 'siege')(sumKind(a)) : true)
  ) {
    return null;
  }
  for (const h of a.hid) if (t >= h[0] && t < h[1]) return null;
  let lo = 0;
  let hi = tr.length - 1;
  if (t >= tr[hi][0]) return tr[hi];
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (tr[m][0] <= t) lo = m;
    else hi = m;
  }
  const p = tr[lo];
  const q = tr[hi];
  const g = q[0] - p[0];
  if (g > 3000) return p;
  const f = (t - p[0]) / g;
  return [t, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f, p[3] + (q[3] - p[3]) * f];
}

export function lifeState(a, t) {
  let s = 'ok';
  for (const e of a.ev) {
    if (e[0] > t) break;
    s = e[1] === 'up' ? 'ok' : e[1];
  }
  return s;
}

export const lowerBound = (arr, t) => {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (arr[m].t < t) lo = m + 1;
    else hi = m;
  }
  return lo;
};

export function prep() {
  prepCore();
  buildCaptures();
  alive = {};
  for (const k of Object.keys(state.teams)) alive[k] = [];
  for (let t = 0; t <= state.fight.dur; t += 1000) {
    for (const k in alive) {
      alive[k].push(state.players.filter(a => String(a.t) === k && sample(a, t) && lifeState(a, t) !== 'dead').length);
    }
  }
  buildHeat();
  buildTerrain();
  analyze();
  addReturns();
  skillStats();
  buildAreas();
}

export function prepCore() {
  state.teams = {};
  state.teams[state.fight.squadTeam] = 'us';
  state.players = state.agents.filter(a => a.p);
  const cnt = t => state.players.filter(a => a.t === t).length;
  [...new Set(state.players.filter(a => a.t !== state.fight.squadTeam).map(a => a.t))]
    .sort((x, y) => cnt(y) - cnt(x))
    .forEach((t, i) => (state.teams[t] = i ? 'eb' : 'ea'));
  for (const a of state.agents) {
    a.hid = [];
    for (const [t, k] of a.sp_) {
      if (k === 0) {
        const nx = a.sp_.find(s => s[0] > t && s[1] === 1);
        const np = a.tr.find(s => s[0] > t);
        a.hid.push([t, Math.min(nx ? nx[0] : 1e15, np ? np[0] : 1e15)]);
      }
    }
    a.downs = a.ev.filter(e => e[1] === 'down').length;
    a.deaths = a.ev.filter(e => e[1] === 'dead').length;
  }
  const hs = state.players.flatMap(a => a.tr.map(s => s[3])).sort((x, y) => x - y);
  state.minHeight = hs[Math.floor(hs.length * 0.02)] || 0;
  state.maxHeight = hs[Math.floor(hs.length * 0.98)] || 1;
}

export function buildHeat() {
  const pts = [];
  for (const a of state.players) {
    if (state.teams[a.t] === 'us') {
      for (let t = 0; t <= state.fight.dur; t += 1000) {
        const s = sample(a, t);
        if (s && lifeState(a, t) !== 'dead') pts.push(s);
      }
    }
  }
  if (!pts.length) {
    heat = null;
    return;
  }
  const Cc = 80;
  const xs = pts.map(p => p[1]);
  const ys = pts.map(p => p[2]);
  const x0 = Math.min(...xs) - 400;
  const y0 = Math.min(...ys) - 400;
  const w = Math.ceil((Math.max(...xs) + 400 - x0) / Cc);
  const h = Math.ceil((Math.max(...ys) + 400 - y0) / Cc);
  const g = new Float32Array(w * h);
  for (const p of pts) {
    const gx = Math.floor((p[1] - x0) / Cc);
    const gy = Math.floor((p[2] - y0) / Cc);
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const X = gx + dx;
        const Y = gy + dy;
        if (X >= 0 && Y >= 0 && X < w && Y < h) g[Y * w + X] += Math.exp(-(dx * dx + dy * dy) / 4);
      }
    }
  }
  let mx = 0;
  for (const v of g) mx = Math.max(mx, v);
  const oc = document.createElement('canvas');
  oc.width = w;
  oc.height = h;
  const o = oc.getContext('2d');
  const im = o.createImageData(w, h);
  for (let i = 0; i < g.length; i++) {
    const v = Math.sqrt(g[i] / mx);
    if (v < 0.04) continue;
    im.data[i * 4] = 255 * Math.min(1, v * 1.6);
    im.data[i * 4 + 1] = 200 * v * v;
    im.data[i * 4 + 2] = 60;
    im.data[i * 4 + 3] = Math.min(210, 40 + 220 * v);
  }
  o.putImageData(im, 0, 0);
  heat = { c: oc, x0, y0, C: Cc };
}

export function boonNow(a) {
  const L = Object.keys(BN)
    .map(id => [id, boonAt(a, id, state.time)])
    .filter(x => x[1] > 0);
  return `<p class="note">Boons now: ${L.length ? L.map(([id, c]) => `<span style="color:${BN[id][1]}">${BN[id][0]}${c > 1 ? ' ×' + c : ''}</span>`).join(' · ') : 'none'}</p>`;
}
