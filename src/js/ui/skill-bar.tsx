// Reconstructed skill bar of the followed player.
import { type ParentProps, For, Show, createMemo } from 'solid-js';
import { frameTime } from '../clock.ts';
import { BN, CN } from '../core/game-data.ts';
import { cmdAt } from '../fight/analysis.ts';
import { lifeState } from '../fight/fight.ts';
import { SETNAME, barSlots, lastUse } from '../fight/skill-uses.ts';
import { skName } from '../fight/skills.ts';
import { draw } from '../render/draw.ts';
import { weaponAt } from '../render/figures.ts';
import { barAt, hpAt } from '../render/tokens.ts';
import { state } from '../state.ts';
import type { Agent, Fight } from '../types.ts';
import { fmt } from '../util/format.ts';
import { PlayerTitle } from './components/player-name.tsx';
import { SkillIcon } from './components/skill-icon.tsx';
import { ShrinkButton, Window } from './windows.tsx';

const SMALL = { margin: '4px 0 0', 'font-size': '12px' };

export function SkillBar() {
  return (
    <Show when={state.fight} keyed>
      {fight => (
        <Show when={state.selected?.p && state.selected} keyed>
          {player => (
            <Window name="skillbar" id="skillbar">
              <Bar fight={fight} player={player} />
            </Window>
          )}
        </Show>
      )}
    </Show>
  );
}

function Bar(props: { fight: Fight; player: Agent }) {
  const hasSlots = createMemo(() => Object.values(state.skills).some(s => s?.slot));
  const slots = createMemo(() => slotsAt(props.player, frameTime()));
  return (
    <>
      <div class="sbh">
        <PlayerTitle player={props.player} commander={props.player === cmdAt(frameTime())} /> · {props.player.sp}{' '}
        <Show when={hasSlots()}>
          <Weapons player={props.player} slots={slots()} />
        </Show>
        <span style={{ flex: '1' }} />
        <button
          class="sm"
          id="sbhits"
          aria-pressed={state.hitsOpen ? 'true' : 'false'}
          title="What hit them: skills, attackers, evades, down recaps"
          onClick={() => (state.hitsOpen = !state.hitsOpen)}
        >
          Hits taken
        </button>
        <button
          class="sm"
          id="sbclose"
          title="Stop following this player"
          onClick={() => {
            state.selected = null;
            draw();
          }}
        >
          Unfollow
        </button>
        <ShrinkButton name="skillbar" class="sm wx" title="Shrink to a bubble (drag the bar to move it)" />
      </div>
      <div class="conds">
        <span class="cl">Conditions</span>
        <Effects player={props.player} list={CONDITIONS} condition />
      </div>
      <Show
        when={hasSlots()}
        fallback={
          <>
            <div class="conds">
              <span class="cl">Boons</span>
              <Effects player={props.player} list={BOONS} />
            </div>
            <Health player={props.player} />
            <p class="note" style={SMALL}>
              Skill slots need skill data from the GW2 API (open the file in Chrome or Edge while online).
            </p>
          </>
        }
      >
        <Slots player={props.player} slots={slots()} />
        <p class="note" style={SMALL}>
          <Show when={!props.fight.casts.length}>
            <b>This log has no cast data</b> (older arcdps). A skill only shows when it hits someone, gives a buff with
            its own name, or summons something, so blocks, stances and most support skills stay invisible.{' '}
          </Show>
          Bright = seen in this fight (hits, the buffs a skill gives, or what it summons) · dim = their weapon's skill
          from the GW2 API · cooldowns approximate
        </p>
      </Show>
    </>
  );
}

const NO_SLOTS = {
  set: -1,
  group: undefined,
  prof: [null, null, null, null, null],
  wep: [null, null, null, null, null],
  heal: null,
  util: [null, null, null],
  elite: null,
};

/** The skills in each slot, which change with the weapons and with tomes and transforms. */
const slotsAt = (player: Agent, time: number) => ({ group: undefined, ...(barSlots(player, time) ?? NO_SLOTS) });
type SlotSkills = ReturnType<typeof slotsAt>;

function Weapons(props: { player: Agent; slots: SlotSkills }) {
  const weapons = () => {
    const w = weaponAt(props.player, frameTime());
    return w ? [w.main, w.off].filter(Boolean).join(' + ') : 'unknown';
  };
  const set = () => SETNAME[props.slots.set];
  return (
    <span class="note" style={{ margin: '0 0 0 8px' }}>
      <Show when={props.slots.group} fallback={`Weapons: ${weapons()}${set() ? ` (${set()})` : ''}`}>
        <b style={{ color: 'var(--us)' }}>{props.slots.group}</b>
      </Show>
    </span>
  );
}

function Slots(props: { player: Agent; slots: SlotSkills }) {
  return (
    <>
      <div class="sbrow">
        <For each={props.slots.prof} keyed={false}>
          {(skill, i) => <Slot player={props.player} skill={skill()} slot={`F${i + 1}`} />}
        </For>
        <span class="sbgap" />
        <div class="boons">
          <Effects player={props.player} list={BOONS} />
        </div>
      </div>
      <Health player={props.player} />
      <div class="sbrow">
        <For each={props.slots.wep} keyed={false}>
          {(skill, i) => <Slot player={props.player} skill={skill()} slot={`${i + 1}`} />}
        </For>
        <span class="sbgap" />
        <Slot player={props.player} skill={props.slots.heal} slot="6" />
        <For each={props.slots.util} keyed={false}>
          {(skill, i) => <Slot player={props.player} skill={skill()} slot={`${i + 7}`} />}
        </For>
        <Slot player={props.player} skill={props.slots.elite} slot="0" />
      </div>
    </>
  );
}

