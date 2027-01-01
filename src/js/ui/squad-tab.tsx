// Squad tab: the roster by subgroup.
import { For, Show, createMemo } from 'solid-js';
import { rosterTime } from '../clock.ts';
import { PROF_COLORS } from '../constants.ts';
import { cmdAt } from '../fight/analysis.ts';
import { lifeState, sample } from '../fight/fight.ts';
import { cam } from '../render/camera2d.ts';
import { draw } from '../render/draw.ts';
import { spotToggle } from '../render/spotlight.ts';
import { state } from '../state.ts';
import type { Agent } from '../types.ts';
import { fmtD, fmtN, pct } from '../util/format.ts';
import { openPlayerMenu } from './player-menu.tsx';

export function SquadTab() {
  return (
    <section>
      <p class="lab">Squad</p>
      <div class="scroll">
        <table class="tight">
          <thead>
            <tr>
              <th>Player</th>
              <th class="n">Dmg</th>
              <th class="n" title="Boons stripped from enemies">
                Strip
              </th>
              <th class="n" title="Conditions cleansed from allies">
                Clns
              </th>
              <th class="n" title="Downs / deaths">
                D/D
              </th>
              <th class="n" title="Stability uptime">
                Stab
              </th>
              <th class="n" title="Average distance to commander">
                Tag
              </th>
            </tr>
          </thead>
          <tbody id="roster">
            <Roster />
          </tbody>
        </table>
      </div>
      <p class="note">
        Damage = direct + condition damage, pets included. Strips and cleanses count removed stacks (approximate). Tag =
        average distance to the commander in game units (1200 = typical skill range).
      </p>
    </section>
  );
}

function Roster() {
  const subgroups = createMemo(() => {
    const groups = new Map<string, Agent[]>();
    for (const a of state.players) {
      if (!a.sq) continue;
      const name = a.g || '?';
      groups.set(name, [...(groups.get(name) ?? []), a]);
    }
    return [...groups]
      .map(([name, players]) => ({ name, players: players.sort((a, b) => b.dmg - a.dmg) }))
      .sort((a, b) => +a.name - +b.name);
  });
  const commander = createMemo(() => cmdAt(rosterTime()));
  return (
    <For each={subgroups()}>
      {group => (
        <>
          <tr class="g">
            <td colspan="7">Subgroup {group.name}</td>
          </tr>
          <For each={group.players}>{player => <PlayerRow player={player} commander={commander() === player} />}</For>
        </>
      )}
    </For>
  );
}

function PlayerRow(props: { player: Agent; commander: boolean }) {
  const life = createMemo(() => (sample(props.player, rosterTime()) ? lifeState(props.player, rosterTime()) : 'gone'));
  const count = (kind: string) => props.player.ev.filter(e => e[1] === kind && e[0] <= rosterTime()).length;
  // analyze() writes `up` and `tagAvg` into the player
  const stability = () => (state.analysis && props.player.up?.[1122]) || 0;
  const tagDistance = () => state.analysis && props.player.tagAvg;
  return (
    <tr
      class={['p', `st-${life()}`, { sel: state.selected === props.player, spot: state.spotlight.has(props.player) }]}
      data-id={props.player.id}
      tabindex="0"
      onContextMenu={e => {
        e.preventDefault();
        openPlayerMenu(props.player, e.clientX, e.clientY);
      }}
      onClick={e => {
        if (e.ctrlKey || e.shiftKey || e.metaKey) spotToggle([props.player]);
        else toggleFollow(props.player);
      }}
      onKeyDown={e => {
        if (e.key === 'Enter') toggleFollow(props.player);
      }}
    >
      <td>
        <span class="dot" style={{ background: PROF_COLORS[props.player.pr] }} />
        <span class="nm" title={`${props.player.n} · ${props.player.sp}`}>
          {props.player.n}
        </span>
        <Show when={props.commander}>
          {' '}
          <span class="ctag" title="Commander" />
        </Show>
      </td>
      <td class="n">{fmtN(props.player.dmg)}</td>
      <td class="n">{props.player.strips}</td>
      <td class="n">{props.player.cleanses}</td>
      <td class="n">
        {count('down')}/{count('dead')}
      </td>
      <td class="n">{pct(stability())}</td>
      <td class="n">{fmtD(tagDistance())}</td>
    </tr>
  );
}

function toggleFollow(player: Agent) {
  if (state.selected === player) state.selected = null;
  else {
    state.selected = player;
    // not in the fight yet: go to where they first appear
    const joined = player.tr[0][0];
    if (joined > state.time) state.time = joined;
    cam.z = Math.max(cam.z, 0.25);
  }
  draw();
}
