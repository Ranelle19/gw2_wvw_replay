// Shapes of the parsed log and of what the viewer adds to it. core/evtc.ts builds a Fight; fight/ adds the fields
// marked below when it opens the log. Times are ms from the start of the fight.
import type { RESULT_NAMES } from './constants.ts';

export type Point = [x: number, y: number];
/** x, y and height. */
export type Point3 = [x: number, y: number, height: number];
/** Where an agent was at a time. */
export type Sample = [time: number, x: number, y: number, height: number];
/** A point on the screen and its distance from the camera. */
export type ScreenPoint = [x: number, y: number, depth: number];
export type Box = [x0: number, y0: number, x1: number, y1: number];
export type Ctx = CanvasRenderingContext2D;

/** '?' when unknown. */
export type Profession =
  | 'Guardian'
  | 'Warrior'
  | 'Engineer'
  | 'Ranger'
  | 'Thief'
  | 'Elementalist'
  | 'Mesmer'
  | 'Necromancer'
  | 'Revenant'
  | '?';
export type LifeEvent = 'up' | 'down' | 'dead';
export type LifeState = 'ok' | 'down' | 'dead';
export type Side = 'us' | 'ea' | 'eb';

/** An image, with a second copy loaded without CORS when the server refused the first. */
export interface Img extends HTMLImageElement {
  plain?: HTMLImageElement;
  tainting?: boolean;
}

export interface WeaponSet {
  main: string | null;
  off: string | null;
}

export interface SkillUse {
  t: number;
  /** Weapon set held at the time, see SETNAME. */
  set: number;
  /** A skill of this skill's group was used, not the skill itself. */
  grp?: boolean;
}

/** A player, NPC, summon or gadget. */
export interface Agent {
  id: number;
  /** Name; the game hides enemy names. */
  n: string;
  /** Is a player. */
  p: boolean;
  /** Team id, see state.teams. */
  t: number;
  tr: Sample[];
  ev: [time: number, kind: LifeEvent][];
  /** Despawned (0) or came back (1). */
  sp_: [time: number, there: number][];
  /** Last time any event mentions it. */
  ls: number | null;
  /** Facing. */
  fc: [time: number, direction: Point][];
  /** Weapon set changes. */
  ws: [time: number, set: number][];
  /** Is a gadget: siege, a banner, a turret. */
  gad: boolean;
  /** Health in percent. */
  hp: [time: number, percent: number][];
  /** Barrier in percent. */
  br: [time: number, percent: number][];
  /** The player a summon belongs to. */
  own?: Agent;
  /** Boon or condition id -> when its stacks were up. */
  bf?: Record<string, [start: number, end: number][]>;

  // players only
  /** Elite specialisation id, 0 without one. */
  eid: number;
  /** Profession, '?' when unknown. */
  pr: Profession;
  /** Elite specialisation, or the profession without one. */
  sp: string;
  /** Account name, empty for enemies. */
  ac: string;
  /** Subgroup. */
  g: string;
  /** In the recorder's squad. */
  sq: boolean;
  /** Damage over the whole fight, pets included. */
  dmg: number;
  strips: number;
  cleanses: number;

  // added by prepCore()
  /** When it was despawned. */
  hid: [start: number, end: number][];
  downs: number;
  deaths: number;

  // added by analyze(); read state.analysis as well to follow a new commander
  /** Boon or condition id -> stacks per 250 ms. */
  bc?: Record<string, Uint8Array>;
  /** Squad only. Boon id -> share of the fight it was up. */
  up: Record<string, number>;
  /** Squad only. Average distance to the commander. */
  tagAvg?: number | null;

  // added by buildWeapons() and buildUses()
  wsets?: Map<number, WeaponSet>;
  wtl?: ({ t: number; set: number } & WeaponSet)[];
  /** Skill id -> when it was used. */
  uses?: Map<number, SkillUse[]>;

