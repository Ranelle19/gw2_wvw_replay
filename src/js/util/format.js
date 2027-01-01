// Number and time formatting.

export const fmt = ms => {
  const s = Math.max(0, ms) / 1000;
  return Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0');
};

export const fmtN = n => (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n));

export function avg(L) {
  const v = L.filter(x => x !== null && x !== undefined);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

export const pct = v => Math.round(v * 100) + '%';

export const fmtD = v => (v === null || v === undefined ? '–' : Math.round(v).toLocaleString('en'));

export function median(L) {
  if (!L.length) return 0;
  const s = [...L].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export const kfmt = v =>
  v >= 1e6
    ? (v / 1e6).toFixed(2) + 'M'
    : v >= 1e4
      ? Math.round(v / 1000) + 'k'
      : v >= 1000
        ? (v / 1000).toFixed(1) + 'k'
        : String(Math.round(v));
