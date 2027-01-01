// Shapes of the parsed log. core/evtc.js builds them; fight/ adds the fields marked below when it opens the log.
// Times are ms from the start of the fight.

/** A player, NPC, summon or gadget. */
export interface Agent {
  id: number;
  /** Name; the game hides enemy names. */
  n: string;
  /** Is a player. */
  p: boolean;
  /** Team id, see state.teams. */
  t: number;
  /** Positions: time, x, y, height. */
  tr: [time: number, x: number, y: number, height: number][];
  ev: [time: number, kind: 'up' | 'down' | 'dead'][];

  // players only
  /** Profession. */
  pr: keyof typeof import('./constants.js').PROF_COLORS;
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
  downs: number;
  deaths: number;

  // added by analyze(), squad only; read state.analysis as well to follow a new commander
  /** Boon id -> share of the fight it was up. */
  up?: Record<number, number>;
  /** Average distance to the commander. */
  tagAvg?: number | null;
}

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
  r: keyof typeof import('./constants.js').RESULT_NAMES;
}

export interface Cast {
  t: number;
  s: Agent;
  sk: number;
  dur: number;
}

/** An objective changing hands. */
export interface Capture {
  t: number;
  id: number;
  from: number;
  to: number;
}

export interface Fight {
  file: string;
  mapid: number;
  dur: number;
  squadTeam: number;
  agents: Agent[];
  /** Sorted by time. */
  hits: Hit[];
  /** Sorted by time. */
  casts: Cast[];
  objStat: { t: number; id: number; team: number }[];
  /** Added by buildCaptures(). */
  caps: Capture[];
}

export interface Objective {
  id: number | null;
  /** Name. */
  n: string;
  /** Keep, Tower, Camp, Spawn, ... */
  k: string;
}

/** What the GW2 API says about a skill. */
export interface Skill {
  name: string;
  icon: string | null;
  /** Stands in for a tome chapter, which the API does not list. */
  fake?: boolean;
}

export type FeedFilter = 'all' | 'out' | 'in';
