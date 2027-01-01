// Fight totals used by compare, the evening list and the folder browser.
import { analyze } from './analysis.ts';
import { prepCore } from './fight.ts';
import { isUs } from './sides.ts';
import { state } from '../state.ts';
import { avg } from '../util/format.ts';
import type { Agent, Fight } from '../types.ts';

export function withLog<T>(Dx: Fight, fn: () => T) {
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
  const fight = state.fight!;
  const analysis = state.analysis!;
  const sq = state.players.filter(a => a.sq);
  const us = state.players.filter(isUs);
  const en = state.players.filter(a => !isUs(a));
  const sum = (L: Agent[], f: (a: Agent) => number) => L.reduce((v, x) => v + f(x), 0);
  const dealt = analysis.dps.reduce((a, b) => a + b, 0);
  const taken = analysis.edps.reduce((a, b) => a + b, 0);
  const kills = sum(en, a => a.deaths);
  const deaths = sum(sq, a => a.deaths);
  return {
    file: fight.file,
    map: fight.mapid,
    dur: fight.dur,
    squad: sq.length,
    enemies: en.length,
    kills,
    deaths,
    kdr: deaths ? kills / deaths : kills,
    edowns: sum(en, a => a.downs),
    sdowns: sum(sq, a => a.downs),
    dealt,
    taken,
    dps: dealt / (fight.dur / 1000),
    strips: sum(us, a => a.strips),
    cleanses: sum(us, a => a.cleanses),
    stab: avg(sq.map(a => a.up[1122])),
    aegis: avg(sq.map(a => a.up[743])),
    resist: avg(sq.map(a => a.up[26980])),
    nostab: analysis.downs.filter(d => !d.stab).length,
    coh: avg(analysis.coh),
    tag: avg(analysis.tagd),
    spikes: analysis.spikes.length,
  };
}
