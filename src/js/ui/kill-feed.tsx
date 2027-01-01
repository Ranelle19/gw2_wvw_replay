// Kill feed: the last few downs and kills.
import { For, Show, createMemo } from 'solid-js';
import { feedTime } from '../clock.ts';
import { teamCol, teamName } from '../fight/sides.ts';
import { skName } from '../fight/skills.ts';
import { wvwName } from '../map/objectives.ts';
import { jump } from '../playback/player.ts';
import { dn } from '../render/tokens.ts';
import { opt, state } from '../state.ts';
import type { Agent, ScoreEntry } from '../types.ts';
import { ClassIcon } from './components/player-name.tsx';
import { SkillIcon } from './components/skill-icon.tsx';
import { ShrinkButton, Window } from './windows.tsx';

const MAX = 6;
const SHOWN_MS = 15000;

export function KillFeed() {
  const entries = createMemo(() => {
    const time = feedTime();
    return state.score.filter(e => e.t <= time && e.t >= time - SHOWN_MS).slice(-MAX);
  });
  return (
    <Show when={state.fight && opt.killfeed && entries().length}>
      <Window name="kfeed" id="kfeed" shield>
        <ShrinkButton name="kfeed" />
        <For each={entries()}>{entry => <Entry entry={entry} />}</For>
      </Window>
    </Show>
  );
}

function Entry(props: { entry: ScoreEntry }) {
  const age = () => (feedTime() - props.entry.t) / SHOWN_MS;
  const killed = () => props.entry.k === 'k';
  return (
    <div class="kf" style={{ opacity: (1 - age() * 0.7).toFixed(2) }} onClick={() => jump(props.entry.t - 3000)}>
      <Who player={props.entry.who} team={props.entry.by} />{' '}
      <b class={killed() ? 'kk' : 'kd'}>{killed() ? '✖ killed' : '▼ downed'}</b>{' '}
      <Who player={props.entry.a} team={props.entry.vic} />
      <Show when={props.entry.sk}>
        {skill => (
          <>
            {' '}
            <small>
              <SkillIcon id={skill()} />
              {skName(skill())}
            </small>
          </>
        )}
      </Show>
    </div>
  );
}

function Who(props: { player?: Agent | null; team: number | null }) {
  const color = () => {
    const team = props.player ? props.player.t : props.team;
    return team === null ? undefined : teamCol(team);
  };
  return (
    <Show
      when={props.player}
      fallback={
        <Show
          when={props.team !== null}
          fallback={
            <span class="note" title="arcdps only records damage your side deals or takes">
              someone not in log
            </span>
          }
        >
          <span style={{ color: color() }}>{wvwName(props.team!) || teamName(props.team!)}</span>
        </Show>
      }
    >
      {player => (
        <span style={{ color: color() }}>
          <ClassIcon player={player()} />
          {dn(player())}
        </span>
      )}
    </Show>
  );
}
