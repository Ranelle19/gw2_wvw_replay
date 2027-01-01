// In-game style squad frames.
import { For, Show, createEffect, createMemo, untrack } from 'solid-js';
import { frameTime } from '../clock.ts';
import { boonAt, cmdAt } from '../fight/analysis.ts';
import { lifeState, sample } from '../fight/fight.ts';
import { draw } from '../render/draw.ts';
import { panelW } from '../render/layout.ts';
import { barAt, dn, hpAt } from '../render/tokens.ts';
import { opt, state } from '../state.ts';
import type { Agent } from '../types.ts';
import { ClassIcon } from './components/player-name.tsx';
import { ShrinkButton, Window, windows } from './windows.tsx';

const STABILITY = 1122;
const AEGIS = 743;

export function SquadFrames() {
  const squad = createMemo(() => state.players.filter(a => a.sq));
  return (
    <Show when={state.fight && opt.hud && squad().length}>
      <Window name="hud" id="sqhud" shield>
        <Frames squad={squad()} />
      </Window>
    </Show>
  );
}

/** Next to the side panel, until someone moves it. */
function besidePanel() {
  const { el, pos } = windows.hud;
  if (el && !pos) el.style.left = panelW() + 12 + 'px';
}

function Frames(props: { squad: Agent[] }) {
  const groups = createMemo(() => {
    const byGroup = Map.groupBy(props.squad, a => a.g || '0');
    return [...byGroup]
      .sort((a, b) => +a[0] - +b[0])
      .map(([name, players]) => ({ name, players: players.sort((a, b) => dn(a).localeCompare(dn(b))) }));
  });
  const commander = createMemo(() => cmdAt(frameTime()));
  createEffect(
    () => [frameTime(), state.panel, windows.panel.min],
    () => untrack(besidePanel),
  );
  return (
    <>
      <div class="hh">
        <b>Squad</b>
        <span class="note">{props.squad.length}</span>
        <span style={{ flex: '1' }} />
        <ShrinkButton
          name="hud"
          class="hx"
          title="Hide squad frames (the bubble or Layers → Squad frames brings them back)"
        />
      </div>
      <div class="hg">
        <For each={groups()}>
          {group => (
            <div class="grp">
              <div class="gl">{+group.name ? `Group ${group.name}` : 'No group'}</div>
              <For each={group.players}>{player => <Frame player={player} commander={player === commander()} />}</For>
            </div>
          )}
        </For>
      </div>
    </>
  );
}

const percent = (v: number) => Math.round(Math.max(0, Math.min(100, v)));

function Frame(props: { player: Agent; commander: boolean }) {
  const life = createMemo(() => lifeState(props.player, frameTime()));
  const away = createMemo(() => !sample(props.player, frameTime()));
  const health = createMemo(() => (life() === 'dead' ? 0 : percent(hpAt(props.player, frameTime()))));
  const barrier = createMemo(() => Math.min(100 - health(), percent(barAt(props.player, frameTime()))));
  const has = (boon: number) => boonAt(props.player, boon, frameTime()) > 0;
  return (
    <div
      class={['fr', life(), { sel: props.player === state.selected, cmd: props.commander, away: away() }]}
      data-id={props.player.id}
      onClick={() => {
        state.selected = state.selected === props.player ? null : props.player;
        draw();
      }}
    >
      <ClassIcon player={props.player} placeholder />
      <span class="nm">{dn(props.player)}</span>
      <span class="bar">
        <i class="hp" style={{ width: `${health()}%` }} />
        <i class="br" style={{ width: `${barrier()}%` }} />
      </span>
      <span class="pp">
        <i class="st" title="Stability" hidden={!has(STABILITY)} />
        <i class="ae" title="Aegis" hidden={!has(AEGIS)} />
      </span>
    </div>
  );
}
