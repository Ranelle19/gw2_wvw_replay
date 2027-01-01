// Notes and bookmarks, saved in the browser for each log file.
import { draw } from '../render/draw.ts';
import { state } from '../state.ts';
import type { Note } from '../types.ts';
import { readJSON, saveJSON } from '../util/settings.ts';

const key = () => `gw2replay-notes:${state.fight!.file}:${state.fight!.dur}`;

export function loadNotes() {
  state.notes = readJSON<Note[]>(key(), []);
}

function setNotes(notes: Note[]) {
  state.notes = notes.sort((a, b) => a.t - b.t);
  saveJSON(key(), state.notes);
  draw();
}

export const addNotes = (notes: Note[]) => setNotes([...state.notes, ...notes]);

/** Adds one at the current time. */
export const addNote = (text: string) => addNotes([{ t: Math.round(state.time), text }]);

export const removeNote = (note: Note) => setNotes(state.notes.filter(n => n !== note));
