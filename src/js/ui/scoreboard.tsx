// Scoreboard: downs and kills each side caused so far.
import { type ParentProps, For, Show, createMemo } from 'solid-js';
import { feedTime } from '../clock.ts';
import { teamCol, teamName } from '../fight/sides.ts';
import { wvwColour, wvwName } from '../map/objectives.ts';
import { type SummonCounts, sumCounts } from '../render/summons.ts';
import { opt, state } from '../state.ts';
import { ShrinkButton, Window } from './windows.tsx';

interface Score {
  team: number;
  downs: number;
  kills: number;
  lostDowned: number;
  lostDead: number;
  /** It has just changed. */
  pop: boolean;
}

const ORDER = { us: 0, ea: 1, eb: 2 };

/** Scores per team, and the downs and kills that no one in the log caused. */
function scoresAt(teams: number[], time: number) {
  const scores = new Map(
    teams.map(team => [team, { team, downs: 0, kills: 0, lostDowned: 0, lostDead: 0, pop: false } as Score]),
  );
  const unknown = { downs: 0, kills: 0 };
  for (const s of state.score) {
    if (s.t > time) break;
    const victim = scores.get(s.vic);
    if (victim) victim[s.k === 'd' ? 'lostDowned' : 'lostDead']++;
    const by = (s.by !== null && scores.get(s.by)) || unknown;
    by[s.k === 'd' ? 'downs' : 'kills']++;
  }
  return { teams: [...scores.values()], unknown };
}

export function Scoreboard() {
  return (
    <Show when={opt.score && state.fight} keyed>
      <Window name="score" id="score" shield>
        <Scores />
        <ShrinkButton name="score" class="schide" />
      </Window>
    </Show>
  );
}

function Scores() {
  const teams = createMemo(() =>
    Object.keys(state.teams)
      .map(Number)
      .filter(t => state.players.some(a => a.t === t))
      .sort((a, b) => ORDER[state.teams[a]] - ORDER[state.teams[b]]),
  );
  const scores = createMemo<ReturnType<typeof scoresAt>>(before => {
    const now = scoresAt(teams(), feedTime());
    for (const s of now.teams) {
      const old = before?.teams.find(b => b.team === s.team);
      const same = old?.downs === s.downs && old.kills === s.kills;
      s.pop = !!old && (same ? old.pop : s.downs + s.kills > 0);
    }
    return now;
  });
  return (
    <>
      {/* a new element for each new score plays the animation again */}
      <For each={scores().teams} keyed={s => `${s.team} ${s.downs} ${s.kills}`}>
        {s => (
          <Side
            color={wvwColour(s().team) || teamCol(s().team)}
            title={[wvwName(s().team), teamName(s().team)].filter(Boolean).join(' · ')}
            downs={s().downs}
            kills={s().kills}
            pop={s().pop}
          >
            <div class="lost">
              lost {s().lostDowned} downed · {s().lostDead} dead
            </div>
            <Show when={opt.summons}>
              <Summons team={s().team} />
            </Show>
          </Side>
        )}
      </For>
      <Show when={scores().unknown.downs + scores().unknown.kills}>
        <Side
          color="var(--mute)"
          title="Not in this log"
          hint="Downs and deaths where the log has no hit on that player: arcdps only records damage your side deals or takes, so fights between the two other sides (or far away) can't be credited"
          downs={scores().unknown.downs}
          kills={scores().unknown.kills}
        >
          <div class="lost">other sides / out of range</div>
        </Side>
      </Show>
    </>
  );
}

interface SideProps {
  color: string;
  title: string;
  hint?: string;
  downs: number;
  kills: number;
  pop?: boolean;
}

function Side(props: ParentProps<SideProps>) {
  return (
    <div class={['sc', { pop: props.pop }]} style={{ '--c': props.color }} title={props.hint}>
      <h4>{props.title}</h4>
      <div class="nums">
        <span>
          {props.downs}
          <small>downs</small>
        </span>
        <span>
          {props.kills}
          <small>kills</small>
        </span>
      </div>
      {props.children}
    </div>
  );
}

const SUMMONS: [kind: keyof SummonCounts, icon: string, name: string][] = [
  ['pets', '🐾', 'pets'],
  ['illus', '✦', 'illusions'],
  ['spirit', '🌿', 'spirits and spirit weapons'],
  ['other', '⚙', 'other summons (elementals, turrets, gyros, minions…)'],
  ['siege', '⚒', 'siege'],
];

function Summons(props: { team: number }) {
  const counts = createMemo(() => {
    void feedTime();
    const c = sumCounts()[props.team];
    return c ? SUMMONS.map(([kind, icon, name]) => ({ icon, name, count: c[kind] })).filter(s => s.count) : [];
  });
  return (
    <Show when={counts().length}>
      <div
        class="sums"
        title={`Alive right now: ${counts()
          .map(s => `${s.count} ${s.name}`)
          .join(', ')}`}
      >
        <For each={counts()} keyed={s => s.icon}>
          {s => (
            <span>
              {s().icon} {s().count}
            </span>
          )}
        </For>
      </div>
    </Show>
  );
}
