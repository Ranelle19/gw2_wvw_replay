// Offline fallback for Seared Borderlands (map 1651), used when the GW2 API cannot be reached.

// Offline fallback for Seared Borderlands (map 1651), used if the GW2 API can't be reached
import type { MapData } from '../types.ts';

export const FALLBACK: Record<number, Omit<MapData, 'online'> | undefined> = {
  1651: {
    name: 'Seared Borderlands',
    cont: 2,
    floor: 3,
    maxZ: 6,
    mr: [
      [-30720, -43008],
      [30720, 43008],
    ],
    cr: [
      [5630, 11518],
      [8190, 15102],
    ],
    objs: [
      ['Titanpaw', 'Camp', 6914.78, 11868.4, -3676.89, 39],
      ['Cragtop', 'Tower', 7515.42, 12670.3, -4839.9, 40],
      ['Sunnyhill', 'Tower', 6276.77, 12718.2, -3758.65, 38],
      ['Garrison', 'Keep', 6888.59, 13070.9, -2800.76, 37],
      ['Faithleap', 'Camp', 6043.87, 12835.7, -46.16, 52],
      ['Foghaven', 'Camp', 7857.45, 12808.3, -1533.33, 51],
      ['Shadaran Hills', 'Keep', 8084.25, 13520.7, -3107.91, 32],
      ['Dreadfall Bay', 'Keep', 5867.06, 13596.6, -300.69, 33],
      ['Bluebriar', 'Tower', 6520.89, 13979, -1892.9, 35],
      ['Redlake', 'Tower', 7413.05, 14049.9, -1821.91, 36],
      ["Hero's Lodge", 'Camp', 6915.25, 14673.2, -307.1, 34],
      ['Bluevale Refuge', 'Camp', 6094.29, 14097.1, -687.91, 53],
      ['Redwater Lowlands', 'Camp', 7847.75, 14142.9, -10.36, 50],
      ['Temple of the Fallen', 'Ruins', 6897.13, 13979.5, -1168, 62],
      ["Norfolk's Hollow", 'Ruins', 6593, 13714.7, -0.65, 63],
      ["Patrick's Ascent", 'Ruins', 7194.27, 13752.1, -2742, 66],
      ["Gertzz's Estate", 'Ruins', 6691.21, 13343.1, -393, 64],
      ["Cohen's Overlook", 'Ruins', 7159.09, 13397, -711, 65],
    ],
  },
};
