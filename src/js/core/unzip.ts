// Unpacks the first file of a .zevtc / .zip.
export async function unzip(buf: ArrayBuffer) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x04034b50) return new Uint8Array(buf);
  let e = buf.byteLength - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Broken zip file');
  const cd = dv.getUint32(e + 16, true);
  const method = dv.getUint16(cd + 10, true);
  const csize = dv.getUint32(cd + 20, true);
  const lho = dv.getUint32(cd + 42, true);
  const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
  const data = buf.slice(start, start + csize);
  if (method === 0) return new Uint8Array(data);
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot unzip; use a current Chrome, Edge or Firefox.');
  }
  const s = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
