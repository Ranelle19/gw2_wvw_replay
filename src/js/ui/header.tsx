// The bar at the top.
import { type Element, type ParentProps, Show } from 'solid-js';
import { browseFolder } from '../logs/folder.ts';
import { eveningIndex, openEve } from '../logs/evening.ts';
import { openNewest } from '../logs/newest.ts';
import { shareReplay } from '../logs/share.ts';
import { mapLabel } from '../map/map-info.ts';
import { startRec } from '../playback/recorder.ts';
import { fit } from '../render/camera2d.ts';
import { draw } from '../render/draw.ts';
import { setFocus } from '../render/focus.ts';
import { parts } from '../render/layout.ts';
import { startTour } from '../render3d/camera-modes.ts';
import { fit3d } from '../render3d/camera3d.ts';
import { set3d } from '../render3d/view-mode.ts';
import { opt, state } from '../state.ts';
import { alertBox } from '../toast.ts';
import type { CameraMode, Fight, Shots } from '../types.ts';
import { fmt } from '../util/format.ts';
import { type Choices, Select } from './components/controls.tsx';
import { LayersMenu } from './layers-menu.tsx';
import { restoreWindow, windows } from './windows.tsx';

const CAMERAS: Choices<CameraMode> = [
  ['free', 'Camera: free'],
  ['behind', 'Camera: follow selected'],
  ['cmd', 'Camera: commander cam'],
];
const SHOTS: Choices<Shots> = [
  ['all', 'Effects: everyone'],
  ['big', 'Effects: big ones'],
  ['sel', 'Effects: followed player'],
  ['party', 'Effects: their party'],
  ['none', 'Effects: off'],
];

export const toggleFocus = () => setFocus(opt.focus === 'off' ? 'follow' : 'off');

function setCamera(mode: CameraMode) {
  state.cameraMode = mode;
  if (mode === 'behind') {
    if (!state.view3d) set3d(true);
    if (!state.selected) alertBox('Select a player first, then the camera follows behind them.');
  }
  draw();
}

function resetView() {
  state.selected = null;
  if (state.view3d) fit3d();
  else fit();
  draw();
}

function tour() {
  if (!state.analysis) return;
  if (state.analysis.spikes.length) startTour();
  else alertBox('No spikes in this fight.');
}

function togglePanel() {
  if (windows.panel.min) restoreWindow('panel');
  else {
    state.panel = !state.panel;
    draw();
  }
}

function toggleMinimap() {
  if (windows.mini.min) restoreWindow('mini');
  else {
    state.minimap = !state.minimap;
    draw();
  }
}

export function Header() {
  // on a phone the buttons are in a menu, which closes after most of them
  const closeMenu = (e: MouseEvent) => {
    const at = e.target as HTMLElement;
    if (at.closest('button') && !at.closest('#layers,#evnav')) setTimeout(() => (state.menuOpen = false), 120);
  };
  return (
    <header class="top" ref={el => (parts.header = el)}>
      <button
        id="mmenu"
        aria-label="Menu"
        aria-expanded={state.menuOpen ? 'true' : 'false'}
        onClick={() => (state.menuOpen = !state.menuOpen)}
      >
        {state.menuOpen ? '✕ Close' : '☰ Menu'}
      </button>
      <h1 id="ttl">
        <Show
          when={state.fight}
          fallback={
            <>
              WvW fight replay
              <small>
                <span class="credit">made by Ranelle</span>
              </small>
            </>
          }
        >
          {fight => <Title fight={fight()} />}
        </Show>
      </h1>
      <div class="tools row" onClick={closeMenu}>
        <Toggle id="v3" on={state.view3d} onClick={() => set3d(!state.view3d)}>
          3D view
        </Toggle>
        <Select id="cam" label="Camera" value={state.cameraMode} choices={CAMERAS} onChange={setCamera} />
        <span class="sep" />
        <Select
          id="shots"
          label="Whose skill effects to show"
          value={state.shots}
          choices={SHOTS}
          onChange={v => {
            state.shots = v;
            draw();
          }}
        />
        <Toggle
          id="focusBtn"
          on={opt.focus !== 'off'}
          title="Fight focus: only draw the area around your squad, for smoother playback (F)"
          onClick={toggleFocus}
        >
          🎯 Focus
        </Toggle>
        <LayersMenu />
        <span class="sep" />
        <button id="tour" title="Play every spike back to back" onClick={tour}>
          Spike tour
        </button>
        <button
          id="recbtn"
          class={{ rec: state.recording }}
          title="Record the replay as a video"
          onClick={() => state.fight && startRec()}
        >
          {state.recording ? '■ Stop recording' : '● Record'}
        </button>
        <button id="fit" onClick={resetView}>
          Reset view
        </button>
        <span class="sep" />
        <Toggle id="panelbtn" on={state.panel} title="Show or hide the side panel" onClick={togglePanel}>
          Panel
        </Toggle>
        <Toggle id="minibtn" on={state.minimap} title="Show or hide the minimap" onClick={toggleMinimap}>
          Minimap
        </Toggle>
        <span class="sep" />
        <button id="openNew" onClick={() => (state.startScreen = true)}>
          Open log
        </button>
        <button id="openDir" onClick={browseFolder}>
          Log folder
        </button>
        <button
          id="newest"
          title="Open the newest log from your arcdps folder (Shift+click: pick another folder)"
          onClick={e => openNewest(e.shiftKey)}
        >
          Newest
        </button>
        <FightButtons />
        <button
          id="share"
          title="Save this fight as one HTML file you can send to friends: they just open it, no log or replay file needed"
          onClick={() => shareReplay(false)}
        >
          Share replay
        </button>
        <button id="helpBtn" title="Controls and help (H)" aria-label="Help" onClick={() => (state.dialog = 'help')}>
          ?
        </button>
      </div>
    </header>
  );
}

function Title(props: { fight: Fight }) {
  return (
    <>
      <span>{state.map?.name ?? mapLabel(props.fight.mapid)}</span>: fight replay{' '}
      <span
        class="credit tcred"
        title="Free fan project, not affiliated with ArenaNet or NCSoft. Guild Wars 2 © ArenaNet, LLC."
      >
        made by Ranelle
      </span>
      <small>
        {props.fight.file} · {fmt(props.fight.dur)} long · recorded by {props.fight.pov}
      </small>
    </>
  );
}

interface ToggleProps {
  id: string;
  on: boolean;
  title?: string;
  onClick: () => void;
}

function Toggle(props: ParentProps<ToggleProps>): Element {
  return (
    <button
      id={props.id}
      title={props.title}
      aria-pressed={props.on ? 'true' : 'false'}
      onClick={() => props.onClick()}
    >
      {props.children}
    </button>
  );
}

/** Previous and next fight of the evening. */
function FightButtons() {
  return (
    <Show when={state.evening.length > 1}>
      <span class="evnav" id="evnav">
        <button
          id="evprev"
          title="Previous fight (Page Up)"
          disabled={eveningIndex() <= 0}
          onClick={() => openEve(eveningIndex() - 1)}
        >
          ◀
        </button>
        <button
          id="evebtn"
          title="All fights of this evening"
          onClick={() => (state.fightListOpen = !state.fightListOpen)}
        >
          Fights {eveningIndex() + 1}/{state.evening.length}
        </button>
        <button
          id="evnext"
          title="Next fight (Page Down)"
          disabled={eveningIndex() < 0 || eveningIndex() >= state.evening.length - 1}
          onClick={() => openEve(eveningIndex() + 1)}
        >
          ▶
        </button>
      </span>
    </Show>
  );
}
