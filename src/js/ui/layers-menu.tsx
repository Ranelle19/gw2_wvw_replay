// Layers menu: what the map shows, presets, fight focus and slice.
import { type ParentProps, For, Show } from 'solid-js';
import { propHiddenSave, rbCompose } from '../map/props.ts';
import { draw } from '../render/draw.ts';
import { setFocus } from '../render/focus.ts';
import { GL, glBuildTexture, glTerrainFromGrid, updMapNote } from '../render3d/gl.ts';
import { PRESS_LEVELS, type Toggle, opt, state } from '../state.ts';
import { alertBox } from '../toast.ts';
import type { FacingMode, FocusMode, Shots } from '../types.ts';
import { saveSetting } from '../util/settings.ts';
import { type Choices, OptionCheck, Select } from './components/controls.tsx';
import { setPress } from './pressure-card.tsx';
import { resetWindows } from './windows.tsx';

/** Every preset sets these; the ones it lists are on. */
const PRESET_TOGGLES = [
  'cls',
  'names',
  'proj',
  'map',
  'marks',
  'contours',
  'icons',
  'misses',
  'defs',
  'aoe',
  'boons',
  'trails',
  'blobs',
  'grid3d',
  'npcs',
  'heat',
  'height',
] as const satisfies Toggle[];

const CLEAN: Toggle[] = ['cls', 'names', 'proj', 'map', 'marks', 'contours'];
const STANDARD: Toggle[] = [...CLEAN, 'icons', 'defs', 'boons', 'trails', 'blobs', 'grid3d'];
const PRESETS: [label: string, on: Toggle[], shots: Shots][] = [
  ['Clean', CLEAN, 'big'],
  ['Standard', STANDARD, 'all'],
  ['Everything', [...STANDARD, 'misses', 'aoe', 'npcs'], 'all'],
];

const FACING: Choices<FacingMode> = [
  ['off', 'Off'],
  ['arrows', 'Arrows'],
  ['cone', 'Arrows + cone on selected'],
];
const FOCUS: Choices<FocusMode> = [
  ['off', 'off'],
  ['follow', 'follow the squad'],
  ['pin', 'pinned spot'],
];
const FOCUS_SIZE: Choices<number> = [
  [3000, 'small (3000)'],
  [4500, 'medium (4500)'],
  [6000, 'large (6000)'],
  [9000, 'very large (9000)'],
  [13000, 'huge (13000)'],
];
const DETAIL: Choices<number> = [
  [0, 'off'],
  [3500, 'near the view'],
  [6000, 'wider area'],
  [-1, 'whole map'],
];
const SLICE: Choices<number> = [
  [0, 'off'],
  [1, 'height cut'],
  [2, 'cutaway (camera side)'],
];
const SLICE_AREA: Choices<number> = [
  [1500, 'small (1500)'],
  [3000, 'keep size (3000)'],
  [6000, 'large (6000)'],
  [100000, 'whole map'],
];
const LEVELS: Choices<number> = PRESS_LEVELS.map(v => [v, `${v}×`]);

const WITH_MAPS = '(Seared, Desert, Alpine, Eternal Battlegrounds, Obsidian Sanctum, Edge of the Mists)';

export function setSliceHeight(height: number) {
  opt.sliceH = Math.max(-300, Math.min(4000, height));
  if (!state.playing) draw();
}

function rebuildTerrain() {
  if (!state.fight || !GL.ok || GL.imported) return;
  glTerrainFromGrid();
  glBuildTexture();
  updMapNote();
}

function showHiddenProps() {
  if (!state.realMap) return;
  state.realMap.hidden.clear();
  propHiddenSave();
  rbCompose();
  alertBox('All hidden objects are shown again.');
}

