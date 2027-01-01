// State shared across modules. A variable lives here only if more than one module assigns it.
import type {
  Agent,
  Analysis,
  CameraMode,
  Dialog,
  EveningEntry,
  FacingMode,
  FeedFilter,
  Fight,
  FightStats,
  FocusMode,
  Graph,
  Img,
  MapInfo,
  Note,
  Objective,
  RealMap,
  ScoreEntry,
  Shots,
  Side,
  Skill,
  Tab,
} from './types.ts';
import { reactive } from './util/reactive.ts';
import { readSetting } from './util/settings.ts';

interface State {
  // the open fight
  /** The parsed log, null until one is opened. */
  fight: Fight | null;
  /** Everyone in the log: players, NPCs, summons and gadgets. */
  agents: Agent[];
  /** The agents that are players. */
  players: Agent[];
  /** Result of analyze(). */
  analysis: Analysis | null;
  teams: Record<number, Side>;
  /** Downs and kills in order. */
  score: ScoreEntry[];
  /** The player picked with "Set as commander". */
  manualCommander: Agent | null;
  /** Skill id -> GW2 API data. */
  skills: Record<number, Skill | undefined>;
  /** How loading the skill data went, null until it is done. */
  iconStatus: { ok: boolean; note: string } | null;
  /** Class icons: 'e' + elite specialisation id, or 'p' + profession. */
  classIcons: Record<string, Img | undefined>;
  /** The open log as it was read, for sharing. */
  lastLog: { name: string; ab: ArrayBuffer } | null;
  /** Goes up with each opened log; late results for an older fight are dropped. */
  loadId: number;
  /** The fight list. */
  evening: EveningEntry[];
  /** The open fight's entry in the fight list. */
  openFight: EveningEntry | null;
  /** Notes on the open fight, in order of time. */
  notes: Note[];
  /** The second log in the Compare tab. */
  compare: FightStats | null;

  // playback
  /** Ms from the start of the fight. Panels follow the clocks in clock.ts instead. */
  time: number;
  playing: boolean;
  speed: number;
  recording: boolean;
  /** Spike tour in progress. */
  tour: { i: number; L: [start: number, end: number][] } | null;

  // the map
  /** GW2 API map info. */
  map: MapInfo | null;
  objectives: Objective[];
  minHeight: number;
  maxHeight: number;
  heightScale: number;
  /** North and south swapped, see fight/flip.ts. */
  flipped: boolean;
  /** Objects from the game files. */
  realMap: RealMap | null;
  /** How many kinds of objects Alt+click has hidden. */
  hiddenProps: number;

  // the view
  /** The followed player. */
  selected: Agent | null;
  /** Players that stay bright while everyone else fades. Assign a new set to change it. */
  spotlight: ReadonlySet<Agent>;
  /** How visible everyone outside the spotlight is. */
  spotlightFade: number;
  view3d: boolean;
  cameraMode: CameraMode;
  shots: Shots;
  /** Show only this skill id. */
  soloSkill: number | null;
  hoveredSummon: Agent | null;
  /** An image without CORS was drawn, so the canvas cannot be recorded. */
  canvasTainted: boolean;

  // the interface
  tab: Tab;
  feedFilter: FeedFilter;
  hitsOpen: boolean;
  /** What the timeline plots. */
  graph: Graph;
  /** The minimap was not switched off. */
  minimap: boolean;
  /** The side panel was not switched off. */
  panel: boolean;
  dialog: Dialog | null;
  startScreen: boolean;
  folderOpen: boolean;
  fightListOpen: boolean;
  layersOpen: boolean;
  menuOpen: boolean;
  /** The whole interface is hidden. */
  cinema: boolean;
  /** Progress and error on the start screen. */
  status: string;
  error: string;
  mapNote: string;
  terrainNote: string;

  // rebuilt for each frame
  /** Boxes taken by labels. */
  labels: [x: number, y: number, width: number, height: number][];
  /** Summons and gadgets on the screen: centre and half size. */
  gadgets: [agent: Agent, x: number, y: number, halfWidth: number, halfHeight: number][];
  effectsSeen: Set<string>;
  focusCircle: { x: number; y: number; r: number } | null;
  focusSmooth: { x: number; y: number; t: number } | null;
}

