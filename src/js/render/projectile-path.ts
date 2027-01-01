// Projectile positions over time, including returning projectiles.
import { projEnd } from '../core/evtc.ts';
import { sample } from '../fight/fight.ts';
import { state } from '../state.ts';
import type { Missile } from '../types.ts';

// missile position helper (3D): returns [x,y,h,ux,uy,uh,dist]
export function mPos(m: Missile, t: number): [number, number, number, number, number, number, number] | null {
  const K = m.kf;
  if (!K.length || t < K[0][0] || t > K[K.length - 1][0]) return null;
  let i = 0;
  while (i < K.length - 2 && K[i + 1][0] <= t) i++;
  const a = K[i];
  const b = K[i + 1] || a;
  const span = b[0] - a[0];
  const f = span > 0 ? Math.min(1, Math.max(0, (t - a[0]) / span)) : 1;
  const x = a[1] + (b[1] - a[1]) * f;
  const y = a[2] + (b[2] - a[2]) * f;
  const h = a[3] + (b[3] - a[3]) * f;
  const dx = b[1] - a[1];
  const dy = b[2] - a[2];
  const dh = b[3] - a[3];
  const L = Math.hypot(dx, dy, dh);
  if (L < 1) return [x, y, h, 0, 0, 0, 0];
  return [x, y, h, dx / L, dy / L, dh / L, Math.hypot(x - a[1], y - a[2]) + (i > 0 ? 260 : 0)];
}

// projectiles that fly back to the caster (boomerang-style). The log often only has the way out, so the way back is added.
const RETURN_NAMES = /^(Grasping Darkness|Tides of Time|Path of Scars|Bladetrail)$/i;

const isReturning = (sk: number) => {
  const s = state.skills[sk];
  if (s && s.desc) {
    return (
      /\breturns?\b[^.]*\b(to you|back)\b|\bcomes? back\b|\bboomerang/i.test(s.desc) || RETURN_NAMES.test(s.name || '')
    );
  }
  return RETURN_NAMES.test(state.fight!.skills[sk] || '');
};

export function addReturns() {
  if (!state.fight) return;
  for (const m of state.fight.missiles) {
    if (m.retDone || !isReturning(m.sk)) continue;
    m.retDone = true;
    const last = m.kf[m.kf.length - 1];
    const o = m.kf[0];
    const out = Math.hypot(last[1] - o[1], last[2] - o[2]);
    const g = m.segs[m.segs.length - 1];
    const spd = g.spd > 0 ? g.spd : 1000;
    const c0 = sample(m.own, last[0]) || sample(m.own, m.t0);
    if (!c0) continue;
    const back = Math.hypot(last[1] - c0[1], last[2] - c0[2]);
    if (back < 150 || out < 150) continue;
    const tb = last[0] + (back / spd) * 1000;
    const c1 = sample(m.own, tb) || c0;
    m.kf.push([tb, c1[1], c1[2], c1[3] + 60, 'r']);
    m.t1 = tb;
    m.end = [c1[1], c1[2], c1[3] + 60];
    m.hit = 0;
    m.returned = true;
  }
}

export function refineMissiles() {
  if (!state.fight) return;
  for (const m of state.fight.missiles) {
    if (m.noRem) {
      const r = state.skills[m.sk]?.range;
      if (r) projEnd(m, r);
    }
  }
}
