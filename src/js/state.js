// State shared across modules. A variable lives here only if more than one module assigns it.

export const state = {
  // the open fight
  fight: null, // the parsed log, null until one is opened
  agents: [], // everyone in the log: players, NPCs, summons and gadgets
  players: [], // the agents that are players
  analysis: null, // result of analyze()
  teams: {}, // team id -> 'us', 'ea' or 'eb'
  score: [], // running downs and kills per side
  summonEnds: null,
  manualCommander: null, // the player picked with "Set as commander"
  skills: {}, // skill id -> GW2 API data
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
  map: null, // GW2 API map info
  objectives: [],
  minHeight: 0,
  maxHeight: 1,
  heightScale: 1,
  flipped: false, // north and south swapped, see fight/flip.js
  realMap: null, // objects from the game files
  realMap2d: null,

  // the view
  selected: null, // the followed player
  view3d: false,
  cameraMode: 'free',
  tab: 'live',
  feedFilter: 'all',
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

// What each panel last drew. Panels skip redrawing while this is unchanged; reset an entry to force a redraw.
export const drawn = { roster: '', feed: '', skillBar: '', hits: '', score: '', pressure: -1 };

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
