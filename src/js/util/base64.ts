// Base64 to bytes and back.

export function toBase64(bytes: ArrayBuffer | Uint8Array): string {
  const u8 = new Uint8Array(bytes);
  let bin = '';
  // in chunks: a call can only take so many arguments
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(bin);
}

export const fromBase64 = (text: string) => Uint8Array.from(atob(text), c => c.charCodeAt(0));