export function LayersMenu() {
  return (
    <details
      id="layers"
      open={state.layersOpen}
      onToggle={e => {
        state.layersOpen = e.currentTarget.open;
      }}
    >
      <summary>Layers ▾</summary>
      <div class="pop">
        <Presets />
        <OptionCheck name="cls">Class icons</OptionCheck>
        <OptionCheck name="figures">Characters with weapons (3D)</OptionCheck>
        <Setting
          plain
          label="Facing"
          title="Where each character's body points (logged by arcdps about twice a second while it changes). This is the body direction, not the camera or target."
        >
          <Select
            value={opt.facing}
            choices={FACING}
            onChange={v => {
              opt.facing = v;
              saveSetting('gw2r_facing', v);
              draw();
            }}
          />
        </Setting>
        <OptionCheck name="icons">Skill icons</OptionCheck>
        <OptionCheck name="proj">Projectiles</OptionCheck>
        <OptionCheck name="misses">Misses</OptionCheck>
        <OptionCheck name="defs" title="Afterimages and EVADE / BLOCK pops when an attack is avoided">
          Dodges &amp; blocks
        </OptionCheck>
        <OptionCheck name="areas">Skill areas (wells, domes, walls)</OptionCheck>
        <OptionCheck name="aoe">AoE fields</OptionCheck>
        <OptionCheck name="boons">Boons (stab ring, aegis/resist/quick pips)</OptionCheck>
        <OptionCheck name="marks">Squad markers</OptionCheck>
        <OptionCheck name="trails">Movement trails</OptionCheck>
        <OptionCheck name="names">Names</OptionCheck>
        <OptionCheck name="blobs">Blob centres</OptionCheck>
        <OptionCheck name="npcs">Pets &amp; NPCs</OptionCheck>
        <OptionCheck name="heat">Squad heatmap</OptionCheck>
        <OptionCheck name="height">Colour by height</OptionCheck>
        <OptionCheck name="map">Map image</OptionCheck>
        <OptionCheck name="terr">Territory borders</OptionCheck>
        <OptionCheck name="siege">Siege &amp; placed gadgets</OptionCheck>
        <Setting label="Fight focus" title="Only draw a circle around the fight: smoother playback in big fights">
          <Select value={opt.focus} choices={FOCUS} onChange={v => setFocus(v)} />
        </Setting>
        <Setting label="Focus size">
          <Select
            value={opt.focusR}
            choices={FOCUS_SIZE}
            onChange={v => {
              opt.focusR = v;
              state.focusSmooth = null;
              if (!state.playing) draw();
            }}
          />
          <button class="sm" title="Pin the focus circle to the middle of the view" onClick={() => setFocus('pin')}>
            Pin to view centre
          </button>
        </Setting>
        <Setting label="Smaller pieces">
          <Select
            value={opt.detail}
            choices={DETAIL}
            onChange={v => {
              opt.detail = v;
              draw();
            }}
          />
        </Setting>
        <OptionCheck
          name="bld"
          title={`Keeps, towers, walls, gates, rocks and trees from the game files ${WITH_MAPS}`}
          onChange={rebuildTerrain}
        >
          3D buildings, walls &amp; rocks
        </OptionCheck>
        <div class="psub">
          <OptionCheck name="pB" onChange={rbCompose}>
            Buildings, walls &amp; gates
          </OptionCheck>
          <OptionCheck name="pR" onChange={rbCompose}>
            Rocks &amp; cliffs
          </OptionCheck>
          <OptionCheck name="pT" onChange={rbCompose}>
            Trees &amp; plants
          </OptionCheck>
          <OptionCheck name="pD" onChange={rbCompose}>
            Small details
          </OptionCheck>
          <OptionCheck name="water">Water (3D)</OptionCheck>
          <span class="hint">Alt+click an object in 3D to hide it (and its copies)</span>
          <Show when={state.hiddenProps}>
            <button class="sm" id="unhide" onClick={showHiddenProps}>
              Show hidden objects ({state.hiddenProps})
            </button>
          </Show>
        </div>
        <Setting
          label="Slice"
          title="Look inside buildings: cut away everything above a height, or the side facing the camera, around where you are looking"
        >
          <Select
            value={opt.slice}
            choices={SLICE}
            onChange={v => {
              opt.slice = v;
              if (v && !state.view3d) alertBox('Slice works in the 3D view.');
              draw();
            }}
          />
        </Setting>
        <Setting label="Cut height" title="Height above the ground at the view centre. Keys [ and ] also move it.">
          <input
            type="range"
            id="sliceH"
            min="-300"
            max="4000"
            step="25"
            value={opt.sliceH}
            onInput={e => setSliceHeight(+e.currentTarget.value)}
          />{' '}
          <span>{opt.sliceH}</span>
        </Setting>
        <Setting label="Cut area">
          <Select
            value={opt.sliceR}
            choices={SLICE_AREA}
            onChange={v => {
              opt.sliceR = v;
              draw();
            }}
          />
        </Setting>
        <OptionCheck name="map2d" title={`Top-down picture of the map ${WITH_MAPS}, under the 2D view`}>
          Map picture (2D)
        </OptionCheck>
        <OptionCheck
          name="sharp"
          title="When you zoom in, buildings, walls, rocks and trees are drawn sharply from the 3D data"
        >
          Sharp buildings when zoomed (2D)
        </OptionCheck>
        <OptionCheck
          name="autoq"
          title="If playback stutters in a big fight, lower the drawing resolution and hide extras automatically"
        >
          Auto speed-up for big fights
        </OptionCheck>
        <OptionCheck
          name="tagring"
          title="Dashed ring around the commander: how many of the squad are within 600 range"
        >
          Commander ring (on tag)
        </OptionCheck>
        <label title="Test feature: compares how often the enemy hits your tag with squadmates standing just as close. Adds a card in the Spikes tab, a pill under the tag and marks on the timeline.">
          <input type="checkbox" checked={opt.press} onChange={e => setPress(e.currentTarget.checked)} /> Commander
          pressure <span class="wip">WIP</span>
        </label>
        <Setting
          plain
          label="Pressure alert at"
          title="When the pill and timeline marks show up: strikes on the tag compared with comparable squadmates"
        >
          <Select
            value={opt.pressTh}
            choices={LEVELS}
            onChange={v => {
              opt.pressTh = v;
              saveSetting('gw2r_pth', String(v));
              draw();
            }}
          />
        </Setting>
        <OptionCheck
          name="summons"
          title="Banners, ranger pets and spirits, mesmer illusions, elementals, spirit weapons and other summons drawn as small models"
        >
          Pets, summons &amp; banners
        </OptionCheck>
        <button
          class="sm"
          type="button"
          title="See every model"
          onClick={() => {
            state.layersOpen = false;
            state.dialog = 'models';
          }}
        >
          See all models
        </button>
        <OptionCheck name="score" title="Downs and kills each side caused, counted up to the current moment">
          Scoreboard
        </OptionCheck>
        <OptionCheck name="killfeed" title="Recent downs and kills: who, whom and with what">
          Kill feed
        </OptionCheck>
        <OptionCheck name="fightinfo" title="Big-hit numbers, down/kill markers and spike warnings on the map">
          Fight info on map
        </OptionCheck>
        <OptionCheck name="hud" title="In-game style squad frames: health, downed/dead, stability and aegis">
          Squad frames
        </OptionCheck>
        <OptionCheck name="wvwcol">Real WvW colours (red/blue/green)</OptionCheck>
        <OptionCheck name="contours">Height contour lines (3D)</OptionCheck>
        <OptionCheck name="grid3d">1200-range grid (3D)</OptionCheck>
      </div>
    </details>
  );
}

function Setting(props: ParentProps<{ label: string; title?: string; plain?: boolean }>) {
  return (
    <label class={props.plain ? undefined : 'setting'} title={props.title}>
      {props.label} {props.children}
    </label>
  );
}

function Presets() {
  return (
    <div class="presets">
      <span>View:</span>
      <button
        class="sm"
        title="Put every window back in its default place"
        onClick={() => {
          state.layersOpen = false;
          resetWindows();
        }}
      >
        Reset windows
      </button>
      <button
        class="sm"
        title="Hide the whole interface (U)"
        onClick={() => {
          state.layersOpen = false;
          setCinema(true);
        }}
      >
        Hide UI
      </button>
      <For each={PRESETS}>
        {([label, on, shots]) => (
          <button
            class="sm"
            onClick={() => {
              for (const t of PRESET_TOGGLES) opt[t] = on.includes(t);
              state.shots = shots;
              draw();
            }}
          >
            {label}
          </button>
        )}
      </For>
    </div>
  );
}

/** Hides or shows the whole interface. */
export function setCinema(on: boolean) {
  state.cinema = on;
  if (on) alertBox('Interface hidden · press U to bring it back');
  draw();
}
