// The map data files in maps/ and which map ids use them.
import type { Box } from '../types.ts';

// map packs: the real ground (height grid from the map's file in Gw2.dat) and a top-down picture of the map, picked by the log's map id.
// Ground grids: 'GW2H', file id, columns, rows, x0, y0, dx, dy, then int16 heights; rows go from north to south (y0 = north edge, in the replay's flipped y).
// props: buildings, walls, gates, rocks and trees: each model once (simplified), plus where the map places it.
// 'GWP1', models (vertex count, triangle count, min xyz, step xyz, uint16 positions, uint16 triangles), then per placement: model, "always draw" flag, position, rotation, scale.
export interface MapPack {
  ids: number[];
  name: string;
  fid: number;
  rect: Box;
  ground: string;
  img: string;
  props: string;
}

export const MAPPACK: Record<string, MapPack> = {
  seared: {
    ids: [1651, 1652, 1654],
    name: 'Seared Borderlands',
    fid: 3839724,
    rect: [-30720, -43008, 30720, 43008],
    ground: 'maps/seared-ground.bin.gz',
    img: 'maps/seared.jpg',
    props: 'maps/seared-props.bin.gz',
  },
  desert: {
    ids: [1099, 1102, 1143],
    name: 'Desert Borderlands',
    fid: 2112733,
    rect: [-36864, -36864, 36864, 36864],
    ground: 'maps/desert-ground.bin.gz',
    img: 'maps/desert.jpg',
    props: 'maps/desert-props.bin.gz',
  },
  alpine: {
    ids: [95, 96],
    name: 'Alpine Borderlands',
    fid: 1918037,
    rect: [-30720, -43008, 30720, 43008],
    ground: 'maps/alpine-ground.bin.gz',
    img: 'maps/alpine.jpg',
    props: 'maps/alpine-props.bin.gz',
  },
  eotm: {
    ids: [968],
    name: 'Edge of the Mists',
    fid: 736241,
    rect: [-36864, -36864, 36864, 36864],
    ground: 'maps/eotm-ground.bin.gz',
    img: 'maps/eotm.jpg',
    props: 'maps/eotm-props.bin.gz',
  },
  eb: {
    ids: [38, 899],
    name: 'Eternal Battlegrounds',
    fid: 2263889,
    rect: [-36864, -36864, 36864, 36864],
    ground: 'maps/eb-ground.bin.gz',
    img: 'maps/eb.jpg',
    props: 'maps/eb-props.bin.gz',
  },
};

// map ids can change when ArenaNet rotates the borderlands; unknown ids are matched by the map's name from the API
export const MAPALIAS: Record<number, string | undefined> = {};

export const packByName = (n: string) => {
  n = String(n || '').toLowerCase();
  return n.includes('seared')
    ? 'seared'
    : n.includes('alpine')
      ? 'alpine'
      : n.includes('desert')
        ? 'desert'
        : n.includes('eternal') || n.includes('obsidian')
          ? 'eb'
          : n.includes('edge of the mists')
            ? 'eotm'
            : null;
};

export const packKey = (id: number) => MAPALIAS[id] || Object.keys(MAPPACK).find(k => MAPPACK[k].ids.includes(id));

export const packFor = (id: number) => {
  const k = packKey(id);
  return k ? MAPPACK[k] : undefined;
};

// map packs are gzipped; if a web server already unpacked them (Content-Encoding: gzip), use the bytes as they are
export async function gunzipIf(bin: Uint8Array<ArrayBuffer>) {
  if (bin[0] === 0x1f && bin[1] === 0x8b) {
    return new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  return bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength);
}
