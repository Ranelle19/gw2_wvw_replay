// Right-click menu on a player.
import { type ParentProps, For, Show, createEffect, createSignal } from 'solid-js';
import { analyze, cmdAt } from '../fight/analysis.ts';
import { addNote } from '../fight/notes.ts';
import { isUs, teamName } from '../fight/sides.ts';
import { jump } from '../playback/player.ts';
import { draw } from '../render/draw.ts';
import { uiOf } from '../render/player-marks.ts';
import { spotClear, spotToggle } from '../render/spotlight.ts';
import { dn } from '../render/tokens.ts';
import { state } from '../state.ts';
import type { Agent } from '../types.ts';
import { fmt } from '../util/format.ts';
import { openNotes } from './notes-tab.tsx';

interface Menu {
  player: Agent;
  x: number;
  y: number;
  /** When it was opened in the fight. */
  time: number;
}

const [menu, setMenu] = createSignal<Menu | null>(null);

/** When the menu last opened, by performance.now(). */
export let menuOpenedAt = -Infinity;

export function openPlayerMenu(player: Agent, x: number, y: number) {
  menuOpenedAt = performance.now();
  setMenu({ player, x, y, time: state.time });
}

export const closePlayerMenu = () => setMenu(null);

export function PlayerMenu() {
  return (
    <Show when={menu()} keyed>
      {m => <Items player={m.player} x={m.x} y={m.y} time={m.time} />}
    </Show>
  );
}

const RINGS = [300, 600, 900, 1200];

function Items(props: Menu) {
  let box!: HTMLDivElement;
  const marks = () => uiOf(props.player);
  const [rings, setRings] = createSignal<ReadonlySet<number>>(() => new Set(marks().rings));
  const us = () => isUs(props.player);
  const spotlit = () => state.spotlight.has(props.player);
  const party = () => state.players.filter(a => a.sq && a.g === props.player.g);
  const side = () => state.players.filter(a => (us() ? a.sq : a.t === props.player.t));
  const commander = () => state.analysis && cmdAt(props.time) === props.player;

  const next = (kind: 'down' | 'dead') => props.player.ev.find(e => e[1] === kind && e[0] > props.time + 50)?.[0];
  const nextKill = () => state.fight?.hits.find(h => h.own === props.player && h.r === 8 && h.t > props.time + 50)?.t;

  const follow = () => (state.selected = props.player);
  const watch = (time: number) => {
    jump(time);
    follow();
  };
  const shots = (shown: 'sel' | 'party') => {
    follow();
    state.shots = shown;
  };
  const toggleRing = (r: number) => {
    const { rings } = marks();
    if (!rings.delete(r)) rings.add(r);
    setRings(new Set(rings));
    draw();
  };

  // inside the page, which takes its size
  createEffect(
    () => [props.x, props.y],
    ([x, y]) => {
      box.style.left = Math.min(x, innerWidth - box.offsetWidth - 8) + 'px';
      box.style.top = Math.min(y, innerHeight - box.offsetHeight - 8) + 'px';
    },
  );

  return (
    <div id="ctx" role="menu" ref={box}>
      <div class="ch">
        <span style={{ color: 'var(--ink)', 'font-size': '14px' }}>
          <Show when={commander()}>
            <span class="ctag" />
          </Show>
          {dn(props.player)}
        </span>
        <span>{props.player.sp}</span>
      </div>
      <Item onClick={() => (state.selected = state.selected === props.player ? null : props.player)}>
        {state.selected === props.player ? 'Stop following' : 'Keep them in view'}
      </Item>
      <JumpItem time={next('down')} none={`none after ${fmt(props.time)}`} onClick={t => watch(t - 2500)}>
        Jump to their next down
      </JumpItem>
      <JumpItem time={next('dead')} none={`none after ${fmt(props.time)}`} onClick={t => watch(t - 3000)}>
        Jump to their next death
      </JumpItem>
      <Item
        right="panel"
        onClick={() => {
          follow();
          state.hitsOpen = true;
        }}
      >
        What hit them
      </Item>
      <JumpItem time={nextKill()} none="none" onClick={t => watch(t - 2500)}>
        Jump to their next killing blow
      </JumpItem>
      <hr />
      <Item right={spotlit() ? '✓' : 'Shift/Ctrl+click'} onClick={() => spotToggle([props.player])}>
        {spotlit() ? 'Remove from spotlight' : 'Spotlight them (fade everyone else)'}
      </Item>
      <Show when={props.player.sq && props.player.g}>
        <Item onClick={() => spotToggle(party(), true)}>Spotlight party {props.player.g}</Item>
      </Show>
      <Item onClick={() => spotToggle(side(), true)}>
        {us() ? 'Spotlight our whole squad' : `Spotlight all of ${teamName(props.player.t)}`}
      </Item>
      <Show when={state.spotlight.size}>
        <Item right={`${state.spotlight.size} chosen`} onClick={spotClear}>
          Clear spotlight
        </Item>
      </Show>
      <hr />
      <Item right={marks().path ? '✓' : ''} onClick={() => (marks().path = !marks().path)}>
        Their path for the whole fight
      </Item>
      <div class="rr">
        <span>Range rings</span>
        <For each={RINGS}>
          {r => (
            <button aria-pressed={rings().has(r) ? 'true' : 'false'} onClick={() => toggleRing(r)}>
              {r}
            </button>
          )}
        </For>
      </div>
      <hr />
      <Item
        right={`at ${fmt(props.time)}`}
        onClick={() => {
          addNote(dn(props.player) + ': ');
          openNotes();
        }}
      >
        Note on them
      </Item>
      <Item right={state.shots === 'sel' && state.selected === props.player ? '✓' : ''} onClick={() => shots('sel')}>
        Show only their skill effects
      </Item>
      <Show when={props.player.sq}>
        <Item
          right={state.shots === 'party' && state.selected?.g === props.player.g ? '✓' : ''}
          onClick={() => shots('party')}
        >
          Show only party {props.player.g}
        </Item>
      </Show>
      <Show when={us()}>
        <Item
          onClick={() => {
            state.manualCommander = state.manualCommander === props.player ? null : props.player;
            analyze();
          }}
        >
          {state.manualCommander === props.player ? 'Clear commander' : 'Set as commander'}
        </Item>
      </Show>
      <Item right={marks().noname ? '' : '✓'} onClick={() => (marks().noname = !marks().noname)}>
        Their name on the map
      </Item>
    </div>
  );
}

function Item(props: ParentProps<{ right?: string; disabled?: boolean; onClick: () => void }>) {
  return (
    <button
      role="menuitem"
      disabled={props.disabled}
      onClick={() => {
        props.onClick();
        closePlayerMenu();
        draw();
      }}
    >
      <span>{props.children}</span>
      <em>{props.right}</em>
    </button>
  );
}

function JumpItem(props: ParentProps<{ time: number | undefined; none: string; onClick: (time: number) => void }>) {
  return (
    <Item
      disabled={props.time === undefined}
      right={props.time === undefined ? props.none : fmt(props.time)}
      onClick={() => props.onClick(props.time!)}
    >
      {props.children}
    </Item>
  );
}
