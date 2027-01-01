// Map rectangle, objectives and sectors from the GW2 API.
import { MAPNAMES } from '../constants.ts';
import { corsImg } from '../fight/skills.ts';
import { FALLBACK } from './fallback-map.ts';
import { packFor } from './map-packs.ts';
import { mapByName } from './real-map.ts';
import { draw } from '../render/draw.ts';
import { glBuildTexture, updMapNote } from '../render3d/gl.ts';
import { state } from '../state.ts';
import type { MapData, Objective, Point, RawObjective } from '../types.ts';

interface ApiObjective {
  id: string;
  name: string;
  type: string;
  map_id: number;
  coord?: [number, number, number];
  marker?: string;
  sector_id?: number;
}

function setMI(m: MapData) {
  state.map = {
    ...m,
    sx: (m.cr[1][0] - m.cr[0][0]) / (m.mr[1][0] - m.mr[0][0]),
    sy: (m.cr[1][1] - m.cr[0][1]) / (m.mr[1][1] - m.mr[0][1]),
    tiles: new Map(),
    rawObjs: m.objs,
  };
  setObjs(m.objs);
}

// game (as stored) -> continent coordinates and back
const yBase = () => (state.flipped ? -state.map!.mr[1][1] : state.map!.mr[0][1]);

export const g2c = (x: number, y: number): Point => [
  state.map!.cr[0][0] + (x - state.map!.mr[0][0]) * state.map!.sx,
  state.map!.cr[0][1] + (y - yBase()) * state.map!.sy,
];

export const c2g = (X: number, Y: number): Point => [
  state.map!.mr[0][0] + (X - state.map!.cr[0][0]) / state.map!.sx,
  yBase() + (Y - state.map!.cr[0][1]) / state.map!.sy,
];

export function setObjs(raw: RawObjective[]) {
  state.map!.rawObjs = raw;
  state.objectives = (raw || []).map(([n, k, X, Y, Z, id, marker, sec]) => {
    const [x, y] = c2g(X, Y);
    const o: Objective = { n, k, x, y, h: -Z, id: id ?? null, marker: marker || null, sec: sec ?? null };
    if (marker) {
      o.markerImg = corsImg(marker, () => {
        if (!state.playing) draw();
      });
    }
    return o;
  });
}

export async function loadMap(id: number, gen = state.loadId) {
  const stale = () => gen !== state.loadId;
  try {
    const m = await (await fetch('https://api.guildwars2.com/v2/maps/' + id + '?lang=en')).json();
    if (stale()) return;
    if (!m.map_rect) throw 0;
    let maxZ = 7;
    try {
      maxZ = (await (await fetch('https://api.guildwars2.com/v2/continents/' + m.continent_id)).json()).max_zoom ?? 7;
    } catch (e) {}
    let ob: RawObjective[] = [];
    try {
      ob = (await (await fetch('https://api.guildwars2.com/v2/wvw/objectives?lang=en&ids=all')).json())
        .filter((o: ApiObjective) => o.map_id === id && o.coord)
        .map((o: ApiObjective) => [
          o.name,
          o.type,
          ...o.coord!,
          +String(o.id).split('-')[1],
          o.marker || null,
          o.sector_id ?? null,
        ]);
    } catch (e) {}
    let sectors = null;
    try {
      if (m.region_id != null) {
        const sj = await (
          await fetch(
            `https://api.guildwars2.com/v2/continents/${m.continent_id}/floors/${m.default_floor}/regions/${m.region_id}/maps/${id}/sectors?lang=en&ids=all`,
          )
        ).json();
        if (Array.isArray(sj)) {
          sectors = sj
            .filter(x => Array.isArray(x.bounds) && x.bounds.length > 2)
            .map(x => ({ id: x.id, name: x.name, bounds: x.bounds }));
        }
      }
    } catch (e) {}
    if (stale()) return;
    setMI({
      name: m.name.trim(),
      cont: m.continent_id,
      floor: m.default_floor,
      maxZ,
      mr: m.map_rect,
      cr: m.continent_rect,
      objs: ob,
      online: true,
      sectors,
    });
    mapByName(id, m.name);
  } catch (e) {
    if (stale()) return;
    const f = FALLBACK[id];
    if (f) setMI({ ...f, online: false });
  }
  if (stale()) return;
  {
    const pk = packFor(id);
    const pic = pk
      ? 'map picture and 3D map from the built-in map pack'
      : state.map && state.map.online
        ? 'map image from the GW2 API'
        : 'the map image needs an internet connection';
    state.mapNote = state.map
      ? `${state.map.name} (map ${id}). ${state.map.online ? 'Objectives from the GW2 API' : 'Offline: objectives from the built-in list'}; ${pic}.`
      : pk
        ? `${pk.name} (map ${id}). Offline: ${pic}; no objective data.`
        : `Map ${id}: no map data (offline and not in the built-in list). Grid only.`;
  }
  glBuildTexture();
  updMapNote();
  draw();
}

export const mapLabel = (id: number) => MAPNAMES[id] || packFor(id)?.name || 'Map ' + id;
