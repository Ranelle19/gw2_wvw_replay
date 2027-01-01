// Links to prefilled GitHub issues. Nothing is sent until the person submits it on GitHub.
import type { ParentProps } from 'solid-js';
import { frameTime } from '../clock.ts';
import { eveningIndex } from '../logs/evening.ts';
import { mapLabel } from '../map/map-info.ts';
import { state } from '../state.ts';
import { fmt } from '../util/format.ts';

const APP_VERSION = '2026-12-08';
export const REPO = 'https://github.com/Ranelle19/gw2_wvw_replay';

type Kind = 'bug' | 'idea';

function reportURL(kind: Kind, message?: string) {
  const bug = kind === 'bug';
  const lines = [
    ...(bug
      ? ['**What happened?**', '', '', '**What did you expect?**', '', '', '---']
      : ['**Your idea**', '', '', '---']),
    'Version: ' + APP_VERSION,
    'Opened from: ' + (location.protocol === 'file:' ? 'file on disk' : location.host + location.pathname),
    'Browser: ' + navigator.userAgent,
  ];
  const { fight, evening, view3d } = state;
  if (fight) {
    lines.push(
      `Log: ${fight.file} · ${mapLabel(fight.mapid)} (map ${fight.mapid}) · ${fmt(fight.dur)} · ${state.players.length} players`,
      `View: ${view3d ? '3D' : '2D'} at ${fmt(frameTime())}` +
        (evening.length > 1 ? ` · fight ${Math.max(1, eveningIndex() + 1)} of ${evening.length}` : ''),
    );
  } else lines.push('Log: none open');
  if (message) lines.push('Message: ' + message);
  const query = new URLSearchParams({ title: bug ? '[Bug] ' : '[Idea] ', body: lines.join('\n') });
  return `${REPO}/issues/new?${query}`;
}

export function ReportLink(props: ParentProps<{ kind: Kind; message?: string }>) {
  return (
    <a href={reportURL(props.kind, props.message)} target="_blank" rel="noopener">
      {props.children}
    </a>
  );
}
