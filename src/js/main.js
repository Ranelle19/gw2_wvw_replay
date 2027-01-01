// Entry point: hooks every module up to the page, then starts WebGL and opens a linked or embedded fight.
import { initPressure } from './fight/pressure.js';
import { initDrop } from './logs/drop.js';
import { initEvening } from './logs/evening.js';
import { initEveningSummary } from './logs/evening-summary.js';
import { initFolder } from './logs/folder.js';
import { initNewest } from './logs/newest.js';
import { initOpenUrl } from './logs/open-url.js';
import { initShare } from './logs/share.js';
import { draw } from './render/draw.js';
import { fig } from './render/canvas.js';
import { glInit } from './render3d/gl.js';
import { initObjImport } from './render3d/obj-import.js';
import { drawn, opt, state } from './state.js';
import { initCinema } from './ui/cinema.js';
import { initHelp } from './ui/help.js';
import { initKeyboard } from './ui/keyboard.js';
import { initKillFeed } from './ui/kill-feed.js';
import { initLayersMenu } from './ui/layers-menu.js';
import { initLiveTab } from './ui/live/live-tab.tsx';
import { setupOverlayUI } from './ui/minimap.js';
import { initModelGallery } from './ui/model-gallery.js';
import { initPlayerMenu } from './ui/player-menu.js';
import { initPointer } from './ui/pointer.js';
import { initPressurePanel } from './ui/pressure-panel.js';
import { initPressureSend } from './ui/pressure-send.js';
import { initScoreboard } from './ui/scoreboard.js';
import { initSetup } from './ui/setup.js';
import { initSquadFrames } from './ui/squad-frames.js';
import { initSquadTab } from './ui/squad-tab.tsx';
import { initTabs } from './ui/tabs.js';
import { initTimeline } from './ui/timeline.js';
import { initToolbar } from './ui/toolbar.js';
import { initWhatsNew } from './ui/whats-new.js';
import { initWindowList } from './ui/window-list.js';
import { initWindows } from './ui/windows.js';

// saved settings first: the menus show them
initPressure();

initWindows();
initWindowList();
initSetup();

initEvening();
initEveningSummary();
initShare();
initNewest();
initFolder();
initDrop();

initScoreboard();
initKillFeed();
initSquadFrames();
initWhatsNew();
initHelp();
initToolbar();
initLayersMenu();
initCinema();
initTabs();
initLiveTab();
initSquadTab();
initPressurePanel();
initPressureSend();
initModelGallery();
initPlayerMenu();
initObjImport();

initPointer();
initTimeline();
initKeyboard();

glInit();
setupOverlayUI();
addEventListener('resize', () => draw());
new ResizeObserver(() => draw()).observe(fig);

initOpenUrl();

// for the browser console and test/smoke.mjs
window.__app = { state, drawn, opt };
