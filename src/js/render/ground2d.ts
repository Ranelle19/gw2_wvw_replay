// 2D ground: map tiles and height colours.
import { corsImg, imgOf } from '../fight/skills.ts';
import { c2g, g2c } from '../map/map-info.ts';
import { rec } from '../playback/recorder.ts';
import { S2W, W2S, cam } from './camera2d.ts';
import { ctx } from './canvas.ts';
import { draw } from './draw.ts';
import { opt, state } from '../state.ts';

export const hcol = (h: number) => {
  const f = Math.max(0, Math.min(1, (h - state.minHeight) / (state.maxHeight - state.minHeight || 1)));
  return `hsl(${230 - 200 * f} 75% ${40 + 20 * f}%)`;
};

export function drawTiles(W: number, H: number) {
  if (!state.map || !state.map.online || !opt.map) return false;
  const cpp = state.map.sx / cam.z;
  let z = Math.round(state.map.maxZ - Math.log2(Math.max(cpp, 1e-6)));
  z = Math.max(1, Math.min(state.map.maxZ, z));
  const S = 256 * 2 ** (state.map.maxZ - z);
  const [ax, ay] = g2c(...S2W(0, 0));
  const [bx, by] = g2c(...S2W(W, H));
  const X0 = Math.max(Math.min(ax, bx), state.map.cr[0][0]);
  const X1 = Math.min(Math.max(ax, bx), state.map.cr[1][0]);
  const Y0 = Math.max(Math.min(ay, by), state.map.cr[0][1]);
  const Y1 = Math.min(Math.max(ay, by), state.map.cr[1][1]);
  if (X1 <= X0 || Y1 <= Y0) return false;
  let n = 0;
  for (let tx_ = Math.floor(X0 / S); tx_ * S < X1 && n < 120; tx_++) {
    for (let ty = Math.floor(Y0 / S); ty * S < Y1 && n < 120; ty++, n++) {
      const key = z + '/' + tx_ + '/' + ty;
      let im = state.map.tiles.get(key);
      if (!im) {
        im = corsImg(`https://tiles.guildwars2.com/${state.map.cont}/${state.map.floor}/${key}.jpg`, () => {
          if (!state.playing) draw();
        });
        state.map.tiles.set(key, im);
      }
      const img = imgOf(im);
      if (!img) continue;
      if (im.tainting) {
        if (rec) continue;
        state.canvasTainted = true;
      }
      const [p, q] = W2S(...c2g(tx_ * S, ty * S));
      const [r, s] = W2S(...c2g((tx_ + 1) * S, (ty + 1) * S));
      ctx.drawImage(img, Math.min(p, r), Math.min(q, s), Math.abs(r - p) + 0.5, Math.abs(s - q) + 0.5);
    }
  }
  return true;
}
