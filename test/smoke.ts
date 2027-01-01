// Usage: npm test [-- <log>...]
// Opens the built pages in a headless Chrome and fails on any script error. Run `npm run build` first.
// With logs it also plays each one, visits every tab and the 3D view, and reopens a shared replay offline.
// Set CHROME_PATH if Chrome or Chromium is not found.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer, { type Page } from 'puppeteer-core';
import type {} from '../src/js/state.ts';

const page = (name: string) => fileURLToPath(new URL(`../dist/${name}`, import.meta.url));
const executablePath =
  process.env.CHROME_PATH ??
  ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(f => fs.existsSync(f));
if (!executablePath) throw new Error('No Chrome found, set CHROME_PATH');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gw2-replay-'));

async function withPage(file: string, run: (p: Page) => Promise<void>) {
  const browser = await puppeteer.launch({
    executablePath,
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const p = await browser.newPage();
    const errors: string[] = [];
    p.on('pageerror', e => errors.push(e instanceof Error ? e.message : String(e)));
    // map files that do not load are only a warning in the app
    p.on('console', m => {
      if (/^map (pack|props)/.test(m.text())) errors.push(m.text());
    });
    // everything must work without the GW2 API
    await p.setRequestInterception(true);
    p.on('request', r => (/^https?:/.test(r.url()) ? r.abort() : r.continue()));
    await p.goto(pathToFileURL(file).href);
    await p.waitForFunction(() => window.__app, { polling: 100 });
    await run(p);
    if (errors.length) throw new Error(errors.join('\n'));
  } finally {
    await browser.close();
  }
}

const waitForFight = (p: Page) =>
  p.waitForFunction(() => window.__app.state.fight && window.__app.state.realMap?.ni, { polling: 100 });
const click = (p: Page, selector: string) => p.$eval(selector, el => (el as HTMLElement).click());

async function playLog(p: Page, log: string) {
  const input = await p.$('input#file');
  await input!.uploadFile(log);
  await waitForFight(p);
  await click(p, '#play');
  await p.waitForFunction(() => window.__app.state.time > window.__app.state.fight!.t0! + 500, { polling: 100 });
  await click(p, '#play');
  await click(p, '.tabs button[data-tab="squad"]');
  await click(p, '#roster tr.p');
  for (const tab of await p.$$eval('.tabs button', bs => bs.map(b => b.dataset.tab!))) {
    await click(p, `.tabs button[data-tab="${tab}"]`);
  }
  await click(p, '#v3');
}

async function share(p: Page) {
  const client = await p.createCDPSession();
  const dir = fs.mkdtempSync(path.join(tmp, 'share-'));
  await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir, eventsEnabled: true });
  const done = new Promise<void>((resolve, reject) => {
    client.on('Browser.downloadProgress', e => {
      if (e.state === 'completed') resolve();
    });
    setTimeout(() => reject(new Error('Share replay saved nothing')), 30000).unref();
  });
  await click(p, '#share');
  await done;
  return path.join(dir, fs.readdirSync(dir)[0]);
}

try {
  for (const name of ['index.html', 'gw2-wvw-replay.html']) {
    await withPage(page(name), async () => {});
    console.log('ok', name);
  }
  for (const log of process.argv.slice(2)) {
    let shared = '';
    await withPage(page('gw2-wvw-replay.html'), async p => {
      await playLog(p, path.resolve(log));
      shared = await share(p);
    });
    const size = (fs.statSync(shared).size / 1e6).toFixed(1);
    await withPage(shared, async p => {
      await waitForFight(p);
      await p.waitForFunction(() => window.__app.state.view3d, { polling: 100 });
    });
    console.log(`ok ${path.basename(log)}, shared replay ${size} MB`);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
