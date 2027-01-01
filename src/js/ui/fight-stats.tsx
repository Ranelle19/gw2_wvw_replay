// Key numbers of the open fight.
import { type ParentProps, Show, createMemo } from 'solid-js';
import { MISS } from '../core/game-data.ts';
import { isUs } from '../fight/sides.ts';
import { state } from '../state.ts';
import type { Agent, Fight } from '../types.ts';
import { ShrinkButton, Window } from './windows.tsx';

const deaths = (list: Agent[]) => list.reduce((sum, a) => sum + a.deaths, 0);

export function FightStats() {
  return (
    <Show when={state.fight} keyed>
      {fight => (
        <Window name="kpis" id="kpis" class="kpis">
          <Numbers fight={fight} />
          <ShrinkButton name="kpis" />
        </Window>
      )}
    </Show>
  );
}

function Numbers(props: { fight: Fight }) {
  const squad = createMemo(() => state.players.filter(a => a.sq));
  const enemies = createMemo(() => state.players.filter(a => !isUs(a) && state.teams[a.t]));
  const hits = createMemo(() => props.fight.hits.filter(h => !MISS.has(h.r)).length);
  // analyze() sets the commander
  const commander = () => state.analysis && (props.fight.mainCmd || state.manualCommander);
  return (
    <>
      <Kpi label="squad">{squad().length}</Kpi>
      <Kpi label="enemy players seen">{enemies().length}</Kpi>
      <Kpi label="enemy deaths">{deaths(enemies())}</Kpi>
      <Kpi label="squad deaths">{deaths(squad())}</Kpi>
      <Kpi label="skill hits">{hits()}</Kpi>
      <Kpi label="projectiles">{props.fight.missiles.length}</Kpi>
      <Show when={commander()}>
        {player => (
          <div class="kpi">
            <span class="ctag" />
            <b style={{ 'font-size': '15px' }}>{player().n}</b>
            <span>commander</span>
          </div>
        )}
      </Show>
    </>
  );
}

function Kpi(props: ParentProps<{ label: string }>) {
  return (
    <div class="kpi">
      <b>{props.children}</b>
      <span>{props.label}</span>
    </div>
  );
}
