// The side panel and its tabs.
import { type Element, For, Match, Show, Switch, createSignal } from 'solid-js';
import { PHONE } from '../environment.ts';
import { parts } from '../render/layout.ts';
import { state } from '../state.ts';
import type { Analysis, Fight, Tab } from '../types.ts';
import { BoonsTab } from './boons-tab.tsx';
import { CompareTab } from './compare-tab.tsx';
import { EffectsTab } from './effects-tab.tsx';
import { LiveTab } from './live/live-tab.tsx';
import { NotesTab } from './notes-tab.tsx';
import { PhasesTab } from './phases-tab.tsx';
import { SpikesTab } from './spikes-tab.tsx';
import { SquadTab } from './squad-tab.tsx';
import { shrinkWindow, windows } from './windows.tsx';

const TABS: [tab: Tab, label: string][] = [
  ['live', 'Live'],
  ['squad', 'Squad'],
  ['boons', 'Boons'],
  ['spikes', 'Spikes'],
  ['phases', 'Pushes'],
  ['effects', 'Effects'],
  ['notes', 'Notes'],
  ['compare', 'Compare'],
];

export function SidePanel() {
  const [collapsed, setCollapsed] = createSignal(false);
  let panel!: HTMLElement;
  const attach = (el: HTMLElement) => {
    panel = parts.panel = windows.panel.el = el;
  };
  return (
    <aside ref={attach} hidden={!state.panel} class={{ col: collapsed(), wmin: windows.panel.min }}>
      <div class="phead" id="phead" ref={el => dragPanel(el, () => panel)}>
        <span class="grip" aria-hidden="true">
          ⠿
        </span>
        <b>Squad &amp; analysis</b>
        <span class="spacer" />
        <button class="sm" title="Collapse" onClick={() => setCollapsed(c => !c)}>
          {collapsed() ? '+' : '–'}
        </button>
        <button class="sm" title="Hide panel" onClick={() => shrinkWindow('panel')}>
          ×
        </button>
      </div>
      <nav class="tabs" role="tablist">
        <For each={TABS}>
          {([tab, label]) => (
            <button
              role="tab"
              data-tab={tab}
              aria-selected={state.tab === tab ? 'true' : 'false'}
              onClick={() => (state.tab = tab)}
            >
              {label}
            </button>
          )}
        </For>
      </nav>
      <div class="pane" id={`pane-${state.tab}`}>
        {/* keyed: each fight gets new components, so they can treat the parsed log as fixed */}
        <Show when={state.fight} keyed>
          {fight => <Show when={state.analysis}>{analysis => <Pane fight={fight} analysis={analysis()} />}</Show>}
        </Show>
      </div>
    </aside>
  );
}

function Pane(props: { fight: Fight; analysis: Analysis }): Element {
  return (
    <Switch>
      <Match when={state.tab === 'live'}>
        <LiveTab fight={props.fight} />
      </Match>
      <Match when={state.tab === 'squad'}>
        <SquadTab />
      </Match>
      <Match when={state.tab === 'boons'}>
        <BoonsTab analysis={props.analysis} />
      </Match>
      <Match when={state.tab === 'spikes'}>
        <SpikesTab fight={props.fight} analysis={props.analysis} />
      </Match>
      <Match when={state.tab === 'phases'}>
        <PhasesTab analysis={props.analysis} />
      </Match>
      <Match when={state.tab === 'effects'}>
        <EffectsTab />
      </Match>
      <Match when={state.tab === 'notes'}>
        <NotesTab fight={props.fight} />
      </Match>
      <Match when={state.tab === 'compare'}>
        <CompareTab fight={props.fight} analysis={props.analysis} />
      </Match>
    </Switch>
  );
}

function dragPanel(head: HTMLElement, panel: () => HTMLElement) {
  let from: { x: number; y: number } | null = null;
  head.addEventListener('pointerdown', e => {
    if ((e.target as HTMLElement).closest('button') || PHONE()) return;
    from = { x: panel().offsetLeft - e.clientX, y: panel().offsetTop - e.clientY };
    head.setPointerCapture(e.pointerId);
  });
  head.addEventListener('pointermove', e => {
    if (!from) return;
    panel().style.left = Math.max(0, Math.min(innerWidth - 120, from.x + e.clientX)) + 'px';
    panel().style.top = Math.max(50, Math.min(innerHeight - 80, from.y + e.clientY)) + 'px';
  });
  head.addEventListener('pointerup', () => (from = null));
}
