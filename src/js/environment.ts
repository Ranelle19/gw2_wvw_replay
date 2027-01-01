// Page address options and device type.

export const PHONE = () => innerWidth <= 760;

export const TOUCH = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0;

export const query = new URLSearchParams(location.search);

/** Shown inside another page: nothing to open other logs with. */
export const EMBED = query.has('embed');

/** ?embed=slim: only the replay, with most windows starting as bubbles. */
export const SLIM = query.get('embed') === 'slim';
