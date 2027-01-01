// Usage: node test/roundtrip.mjs <log or folder>...
// Every log must survive parse -> file -> parse, apart from the rounding described in src/js/core/FORMAT.md.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { parse } from '../src/js/core/evtc.js';
import { encodeReplay, readReplay } from '../src/js/core/replay-file.js';
import { unzip } from '../src/js/core/unzip.js';
const files = process.argv
  .slice(2)
  .flatMap(p => (fs.statSync(p).isDirectory() ? fs.readdirSync(p, { recursive: true }).map(f => path.join(p, f)) : [p]))
  .filter(f => /\.z?evtc$/i.test(f));
const ab = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);

function same(A, B) {
  const ia = new Map(A.agents.map((x, i) => [x, i]));
  const ib = new Map(B.agents.map((x, i) => [x, i]));
  const walk = (a, b, at, tol) => {
    if (typeof a === 'number' && typeof b === 'number') {
      if (Math.abs(a - b) <= tol || Object.is(a, b)) return;
      throw new Error(`${at}: ${a} became ${b}`);
    }
    if (a === null || typeof a !== 'object' || b === null || typeof b !== 'object') {
      if (a === b) return;
      throw new Error(`${at}: ${a} became ${b}`);
    }
    if (ia.has(a) && !/^\.agents\.\d+$/.test(at)) {
      if (ia.get(a) !== ib.get(b)) throw new Error(`${at}: points at another agent`);
      return;
    }
    const ka = Object.keys(a).filter(k => a[k] !== undefined);
    const kb = Object.keys(b).filter(k => b[k] !== undefined);
    if (ka.length !== kb.length) throw new Error(`${at}: fields ${ka} became ${kb}`);
    for (const k of ka) {
      walk(
        a[k],
        b[k],
        at + '.' + k,
        /\.fc\.\d+\.1$/.test(at)
          ? 0.00501
          : /\.(tr\.\d+|fx\.\d+|gm\.\d+)$/.test(at) && k !== 't' && k !== '0'
            ? 0.501
            : (/\.missiles\.\d+$/.test(at) && k === 't1') || /\.kf\.\d+$/.test(at) || /\.end$/.test(at)
              ? 1e-6
              : 1e-9,
      );
    }
  };
  for (const g of A.gm) if (g.rm) g.x = g.y = g.h = 0; // no position once removed
  walk(A, B, '', 0);
}
let bad = 0;
let raw = 0;
let small = 0;
let n = 0;
for (const f of files) {
  const b = fs.readFileSync(f);
  let D;
  try {
    D = parse(await unzip(ab(b)));
  } catch (e) {
    console.log('unreadable', path.basename(f), e.message);
    continue;
  }
  try {
    const z = zlib.gzipSync(JSON.stringify(encodeReplay(D)), { level: 9 });
    same(D, await readReplay(ab(z)));
    n++;
    raw += b.length;
    small += z.length;
  } catch (e) {
    bad++;
    console.log('FAIL', path.basename(f), e.message);
  }
}
console.log(`${n} ok, ${bad} failed, ${((100 * small) / raw).toFixed(1)}% of the original size`);
if (bad || !n) process.exit(1);
