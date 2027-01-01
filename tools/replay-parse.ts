#!/usr/bin/env node
// Usage: node tools/replay-parse.ts fight.zevtc fight.replay.json.gz
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { parse } from '../src/js/core/evtc.ts';
import { encodeReplay } from '../src/js/core/replay-file.ts';
import { unzip } from '../src/js/core/unzip.ts';
const [src, dst] = process.argv.slice(2);
if (!src || !dst) {
  console.error('usage: replay-parse <log.zevtc> <out.replay.json.gz>');
  process.exit(2);
}
try {
  const b = fs.readFileSync(src);
  const D = parse(await unzip(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)));
  if (!D.agents.some(a => a.p)) throw new Error('No player positions in this log');
  const out = zlib.gzipSync(JSON.stringify(encodeReplay(D, path.basename(src))), { level: 9 });
  // renamed into place so a reader never sees half a file
  fs.writeFileSync(dst + '.tmp', out);
  fs.renameSync(dst + '.tmp', dst);
} catch (e) {
  console.error(`could not parse ${src}: ${e instanceof Error ? e.message : e}`);
  process.exit(1);
}
