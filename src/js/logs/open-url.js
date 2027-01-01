// Opens a fight from the page address or from data saved in the page.
import { openFile } from './open.js';
import { openEmbedded } from './share.js';
import { jump } from '../playback/player.js';
import { state } from '../state.js';
import { query } from '../ui/environment.js';
import { showErr } from '../ui/report.js';
import { $ } from '../util/dom.js';

// ?replay=<url of a parsed replay (.json / .json.gz)> or ?log=<url of a .zevtc>, optional &name=<file name> &t=<seconds>
async function openFromURL() {
  const u = query.get('replay') || query.get('log');
  if (!u) return;
  let url;
  try {
    url = new URL(u, location.href);
  } catch (e) {
    showErr('That replay link is not valid.');
    return;
  }
  $('#status').textContent = 'Downloading the fight…';
  try {
    const r = await fetch(url.href, { credentials: 'omit' });
    if (!r.ok) throw new Error('the server answered ' + r.status);
    const ab = await r.arrayBuffer();
    const name = query.get('name') || decodeURIComponent(url.pathname.split('/').pop() || 'fight') || 'fight';
    const ok = await openFile(new File([ab], name));
    if (ok && query.get('t')) {
      const t = +query.get('t') * 1000;
      if (t > 0 && state.fight) jump(Math.min(t, state.fight.dur));
    }
  } catch (e) {
    showErr(
      'Could not load the fight from ' +
        url.host +
        ': ' +
        (e.message || e) +
        (e instanceof TypeError ? ' (the other site may not allow this page to download it)' : ''),
    );
    $('#status').textContent = '';
  }
}

export function initOpenUrl() {
  if (window.__EMBED) setTimeout(openEmbedded, 60);
  else if (query.get('replay') || query.get('log')) setTimeout(openFromURL, 60);
}