  // set while drawing a frame
  cur: { s: Sample; st: LifeState } | null;
  /** Position on the screen in 3D. */
  scr?: ScreenPoint | null;
  /** Its token on the screen, for hovering and clicking. */
  hb?: Box | null;
  /** A summon faces left. */
  _fl?: boolean;
  /** Screen x in the last 3D frame. */
  _p3?: number;
  /** Kind of summon, null for something else. */
  _mk?: string | null;
}

export type HitResult = keyof typeof RESULT_NAMES;

export interface Hit {
  t: number;
  /** What hit: a player, or their pet, summon or siege. */
  s: Agent;
  /** The player behind it, or `s` itself. */
  own: Agent;
  /** Who was hit. */
  d: Agent;
  /** Skill id. */
  sk: number;
  /** Damage. */
  v: number;
  /** Result, see RESULT_NAMES. */
  r: HitResult;
}

export interface Cast {
  t: number;
  s: Agent;
  sk: number;
  dur: number;
}

/** A cast animation ('a') or projectile ('m') aimed at someone. */
export interface Aim {
  t: number;
  s: Agent;
  d: Agent;
  sk: number;
  k: 'm' | 'a';
  own: Agent;
}

/** A boon stripped or a condition cleansed. */
export interface Removal {
  t: number;
  /** Who lost it. */
  v: Agent;
  by: Agent;
  /** Boon or condition id. */
  id: number;
  k: 'strip' | 'cleanse';
}

/** A ground effect. */
export interface GroundEffect {
  t: number;
  t1: number;
  x: number;
  y: number;
  h: number;
  r: number;
  own: Agent;
}

/** A squad marker placed or removed. */
export interface GroundMarker {
  t: number;
  i: number;
  x: number;
  y: number;
  h: number;
  rm: boolean;
}

export interface MissileSegment {
  t: number;
  /** Where it was aimed. */
  tx: number;
  ty: number;
  th: number;
  /** Where it was. */
  cx: number;
  cy: number;
  ch: number;
  spd: number;
}

/** A point on a projectile's path. 'x': the end was guessed, 'r': it returns to its owner. */
export type MissilePoint = [time: number, x: number, y: number, height: number, flag?: 'x' | 'r'];

export interface Missile {
  t0: number;
  t1: number;
  s: Agent;
  own: Agent;
  sk: number;
  hit: number;
  start: Point3 | null;
  end: Point3;
  segs: MissileSegment[];
  kf: MissilePoint[];
  /** The log has no removal event, so the end is a guess. */
  noRem: boolean;
  retDone?: boolean;
  returned?: boolean;
}

export interface ObjectiveStatus {
  t: number;
  id: number;
  team: number;
  type: number;
  map: number;
}

/** An objective changing hands. */
export interface Capture {
  t: number;
  id: number;
  from: number;
  to: number;
}

export type DefenseKind = 'evade' | 'dodge' | 'block' | 'invuln' | 'miss';

/** A dodge, block or other avoided hit. */
export interface Defense {
  a: Agent;
  k: DefenseKind;
  t0: number;
  t1: number;
  n: number;
  /** An evade that a logged dodge caused. */
  sub?: boolean;
}

export type AreaShape = 'circle' | 'dome' | 'wall' | 'cone' | 'ring';

/** The ground a skill covers. */
export interface AreaSpec {
  shape: AreaShape;
  r: number;
  /** Seconds. */
  dur: number;
  col: string;
  at: 'self' | 'front' | 'target';
  pulse?: boolean;
}

/** One use of such a skill. */
export interface Area extends AreaSpec {
  t0: number;
  t1: number;
  x: number;
  y: number;
  h: number;
  ang: number;
  own: Agent;
  sk: number;
}

/** What parse() returns. */
export interface ParsedFight {
  file?: string;
  mapid: number;
  dur: number;
  /** Who recorded the log. */
  pov: string;
  squadTeam: number;
  /** Team ids of the three servers. */
  wvw: { red: number; blue: number; green: number } | null;
  /** Unix time of the start, 0 when unknown. */
  serverTs: number;
  /** Skill id -> name. */
  skills: Record<string, string>;
  agents: Agent[];
  // all sorted by time
  hits: Hit[];
  casts: Cast[];
  aims: Aim[];
  rem: Removal[];
  fx: GroundEffect[];
  /** Condition damage. */
  cdmg: { t: number; own: Agent; v: number }[];
  /** Buffs a player gave themselves that are neither boon nor condition. */
  sba: { t: number; own: Agent; id: number }[];
  /** Commander tag on (1) or off (0). */
  cmd: [time: number, who: Agent, on: number][];
  gm: GroundMarker[];
  objStat: ObjectiveStatus[];
  missiles: Missile[];
}

