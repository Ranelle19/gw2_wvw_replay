// Opens a fight from the page address or from data saved in the page.
import { query } from '../environment.ts';
import { openFile, showErr } from './open.ts';
import { openEmbedded } from './share.ts';
import { jump } from '../playback/player.ts';
import { state } from '../state.ts';
import { errorText } from '../toast.ts';

// ?replay=<url of a parsed replay (.json / .json.gz)> or ?log=<url of a .zevtc>, optional &name=<file name> &t=<seconds>
const address = query.get('replay') || query.get('log');

async function openFromURL(address: string) {
  let url: URL;
  try {
    url = new URL(address, location.href);
  } catch {
    showErr('That replay link is not valid.');
    return;
  }
  state.status = 'Downloading the fight…';
  try {
    const r = await fetch(url.href, { credentials: 'omit' });
    if (!r.ok) throw new Error('the server answered ' + r.status);
    const ab = await r.arrayBuffer();
    const name = query.get('name') || decodeURIComponent(url.pathname.split('/').pop() || 'fight');
    const ok = await openFile(new File([ab], name));
    const t = Number(query.get('t')) * 1000;
    if (ok && t > 0 && state.fight) jump(Math.min(t, state.fight.dur));
  } catch (e) {
    showErr(
      `Could not load the fight from ${url.host}: ${errorText(e)}${e instanceof TypeError ? ' (the other site may not allow this page to download it)' : ''}`,
    );
    state.status = '';
  }
}

export function openLinked() {
  if (window.__EMBED) setTimeout(openEmbedded, 60);
  else if (address) setTimeout(() => openFromURL(address), 60);
}
