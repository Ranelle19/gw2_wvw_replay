// Loads a second log for the Compare tab.
import { fightStats, withLog } from '../fight/stats.ts';
import { readLog } from './open.ts';
import { state } from '../state.ts';
import { alertBox, errorText } from '../toast.ts';

export async function compareWith(f: File) {
  try {
    alertBox('Reading ' + f.name + '…');
    state.compare = withLog(await readLog(f), fightStats);
    state.tab = 'compare';
  } catch (e) {
    alertBox('Could not read ' + f.name + ': ' + errorText(e));
  }
}