export interface Fight extends ParsedFight {
  file: string;
  /** North and south are swapped, see fight/flip.ts. */
  flipped?: boolean;
  /** What a merged second log added. */
  merged?: string;
  /** Added by buildCaptures(). */
  caps: Capture[];
  /** Added by analyze(): who held the tag longest. */
  mainCmd?: Agent | null;
  mainCmdSquad?: boolean;
  /** When the first player shows up. */
  t0?: number;
  /** Added by buildAreas(). */
  areas?: Area[];
  /** Added by buildUses(). */
  minionsOf?: Map<Agent, Set<Agent>>;
  /** Added by defsNow(), rebuilt when the number of hits changes. */
  defs?: Defense[];
  _defsN?: number;
  /** The log has one fixed height for everyone, see snapZ(). */
  _flat?: boolean;
  _flatH?: number;
  _snapped?: number;
}

export interface Objective {
  id: number | null;
  /** Name. */
  n: string;
  /** Keep, Tower, Camp, Spawn, ... */
  k: string;
  x: number;
  y: number;
  h: number;
  /** Address of its icon. */
  marker: string | null;
  sec: number | null;
  markerImg?: Img;
}

/** An objective as the API and the offline list give it. */
export type RawObjective = [
  name: string,
  kind: string,
  x: number,
  y: number,
  z: number,
  id?: number | null,
  marker?: string | null,
  sector?: number | null,
];

export interface MapData {
  name: string;
  cont: number;
  floor: number;
  maxZ: number;
  /** Map rectangle in game units. */
  mr: [Point, Point];
  /** The same rectangle on the continent. */
  cr: [Point, Point];
  objs: RawObjective[];
  online: boolean;
  sectors?: Sector[] | null;
}

export interface Sector {
  id: number;
  name: string;
  bounds: Point[];
}

export interface MapInfo extends MapData {
  /** Continent units per game unit. */
  sx: number;
  sy: number;
  tiles: Map<string, Img>;
  rawObjs: RawObjective[];
}

/** Every building, rock and tree on a map: where it is in the shared buffers. */
export interface PropIndex {
  n: number;
  /** Always drawn. */
  al: Uint8Array;
  /** Index into PROPCAT. */
  cat: Uint8Array;
  /** Model id; copies share it. */
  fid: Uint32Array;
  ts: Uint32Array;
  tc: Uint32Array;
  /** Bounding spheres. */
  bs: Float32Array;
  /** Bounding boxes. */
  bb: Float32Array;
}

/** Map objects from the game files. */
export interface RealMap {
  mid: number;
  nv: number;
  ni: number;
  nA: number;
  /** Vertices. */
  P: Float32Array<ArrayBuffer>;
  /** Triangles in drawing order. */
  I: Uint32Array<ArrayBuffer>;
  note: string;
  /** Triangles as loaded. */
  Ib?: Uint32Array<ArrayBuffer>;
  Iout?: Uint32Array<ArrayBuffer> | null;
  /** Colour per vertex. */
  Cv?: Uint8Array<ArrayBuffer>;
  X?: PropIndex;
  grid?: PropGrid;
  /** Model ids hidden with Alt+click. */
  hidden: Set<number>;
  key?: string;
  ver?: number;
}

/** First index, number of indices. */
export type IndexRange = [start: number, count: number, distance?: number];

/** Runs of triangles per square of the map. */
export interface PropGrid {
  x0: number;
  y0: number;
  nx: number;
  ny: number;
  /** Largest object in each square. */
  cr: Float32Array;
  /** For objects that are always drawn (1) and the rest (0). */
  runs: Record<0 | 1, [cell: number, start: number, count: number, box: number[]][]>;
}

