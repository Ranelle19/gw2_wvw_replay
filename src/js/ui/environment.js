// Page address options and device type.

export const PHONE = () => innerWidth <= 760;

export const TOUCH = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0;

export const SLIM = new URLSearchParams(location.search).get('embed') === 'slim';

export const query = new URLSearchParams(location.search);

export const EMBED = query.has('embed');
