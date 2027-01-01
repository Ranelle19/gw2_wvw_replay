// Lowers the drawing quality when playback stutters.
import { setFocus } from './focus.js';
import { opt } from '../state.js';
import { alertBox } from '../ui/alert.js';
import { $ } from '../util/dom.js';

let qCap = 3;

let qStep = 0;

let qSlow = 0;

let qEma = 16;

export const QDPR = () => Math.min(devicePixelRatio || 1, qCap);

// big fights: if playback keeps stuttering, draw at a lower resolution first, then drop the extras
export function perfTick(dt) {
  if (opt.autoq === false || qStep >= 4 || dt <= 0 || dt > 500) return;
  qEma = qEma * 0.92 + dt * 0.08;
  if (qEma > 42) qSlow++;
  else qSlow = Math.max(0, qSlow - 2);
  if (qSlow < 120) return;
  qSlow = 0;
  qEma = 20;
  const hi = (devicePixelRatio || 1) > 1.01;
  if (qStep === 0 && hi && qCap > 1.5) {
    qCap = 1.5;
    qStep = 1;
  } else if (qStep <= 1 && hi && qCap > 1) {
    qCap = 1;
    qStep = 2;
  } else if (qStep < 3 && (!opt.focus || opt.focus === 'off')) {
    qStep = 3;
    setFocus('follow', true);
    alertBox('Big fight: turned on the fight focus, so only the area around your squad is drawn (F to turn off).');
    return;
  } else {
    qStep = 4;
    opt.npcs = false;
    opt.trails = false;
    opt.misses = false;
    if ($('#shots').value === 'all') $('#shots').value = 'big';
    for (const k of ['npcs', 'trails', 'misses']) {
      const b = document.querySelector(`input[data-t="${k}"]`);
      if (b) b.checked = false;
    }
  }
  alertBox(
    qStep < 3
      ? 'Big fight: drawing at a lower resolution to keep playback smooth.'
      : 'Big fight: hid NPCs, trails and misses and showed only big effects to keep playback smooth. You can turn them back on in Layers.',
  );
}