/** A skill fact from the GW2 API. */
export interface SkillFact {
  type: string;
  text?: string;
  value?: number | string;
  duration?: number;
  distance?: number;
  /** Boon or condition it gives. */
  status?: string;
  icon?: string;
  field_type?: string;
  [key: string]: unknown;
}

/** What the GW2 API says about a skill. */
export interface Skill {
  name: string;
  icon: string | null;
  img: Img | null;
  facts: SkillFact[];
  /** Cooldown in seconds. */
  cd: number | null;
  /** Weapon type. */
  wt: string | null;
  /** Weapon_1, Heal, Utility, ... */
  slot: string | null;
  desc: string;
  range: number | null;
  fromApi?: boolean;
  /** Stands in for a tome chapter, which the API does not list. */
  fake?: boolean;
}

/** A down ('d') or kill ('k') and who it is credited to. */
export interface ScoreEntry {
  t: number;
  k: 'd' | 'k';
  /** Who went down. */
  a: Agent;
  /** Their team. */
  vic: number;
  /** Team credited with it. */
  by: number | null;
  who?: Agent | null;
  sk?: number | null;
}

export interface SquadDown {
  t: number;
  a: Agent;
  stab: number;
  aegis: boolean;
  /** Distance to the commander. */
  tag: number | null;
}

/** Several enemies going down within a few seconds. */
export interface Spike {
  t0: number;
  t1: number;
  downs: number;
  deaths: number;
  dmg: number;
  top: [skill: number, damage: number][];
  first: Hit | undefined;
  /** Squad deaths in the same seconds. */
  lost: number;
  coh: number | null;
  tag: number | null;
}

/** A stretch of fighting. */
export interface Phase {
  n: number;
  t0: number;
  t1: number;
  /** Damage dealt and taken. */
  sd: number;
  ed: number;
  eDowns: number;
  eDeaths: number;
  sDowns: number;
  sDeaths: number;
  strips: number;
  cleanses: number;
  coh: number | null;
  tag: number | null;
}

export interface Analysis {
  // one value per second
  dps: Float64Array;
  edps: Float64Array;
  /** Average distance to the middle of the squad. */
  coh: (number | null)[];
  /** Average distance to the commander. */
  tagd: (number | null)[];
  secs: number;
  downs: SquadDown[];
  stabStrips: Removal[];
  spikes: Spike[];
  phases: Phase[];
}

export interface FightStats {
  file: string;
  map: number;
  dur: number;
  squad: number;
  enemies: number;
  kills: number;
  deaths: number;
  kdr: number;
  edowns: number;
  sdowns: number;
  dealt: number;
  taken: number;
  dps: number;
  strips: number;
  cleanses: number;
  stab: number | null;
  aegis: number | null;
  resist: number | null;
  nostab: number;
  coh: number | null;
  tag: number | null;
  spikes: number;
}

export type FeedFilter = 'all' | 'out' | 'in';
export type Tab = 'live' | 'squad' | 'boons' | 'spikes' | 'phases' | 'effects' | 'compare' | 'notes';
export type Graph = 'alive' | 'dps' | 'coh' | 'tag' | 'focus' | 'press';
export type CameraMode = 'free' | 'behind' | 'cmd';
/** Whose skill effects the map shows. */
export type Shots = 'all' | 'big' | 'sel' | 'party' | 'none';
export type FocusMode = 'off' | 'follow' | 'pin';
export type FacingMode = 'off' | 'arrows' | 'cone';
export type Dialog = 'help' | 'news' | 'models' | 'summary' | 'labels';

/** A bookmark on the timeline. */
export interface Note {
  t: number;
  text: string;
}

/** A log in the fight list. */
export interface EveningEntry {
  name: string;
  /** The file, for sharing and for opening it again. */
  ab: ArrayBuffer;
  when: Date;
  /** Read in the background, null until then. */
  st: EveningStats | { err: string } | null;
}

export type EveningStats = Pick<FightStats, 'map' | 'dur' | 'squad' | 'enemies' | 'kills' | 'deaths'>;
