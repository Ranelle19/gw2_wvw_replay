// Reads the files in maps/. The website fetches them. The single-file version and shared replays
// carry them inside the page, one <script data-asset="maps/..."> with base64 text per file.
import { fromBase64, toBase64 } from '../util/base64.ts';

const embedded = (path: string) => document.querySelector(`script[data-asset="${path}"]`);

export async function assetBytes(path: string) {
  const el = embedded(path);
  if (el) return fromBase64(el.textContent);
  const r = await fetch(path);
  if (!r.ok) throw new Error('missing ' + path);
  return new Uint8Array(await r.arrayBuffer());
}

// address for an <img>
export const imageURL = (path: string) => {
  const el = embedded(path);
  return el ? 'data:image/jpeg;base64,' + el.textContent : path;
};

// build.ts writes the same tag for the single-file version
export async function assetTag(path: string) {
  const el = embedded(path);
  const text = el ? el.textContent : toBase64(await assetBytes(path));
  return `<script type="text/plain" data-asset="${path}">${text}</script>`;
}
