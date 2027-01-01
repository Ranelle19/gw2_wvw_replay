// Base64 to bytes and back.

export function toBase64(bytes) {
  const u8 = new Uint8Array(bytes);
  let bin = '';
  // in chunks: a call can only take so many arguments
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(bin);
}

export const fromBase64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
