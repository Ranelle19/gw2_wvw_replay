// WvW objectives, territories and who owns them.
import { COLORS } from '../constants.ts';
import { state } from '../state.ts';
import type { Objective } from '../types.ts';

const WVWC = { red: '#e5484d', blue: '#4c8fef', green: '#46c35a' };

export function wvwColour(team: number) {
  const w = state.fight && state.fight.wvw;
  if (!w) return null;
  return team === w.red ? WVWC.red : team === w.blue ? WVWC.blue : team === w.green ? WVWC.green : null;
}

export function wvwName(team: number) {
  const w = state.fight && state.fight.wvw;
  if (!w) return '';
  return team === w.red ? 'Red' : team === w.blue ? 'Blue' : team === w.green ? 'Green' : '';
}

export function ownerAt(id: number | null, t: number) {
  let o = null;
  for (const e of state.fight!.objStat) {
    if (e.id !== id) continue;
    if (e.t > t && o !== null) break;
    o = e.team;
  }
  return o;
}

export function buildCaptures() {
  const fight = state.fight!;
  const last = new Map();
  const caps = [];
  for (const e of fight.objStat) {
    const prev = last.get(e.id);
    if (prev !== undefined && prev !== e.team) {
      caps.push({ t: e.t, id: e.id, from: prev, to: e.team });
    }
    last.set(e.id, e.team);
  }
  fight.caps = caps;
}

export const objName = (id: number | null) => {
  const o = state.objectives.find(o => o.id === id);
  return o ? o.n : 'Objective ' + id;
};

export function objColour(o: Objective) {
  const ow = o.id != null ? ownerAt(o.id, state.time) : null;
  return { ow, col: ow != null ? wvwColour(ow) || COLORS.mute : COLORS.ink };
}
