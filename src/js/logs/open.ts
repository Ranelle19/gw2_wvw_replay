// Opens a log or replay file.
import { flush } from 'solid-js';
import { readReplay } from '../core/replay-file.ts';
import { prep } from '../fight/fight.ts';
import { flipRaw } from '../fight/flip.ts';
import { loadNotes } from '../fight/notes.ts';
import { loadClassIcons, loadSkills } from '../fight/skills.ts';
import { loadMap } from '../map/map-info.ts';
import { loadRealBld } from '../map/real-map.ts';
import { fit } from '../render/camera2d.ts';
import { draw } from '../render/draw.ts';
import { c3 } from '../render3d/camera3d.ts';
import { GL } from '../render3d/gl.ts';
import { state } from '../state.ts';
import { alertBox, errorText } from '../toast.ts';
import type { EveningEntry, Fight } from '../types.ts';

/** File types the viewer reads. */
export const LOG_TYPES = '.zevtc,.evtc,.zip,.gz,.json';

/** Lets the page update before slow work starts. */
export const pause = (ms = 0) => new Promise<void>(resolve => setTimeout(resolve, ms));

export function showErr(message: string) {
  state.error = message;
  if (state.fight) alertBox(message);
}

/** Opens a file and returns whether that worked. If it cannot be read, the open fight stays. */
export async function openFile(f: File, entry?: EveningEntry): Promise<boolean> {
  state.error = '';
  state.status = 'Reading ' + f.name + '…';
  let fight: Fight;
  let raw: ArrayBuffer;
  try {
    state.playing = false;
    const ab = await f.arrayBuffer();
    raw = ab.slice(0);
    state.status = 'Loading ' + f.name + '…';
    await pause(20);
    const parsed = await readReplay(ab);
    fight = Object.assign(parsed, { file: parsed.file || f.name, caps: [] });
    if (!fight.agents.some(a => a.p)) throw new Error('No player positions in this log');
  } catch (e) {
    showErr(`Could not read ${f.name}: ${errorText(e)}${state.fight ? ' · the fight that was open stays open.' : ''}`);
    state.status = '';
    return false;
  }
  try {
    const gen = ++state.loadId;
    state.fight = fight;
    state.lastLog = { name: f.name, ab: raw };
    state.compare = null;
    state.spotlight = new Set();
    c3.init = false;
    state.view3d = false;
    GL.imported = null;
    GL.tex = null;
    GL.texState = 'none';
    GL.texSrc = null;
    state.tour = null;
    state.manualCommander = null;
    state.agents = fight.agents;
    state.selected = null;
    state.time = 0;
    state.map = null;
    state.objectives = [];
    state.flipped = true;
    flipRaw(fight);
    state.skills = {};
    prep();
    loadNotes();
    state.tab = 'live';
    state.startScreen = false;
    state.folderOpen = false;
    state.time = fight.t0 = Math.max(0, Math.min(...state.players.map(a => a.tr[0][0])));
    // the view is fitted to the space the panels leave
    flush();
    fit();
    draw();
    loadMap(fight.mapid, gen);
    loadSkills();
    loadClassIcons();
    loadRealBld(fight.mapid, gen);
    state.openFight = entry || state.evening.find(x => x.name === f.name && x.ab.byteLength === raw.byteLength) || null;
    state.status = '';
    return true;
  } catch (e) {
    showErr('Could not show this log: ' + errorText(e));
    state.status = '';
    return false;
  }
}

/** Reads a log without opening it. */
export async function readLog(f: { name: string; arrayBuffer(): Promise<ArrayBuffer> }): Promise<Fight> {
  return Object.assign(await readReplay(await f.arrayBuffer()), { file: f.name, caps: [] });
}
