// Mirrors a fight north/south. The log and the map image use opposite y axes.
import { analyze } from './analysis.ts';
import { buildHeat } from './fight.ts';
import { setObjs } from '../map/map-info.ts';
import { fit } from '../render/camera2d.ts';
import { draw } from '../render/draw.ts';
import { buildTerrain } from '../render3d/terrain.ts';
import { state } from '../state.ts';
import type { Fight } from '../types.ts';

// arcdps y runs the opposite way to the map: mirror north/south on every positional value of a log
export function flipRaw(Dx: Fight) {
  for (const a of Dx.agents) {
    for (const s of a.tr) s[2] = -s[2];
    if (a.fc) for (const f of a.fc) f[1] = [f[1][0], -f[1][1]];
  }
  for (const m of Dx.missiles) {
    for (const g of m.segs) {
      g.ty = -g.ty;
      g.cy = -g.cy;
    }
    for (const k of m.kf) k[2] = -k[2];
    if (m.end) m.end[1] = -m.end[1];
  }
  for (const f of Dx.fx) f.y = -f.y;
  for (const g of Dx.gm) g.y = -g.y;
  Dx.flipped = !Dx.flipped;
}

export function doFlip() {
  state.flipped = !state.flipped;
  flipRaw(state.fight!);
  buildTerrain();
  if (state.map) setObjs(state.map.rawObjs);
  buildHeat();
  analyze();
  fit();
  draw();
}
