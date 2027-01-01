// State shared across modules. A variable lives here only if more than one module assigns it.
import { createSignal } from 'solid-js';

/**
 * @typedef {import('./types.ts').Agent} Agent
 * @typedef {import('./types.ts').Fight} Fight
 */

export const state = {
  // the open fight
  /** @type {Fight | null} */
  fight: null, // the parsed log, null until one is opened
  /** @type {Agent[]} */
  agents: [], // everyone in the log: players, NPCs, summons and gadgets
  /** @type {Agent[]} */
  players: [], // the agents that are players
  analysis: null, // result of analyze()
  /** @type {Record<number, 'us' | 'ea' | 'eb'>} */
  teams: {}, // team id -> 'us', 'ea' or 'eb'
  score: [], // running downs and kills per side
  summonEnds: null,
  /** @type {Agent | null} */
  manualCommander: null, // the player picked with "Set as commander"
  /** @type {Record<number, import('./types.ts').Skill | undefined>} */
  skills: {}, // skill id -> GW2 API data
  /** @type {{ ok: boolean, note: string } | null} */
  iconStatus: null, // how loading the skill data went, null until it is done
  buffIcons: null,
  lastLog: null, // name and bytes of the open log, for sharing
  loadId: 0, // goes up with each opened log; late results for an older fight are dropped
  evening: [], // the fight list
  openFight: null, // its entry in the fight list
  compare: null, // the second log in the Compare tab

  // playback
  time: 0, // ms from the start of the fight
  playing: false,
  tour: null, // spike tour in progress

  // the map
  /** @type {{ online: boolean, [key: string]: any } | null} */
  map: null, // GW2 API map info
  /** @type {import('./types.ts').Objective[]} */
  objectives: [],
  minHeight: 0,
  maxHeight: 1,
  heightScale: 1,
  flipped: false, // north and south swapped, see fight/flip.js
  realMap: null, // objects from the game files
  realMap2d: null,

  // the view
  /** @type {Agent | null} */
  selected: null, // the followed player
  /** @type {ReadonlySet<Agent>} */
  spotlight: new Set(), // copy of SPOT for the panels, see render/spotlight.js
  view3d: false,
  cameraMode: 'free',
  tab: 'live',
  /** @type {import('./types.ts').FeedFilter} */
  feedFilter: 'all',
  /** @type {number | null} */
  soloSkill: null, // show only this skill id
  hitsOpen: false,
  helpShown: false,
  hoveredSummon: null,
  canvasTainted: false, // an image without CORS was drawn, so the canvas cannot be recorded

  // rebuilt for each frame
  labels: [],
  gadgets: [],
  effectsSeen: new Set(),
  focusCircle: null,
  focusSmooth: null,
};

// Solid components update when one of these is assigned. Changes inside a value go unnoticed: assign a new object
// (or array) afterwards. Everyone else reads and writes them as plain properties.
const SIGNALS = [
  'fight',
  'players',
  'analysis',
  'manualCommander',
  'skills',
  'iconStatus',
  'objectives',
  'selected',
  'spotlight',
  'feedFilter',
];

for (const key of SIGNALS) {
  let value = state[key];
  const [track, notify] = createSignal(value);
  Object.defineProperty(state, key, {
    enumerable: true,
    get() {
      track();
      // not the signal's own value: that only changes after the current task
      return value;
    },
    set(v) {
      value = v;
      notify(() => v);
    },
  });
}

// What each panel last drew. Panels skip redrawing while this is unchanged; reset an entry to force a redraw.
export const drawn = { skillBar: '', hits: '', score: '', pressure: -1 };

// Overlay toggles and view settings. The Layers checkboxes set these by name (data-t).
export const opt = {
  areas: true,
  figures: true,
  terr: true,
  siege: true,
  wvwcol: false,
  cls: true,
  contours: true,
  grid3d: true,
  aoe: false,
  boons: true,
  marks: true,
  icons: true,
  proj: true,
  trails: false,
  names: true,
  npcs: false,
  heat: false,
  height: false,
  blobs: true,
  misses: true,
  map: true,
  defs: true,
  score: true,
  killfeed: true,
  fightinfo: true,
  hud: true,
  ctMin: 4000,
  spikeMin: 12000,
  bld: true,
  pB: true,
  pR: true,
  pT: true,
  pD: true,
  water: true,
  slice: 0,
  sliceH: 900,
  sliceR: 3000,
  map2d: true,
  sharp: true,
  autoq: true,
  tagring: true,
  summons: true,
  focus: 'off',
  focusR: 6000,
  detail: 6000,
};