export const state = reactive<State>(
  {
    fight: null,
    agents: [],
    players: [],
    analysis: null,
    teams: {},
    score: [],
    manualCommander: null,
    skills: {},
    iconStatus: null,
    classIcons: {},
    lastLog: null,
    loadId: 0,
    evening: [],
    openFight: null,
    notes: [],
    compare: null,

    time: 0,
    playing: false,
    speed: 1,
    recording: false,
    tour: null,

    map: null,
    objectives: [],
    minHeight: 0,
    maxHeight: 1,
    heightScale: 1,
    flipped: false,
    realMap: null,
    hiddenProps: 0,

    selected: null,
    spotlight: new Set(),
    spotlightFade: +readSetting('gw2spotA', '0.18') || 0,
    view3d: false,
    cameraMode: 'free',
    shots: 'all',
    soloSkill: null,
    hoveredSummon: null,
    canvasTainted: false,

    tab: 'live',
    feedFilter: 'all',
    hitsOpen: false,
    graph: 'alive',
    minimap: true,
    panel: true,
    dialog: null,
    startScreen: true,
    folderOpen: false,
    fightListOpen: false,
    layersOpen: false,
    menuOpen: false,
    cinema: false,
    status: '',
    error: '',
    mapNote: '',
    terrainNote: '',

    labels: [],
    gadgets: [],
    effectsSeen: new Set(),
    focusCircle: null,
    focusSmooth: null,
  },
  [
    'fight',
    'players',
    'analysis',
    'teams',
    'score',
    'manualCommander',
    'skills',
    'iconStatus',
    'classIcons',
    'evening',
    'openFight',
    'notes',
    'compare',
    'playing',
    'speed',
    'recording',
    'map',
    'objectives',
    'hiddenProps',
    'selected',
    'spotlight',
    'spotlightFade',
    'view3d',
    'cameraMode',
    'shots',
    'soloSkill',
    'tab',
    'feedFilter',
    'hitsOpen',
    'graph',
    'minimap',
    'panel',
    'dialog',
    'startScreen',
    'folderOpen',
    'fightListOpen',
    'layersOpen',
    'menuOpen',
    'cinema',
    'status',
    'error',
    'mapNote',
    'terrainNote',
  ],
);

const savedFacing = (): FacingMode => {
  const v = readSetting('gw2r_facing', 'cone');
  return v === 'off' || v === 'arrows' ? v : 'cone';
};

/** What the alert level in the Layers menu can be set to. */
export const PRESS_LEVELS = [2, 2.5, 3, 4];

const savedLevel = () => {
  const v = +readSetting('gw2r_pth', '3');
  return PRESS_LEVELS.includes(v) ? v : 3;
};

const options = {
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
  bld: true,
  // categories of map objects, see PROPCAT
  pB: true,
  pR: true,
  pT: true,
  pD: true,
  water: true,
  map2d: true,
  sharp: true,
  autoq: true,
  tagring: true,
  summons: true,
  /** Commander pressure. */
  press: readSetting('gw2r_press', '0') === '1',

  /** Smallest hit that gets a number on the map. */
  ctMin: 4000,
  /** Damage within 2 s that counts as a spike. */
  spikeMin: 12000,
  /** 0 off, 1 cut above a height, 2 cut away the side facing the camera. */
  slice: 0,
  sliceH: 900,
  sliceR: 3000,
  focus: 'off' as FocusMode,
  focusR: 6000,
  /** How far from the view small map objects are drawn, -1 for everywhere. */
  detail: 6000,
  /** Pressure ratio that raises an alert. */
  pressTh: savedLevel(),
  facing: savedFacing(),
};

/** Overlay toggles and view settings, shown in the Layers menu. */
export const opt = reactive(options, Object.keys(options) as (keyof typeof options)[]);

/** The settings that are plain on/off switches. */
export type Toggle = {
  [K in keyof typeof options]: (typeof options)[K] extends boolean ? K : never;
}[keyof typeof options];

declare global {
  interface Window {
    /** For the browser console and test/smoke.ts. */
    __app: { state: typeof state; opt: typeof opt };
  }
}
