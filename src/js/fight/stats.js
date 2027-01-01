// Fight totals used by compare, the evening list and the folder browser.
import { analyze } from './analysis.js';
import { prepCore } from './fight.js';
import { isUs } from './sides.js';
import { state } from '../state.js';
import { avg } from '../util/format.js';

export function withLog(Dx, fn) {
  const save = {
    D: state.fight,
    A: state.agents,
    P: state.players,
    teams: state.teams,
    AN: state.analysis,
    cmdManual: state.manualCommander,
    hmin: state.minHeight,
    hmax: state.maxHeight,
  };
  try {
    state.fight = Dx;
    state.agents = Dx.agents;
    state.manualCommander = null;
    prepCore();
    analyze();
    return fn();
  } finally {
    ({
      D: state.fight,
      A: state.agents,
      P: state.players,
      teams: state.teams,
      AN: state.analysis,
      cmdManual: state.manualCommander,
      hmin: state.minHeight,
      hmax: state.maxHeight,
    } = save);
  }
}

export function fightStats() {
  const sq = state.players.filter(a => a.sq);
  const us = state.players.filter(isUs);
  const en = state.players.filter(a => !isUs(a));
  const sum = (L, f) => L.reduce((v, x) => v + f(x), 0);
  const dealt = state.analysis.dps.reduce((a, b) => a + b, 0);
  const taken = state.analysis.edps.reduce((a, b) => a + b, 0);
  const kills = sum(en, a => a.deaths);
  const deaths = sum(sq, a => a.deaths);
  return {
    file: state.fight.file,
    map: state.fight.mapid,
    dur: state.fight.dur,
    squad: sq.length,
    enemies: en.length,
    kills,
    deaths,
    kdr: deaths ? kills / deaths : kills,
    edowns: sum(en, a => a.downs),
    sdowns: sum(sq, a => a.downs),
    dealt,
    taken,
    dps: dealt / (state.fight.dur / 1000),
    strips: sum(us, a => a.strips),
    cleanses: sum(us, a => a.cleanses),
    stab: avg(sq.map(a => a.up[1122])),
    aegis: avg(sq.map(a => a.up[743])),
    resist: avg(sq.map(a => a.up[26980])),
    nostab: state.analysis.downs.filter(d => !d.stab).length,
    coh: avg(state.analysis.coh),
    tag: avg(state.analysis.tagd),
    spikes: state.analysis.spikes.length,
  };
}
