// Small DOM helpers.

export const $ = s => document.querySelector(s);

export const esc = s =>
  String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const readSetting = (k, d) => {
  try {
    const v = localStorage.getItem(k);
    return v == null ? d : v;
  } catch (e) {
    return d;
  }
};

export const saveSetting = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch (e) {}
};
