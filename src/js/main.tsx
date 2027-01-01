// Entry point: puts the app on the page, starts WebGL and opens a linked or embedded fight.
import { flush } from 'solid-js';
import { render } from '@solidjs/web';
import { openLinked } from './logs/open-url.ts';
import { glInit } from './render3d/gl.ts';
import { opt, state } from './state.ts';
import { App } from './ui/app.tsx';

render(() => <App />, document.getElementById('root')!);
// the components hand over their canvases when they are on the page
flush();
glInit();
openLinked();

window.__app = { state, opt };