function Slot(props: { player: Agent; skill: number | null; slot: string }) {
  return (
    <Show
      when={props.skill}
      keyed
      fallback={
        <div class="sb empty">
          <i>{props.slot}</i>
        </div>
      }
    >
      {skill => <UsedSlot player={props.player} skill={skill} slot={props.slot} />}
    </Show>
  );
}

function UsedSlot(props: { player: Agent; skill: number; slot: string }) {
  const use = createMemo(() => lastUse(props.player, props.skill, frameTime()));
  const cooldown = () => (state.skills[props.skill]?.cd ?? 0) * 1000;
  const since = () => frameTime() - (use()?.t ?? -Infinity);
  const remaining = () => Math.max(0, cooldown() - since());
  const title = () => {
    const cd = state.skills[props.skill]?.cd;
    return [skName(props.skill), cd && `${cd}s cooldown`, use() && `last used ${fmt(use()!.t)}`]
      .filter(Boolean)
      .join(' · ');
  };
  return (
    <div class={['sb', { flash: since() >= 0 && since() < 450, unused: !use() }]} title={title()}>
      <SkillIcon id={props.skill} />
      <Show when={remaining() > 0}>
        <span class="cd" style={{ '--f': `${((remaining() / cooldown()) * 360).toFixed(0)}deg` }} />
        <span class="cdt">
          {remaining() >= 10000 ? Math.ceil(remaining() / 1000) : (remaining() / 1000).toFixed(1)}
        </span>
      </Show>
      <i>{props.slot}</i>
    </div>
  );
}

function Health(props: { player: Agent }) {
  const health = () => hpAt(props.player, frameTime());
  const barrier = () => barAt(props.player, frameTime());
  const life = () => lifeState(props.player, frameTime());
  const color = () =>
    life() === 'down' ? '#f0b43c' : health() > 60 ? '#5bd46b' : health() > 30 ? '#f0b43c' : '#ff5f5a';
  const plus = () => (barrier() > 0 ? ` + ${Math.round(barrier())}% barrier` : '');
  return (
    <div class="sbhp" title={`Health ${Math.round(health())}%${plus()}`}>
      <span style={{ width: `${Math.max(0, Math.min(100, health()))}%`, background: color() }} />
      <Show when={barrier() > 0}>
        <span class="bar" style={{ width: `${Math.min(100, barrier())}%` }} />
      </Show>
      <b>
        {life() === 'dead' ? 'dead' : life() === 'down' ? 'downed' : `${Math.round(health())}%`}
        {plus()}
      </b>
    </div>
  );
}

interface Effect {
  id: number;
  name: string;
  color: string;
}

const BOONS: Effect[] = [1122, 743, 26980, 1187, 30328, 717, 740, 725, 873, 5974].map(id => {
  const [name, color] = BN[id]!;
  return { id, name, color };
});
const CONDITIONS: Effect[] = Object.entries(CN).map(([id, [name, color]]) => ({ id: +id, name, color }));

/** How many stacks a player has and when the last one runs out. */
function stacksAt(player: Agent, id: number, time: number) {
  const active = (player.bf?.[id] ?? []).filter(([start, end]) => start <= time && end > time);
  return { stacks: active.length, left: Math.max(0, ...active.map(([, end]) => end - time)) };
}

/** Boon and condition name -> address of its icon, from the facts of the skills that give it. */
function effectIcons() {
  const icons = new Map<string, string>();
  for (const s of Object.values(state.skills)) {
    for (const f of s?.facts ?? []) {
      if (/^(Prefixed)?Buff$/.test(f.type) && f.status && f.icon && !icons.has(f.status)) icons.set(f.status, f.icon);
    }
  }
  return icons;
}

const seconds = (ms: number) => (ms >= 10000 ? Math.round(ms / 1000) : (ms / 1000).toFixed(1)) + 's';

function Effects(props: { player: Agent; list: Effect[]; condition?: boolean }) {
  const icons = createMemo(effectIcons);
  const active = createMemo(() =>
    props.list.map(e => ({ ...e, ...stacksAt(props.player, e.id, frameTime()) })).filter(e => e.stacks),
  );
  return (
    <For
      each={active()}
      keyed={e => e.id}
      fallback={
        <span class="note" style={{ margin: '0', 'font-size': '12px' }}>
          no {props.condition ? 'conditions' : 'boons'}
        </span>
      }
    >
      {e => (
        <Show
          when={icons().get(e().name)}
          fallback={
            <Chip class="bc" condition={props.condition} color={e().color} title={e().name}>
              <b>{e().name.slice(0, props.condition ? 5 : 4)}</b>
              <Show when={e().stacks > 1}>
                <em>×{e().stacks}</em>
              </Show>
              <i>{seconds(e().left)}</i>
            </Chip>
          }
        >
          {icon => (
            <Chip
              class="bi"
              condition={props.condition}
              color={e().color}
              title={`${e().name}${e().stacks > 1 ? ` ×${e().stacks}` : ''} · ${seconds(e().left)} left`}
            >
              <img src={icon()} alt={e().name} />
              <Show when={e().stacks > 1}>
                <em>{e().stacks}</em>
              </Show>
              <i>{seconds(e().left)}</i>
            </Chip>
          )}
        </Show>
      )}
    </For>
  );
}

function Chip(props: ParentProps<{ class: string; condition?: boolean; color: string; title: string }>) {
  return (
    <span class={[props.class, { cond: props.condition }]} style={{ '--c': props.color }} title={props.title}>
      {props.children}
    </span>
  );
}
