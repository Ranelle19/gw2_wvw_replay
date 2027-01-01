// WvW objectives, territories and who owns them.
import { COLORS } from '../constants.js';
import { state } from '../state.js';

const WVWC = { red: '#e5484d', blue: '#4c8fef', green: '#46c35a' };

export function wvwColour(team) {
  const w = state.fight && state.fight.wvw;
  if (!w) return null;
  return team === w.red ? WVWC.red : team === w.blue ? WVWC.blue : team === w.green ? WVWC.green : null;
}

export function wvwName(team) {
  const w = state.fight && state.fight.wvw;
  if (!w) return '';
  return team === w.red ? 'Red' : team === w.blue ? 'Blue' : team === w.green ? 'Green' : '';
}

export function ownerAt(id, t) {
  let o = null;
  for (const e of state.fight.objStat) {
    if (e.id !== id) continue;
    if (e.t > t && o !== null) break;
    o = e.team;
  }
  return o;
}

export function buildCaptures() {
  const last = new Map();
  const caps = [];
  for (const e of state.fight.objStat) {
    const prev = last.get(e.id);
    if (prev !== undefined && prev !== e.team) {
      caps.push({ t: e.t, id: e.id, from: prev, to: e.team });
    }
    last.set(e.id, e.team);
  }
  state.fight.caps = caps;
}

export const objName = id => {
  const o = state.objectives.find(o => o.id === id);
  return o ? o.n : 'Objective ' + id;
};

export function objColour(o) {
  const ow = o.id != null ? ownerAt(o.id, state.time) : null;
  return { ow, col: ow != null ? wvwColour(ow) || COLORS.mute : COLORS.ink };
}
