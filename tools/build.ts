#!/usr/bin/env node
// Builds the site from src/ into dist/:
//   index.html           the app; loads maps/ when it opens a log
//   maps/                copied as they are
//   gw2-wvw-replay.html  the app with every map inside, works offline as a single file
// With --serve it rebuilds on every change and serves dist/ on http://localhost:8000.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformAsync } from '@solidjs/compiler';
import * as esbuild from 'esbuild';
import { MAPPACK } from '../src/js/map/map-packs.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const src = path.join(root, 'src');
const dist = path.join(root, 'dist');
const dev = process.argv.includes('--serve');

// compiles the JSX in .tsx files; esbuild then strips the types
const solid: esbuild.Plugin = {
  name: 'solid',
  setup(build) {
    build.onLoad({ filter: /\.tsx$/ }, async ({ path: file }) => {
      const source = await fs.promises.readFile(file, 'utf8');
      const { code } = await transformAsync(source, { filename: file, root, dev });
      return { contents: code, loader: 'ts' };
    });
  },
};

async function bundle(entry: string) {
  const r = await esbuild.build({
    entryPoints: [path.join(src, entry)],
    bundle: true,
    minify: true,
    write: false,
    charset: 'utf8',
    format: 'iife',
    target: 'es2022',
    logLevel: 'warning',
    plugins: [solid],
    // Solid's development build explains mistakes in the browser console
    conditions: [dev ? 'development' : 'production', 'module'],
  });
  return r.outputFiles[0].text.trim();
}

function fill(page: string, slot: string, text: string) {
  const mark = `<!-- build: ${slot} -->`;
  if (!page.includes(mark)) throw new Error('src/index.html has no ' + mark);
  return page.replace(mark, () => text);
}

// the same tag assetTag() in src/js/map/assets.ts writes for shared replays
const mapTag = (file: string) =>
  `<script type="text/plain" data-asset="${file}">${fs.readFileSync(path.join(root, file), 'base64')}</script>`;

async function build() {
  const [css, js] = await Promise.all([bundle('css/index.css'), bundle('js/main.tsx')]);
  // an inline script ends at the first closing tag, and "<!--" changes how the rest is read
  if (/<\/script|<!--/i.test(js)) throw new Error('The bundle must not contain "</script" or "<!--"');
  let page = fs.readFileSync(path.join(src, 'index.html'), 'utf8').trimEnd();
  page = fill(page, 'css', `<style>${css}</style>`);
  page = fill(page, 'app', `<script id="app">${js}</script>`);

  const files = Object.values(MAPPACK).flatMap(m => [m.ground, m.img, m.props]);
  fs.mkdirSync(path.join(dist, 'maps'), { recursive: true });
  for (const f of files) fs.copyFileSync(path.join(root, f), path.join(dist, f));
  fs.writeFileSync(path.join(dist, 'index.html'), fill(page, 'maps', '') + '\n');
  fs.writeFileSync(path.join(dist, 'gw2-wvw-replay.html'), fill(page, 'maps', files.map(mapTag).join('\n')) + '\n');
  for (const f of ['index.html', 'gw2-wvw-replay.html']) {
    console.log(`dist/${f}  ${(fs.statSync(path.join(dist, f)).size / 1e6).toFixed(2)} MB`);
  }
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.gz': 'application/gzip',
};

function serve(port: number) {
  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url!, 'http://localhost').pathname);
    const file = path.join(dist, name.endsWith('/') ? name + 'index.html' : name);
    if (!file.startsWith(dist + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(file).pipe(res);
  });
  server.listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
}

await build();
if (dev) {
  serve(8000);
  let timer: NodeJS.Timeout | undefined;
  fs.watch(src, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => build().catch(e => console.error(e instanceof Error ? e.message : e)), 100);
  });
}
