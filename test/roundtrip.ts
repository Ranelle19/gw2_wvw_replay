// Usage: node test/roundtrip.ts <log or folder>...
// Every log must survive parse -> file -> parse, apart from the rounding described in src/js/core/FORMAT.md.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { parse } from '../src/js/core/evtc.ts';
import { encodeReplay, readReplay } from '../src/js/core/replay-file.ts';
import { unzip } from '../src/js/core/unzip.ts';
import type { ParsedFight } from '../src/js/types.ts';

const files = process.argv
  .slice(2)
  .flatMap(p =>
    fs.statSync(p).isDirectory()
      ? fs.readdirSync(p, { recursive: true, encoding: 'utf8' }).map(f => path.join(p, f))
      : [p],
  )
  .filter(f => /\.z?evtc$/i.test(f));
const ab = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer;

/** Throws where the two differ. */
function same(A: ParsedFight, B: ParsedFight) {
  const ia = new Map<unknown, number>(A.agents.map((x, i) => [x, i]));
  const ib = new Map<unknown, number>(B.agents.map((x, i) => [x, i]));
  const walk = (a: unknown, b: unknown, at: string, tol: number) => {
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
    const before = a as Record<string, unknown>;
    const after = b as Record<string, unknown>;
    const ka = Object.keys(before).filter(k => before[k] !== undefined);
    const kb = Object.keys(after).filter(k => after[k] !== undefined);
    if (ka.length !== kb.length) throw new Error(`${at}: fields ${ka} became ${kb}`);
    for (const k of ka) {
      walk(
        before[k],
        after[k],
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

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

let bad = 0;
let raw = 0;
let small = 0;
let n = 0;
for (const f of files) {
  const b = fs.readFileSync(f);
  let D: ParsedFight;
  try {
    D = parse(await unzip(ab(b)));
  } catch (e) {
    console.log('unreadable', path.basename(f), message(e));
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
    console.log('FAIL', path.basename(f), message(e));
  }
}
console.log(`${n} ok, ${bad} failed, ${((100 * small) / raw).toFixed(1)}% of the original size`);
if (bad || !n) process.exit(1);
