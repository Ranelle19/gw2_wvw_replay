import { For, Show, createMemo } from 'solid-js';
import { BN, MISS } from '../../core/game-data.js';
import { analyze, boonAt } from '../../fight/analysis.js';
import { lifeState, sample } from '../../fight/fight.js';
import { isUs, teamName } from '../../fight/sides.js';
import { skName } from '../../fight/skills.js';
import { draw } from '../../render/draw.js';
import { barAt, dn, hpAt } from '../../render/tokens.js';
import { state } from '../../state.js';
import type { Agent, Fight } from '../../types.ts';
import { fmtD, fmtN, pct } from '../../util/format.js';
import { rosterTime } from '../clock.ts';
import { SkillIcon } from '../components/skill-icon.tsx';
import { renderTab } from '../tabs.js';

export function SelectedPlayer(props: { fight: Fight }) {
  return (
    <section id="selbox">
      <Show
        when={state.selected}
        keyed
        fallback={
          <>
            <p class="lab">Selected</p>
            <p class="note">Click a player on the map or in the roster to follow them and list their skills.</p>
          </>
        }
      >
        {player => <Details fight={props.fight} player={player} />}
      </Show>
    </section>
  );
}

function Details(props: { fight: Fight; player: Agent }) {
  const unfollow = () => {
    state.selected = null;
    draw();
  };
  const toggleCommander = () => {
    state.manualCommander = state.manualCommander === props.player ? null : props.player;
    analyze();
    renderTab();
    draw();
  };
  return (
    <>
      <p class="lab">{dn(props.player)}</p>
      <p class="note" style={{ 'margin-top': '0' }}>
        {[props.player.sp, teamName(props.player.t), props.player.ac].filter(Boolean).join(' · ')}
      </p>
      <p class="note">
        {condition(props.player, rosterTime())}
        <br />
        Downs {props.player.downs} · deaths {props.player.deaths}
        {props.player.dmg ? ` · damage ${fmtN(props.player.dmg)}` : ''}
      </p>
      <div class="row">
        <button id="unsel" onClick={unfollow}>
          Stop following
        </button>
        <Show when={props.player.p && isUs(props.player)}>
          <button id="setcmd" class="sm" onClick={toggleCommander}>
            {state.manualCommander === props.player ? 'Clear commander' : 'Set as commander'}
          </button>
        </Show>
      </div>
      <Show when={props.player.sq}>
        <p class="note">{squadStats(props.player)}</p>
      </Show>
      <Show when={props.player.p}>
        <Boons player={props.player} />
      </Show>
      <SkillTable fight={props.fight} player={props.player} />
    </>
  );
}

const LIFE = { ok: 'Fighting', down: 'Downed', dead: 'Dead' };

function condition(player: Agent, time: number) {
  const pos = sample(player, time);
  if (!pos) return 'Not visible right now';
  const barrier = barAt(player, time);
  return [
    LIFE[lifeState(player, time) as keyof typeof LIFE],
    `health ${Math.round(hpAt(player, time))}%${barrier > 0 ? ` + ${Math.round(barrier)}% barrier` : ''}`,
    `height ${Math.round(pos[3])}`,
  ].join(' · ');
}

function squadStats(player: Agent) {
  // analyze() writes `up` and `tagAvg` into the player
  const up: Record<number, number> = (state.analysis && player.up) ?? {};
  return [
    `Strips ${player.strips}`,
    `cleanses ${player.cleanses}`,
    `stab ${pct(up[1122] ?? 0)}`,
    `aegis ${pct(up[743] ?? 0)}`,
    `tag distance ${fmtD(player.tagAvg)}`,
  ].join(' · ');
}

function Boons(props: { player: Agent }) {
  const active = createMemo(() =>
    Object.entries(BN)
      .map(([id, [name, color]]) => ({ name, color, stacks: boonAt(props.player, id, rosterTime()) as number }))
      .filter(boon => boon.stacks > 0),
  );
  return (
    <p class="note">
      Boons now:{' '}
      <For each={active()} keyed={boon => boon.name} fallback="none">
        {(boon, i) => (
          <>
            {i() ? ' · ' : ''}
            <span style={{ color: boon().color }}>
              {boon().name}
              {boon().stacks > 1 ? ` ×${boon().stacks}` : ''}
            </span>
          </>
        )}
      </For>
    </p>
  );
}

interface SkillTotal {
  skill: number;
  hits: number;
  damage: number;
  missed: number;
  casts: number;
}

function SkillTable(props: { fight: Fight; player: Agent }) {
  const hits = createMemo(() => props.fight.hits.filter(h => h.own === props.player));
  const casts = createMemo(() => props.fight.casts.filter(c => c.s === props.player));
  const totals = createMemo(() => {
    const bySkill = new Map<number, SkillTotal>();
    const total = (skill: number) => {
      let row = bySkill.get(skill);
      if (!row) bySkill.set(skill, (row = { skill, hits: 0, damage: 0, missed: 0, casts: 0 }));
      return row;
    };
    for (const h of hits()) {
      if (h.t > rosterTime()) break;
      const row = total(h.sk);
      if (MISS.has(h.r)) row.missed++;
      else {
        row.hits++;
        row.damage += h.v;
      }
    }
    for (const c of casts()) {
      if (c.t > rosterTime()) break;
      total(c.sk).casts++;
    }
    return [...bySkill.values()].sort((a, b) => b.damage - a.damage || b.casts - a.casts).slice(0, 12);
  });
  return (
    <Show when={totals().length} fallback={<p class="note">No skills used up to this point.</p>}>
      <p class="lab" style={{ 'margin-top': '12px', 'font-size': '15px' }}>
        Skills used so far
      </p>
      <table id="sk">
        <thead>
          <tr>
            <th />
            <th>Skill</th>
            <th class="n">Hits</th>
            <th class="n">Dmg</th>
          </tr>
        </thead>
        <tbody>
          <For each={totals()} keyed={row => row.skill}>
            {row => (
              <tr>
                <td>
                  <SkillIcon id={row().skill} />
                </td>
                <td>
                  <span class="sn" title={skName(row().skill)}>
                    {skName(row().skill)}
                  </span>
                </td>
                <td class="n">
                  {row().hits}
                  <Show when={row().missed}>
                    {' '}
                    <span style={{ color: 'var(--mute)' }}>+{row().missed} miss</span>
                  </Show>
                  <Show when={row().casts}>
                    {' '}
                    <span style={{ color: 'var(--mute)' }}>{row().casts} cast</span>
                  </Show>
                </td>
                <td class="n">{fmtN(row().damage)}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </Show>
  );
}
