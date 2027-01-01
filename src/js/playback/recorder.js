// Records the replay as a video.
import { COLORS } from '../constants.js';
import { togglePlay } from './player.js';
import { canvas, ctx, freshCanvas } from '../render/canvas.js';
import { GL } from '../render3d/gl.js';
import { state } from '../state.js';
import { alertBox } from '../ui/alert.js';
import { $ } from '../util/dom.js';

export let rec = null;

export function startRec() {
  if (rec) {
    stopRec();
    return;
  }
  let dirty = state.canvasTainted;
  try {
    ctx.getImageData(0, 0, 1, 1);
  } catch (e) {
    dirty = true;
  }
  if (dirty) {
    freshCanvas();
    alertBox(
      'The GW2 servers did not allow their map image or skill icons to be recorded, so the video leaves those out.',
    );
  }
  if (typeof MediaRecorder === 'undefined') {
    alertBox('Recording is not supported in this browser.');
    return;
  }
  const rc = document.createElement('canvas');
  rc.width = canvas.width;
  rc.height = canvas.height;
  const rctx = rc.getContext('2d');
  const stream = rc.captureStream(30);
  const mime =
    ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) || '';
  let mr;
  try {
    mr = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 8e6 } : {});
  } catch (e) {
    alertBox('Recording failed to start: ' + e.message);
    return;
  }
  const chunks = [];
  mr.ondataavailable = e => {
    if (e.data.size) chunks.push(e.data);
  };
  mr.onstop = () => {
    const blob = new Blob(chunks, { type: 'video/webm' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (state.fight.file || 'fight').replace(/\.z?evtc$/i, '') + '-replay.webm';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 4000);
  };
  rec = { mr, rc, rctx };
  mr.start(500);
  $('#recbtn').textContent = '■ Stop recording';
  $('#recbtn').classList.add('rec');
  if (!state.playing) togglePlay();
}

export function stopRec() {
  if (!rec) return;
  rec.mr.stop();
  rec = null;
  $('#recbtn').textContent = '● Record';
  $('#recbtn').classList.remove('rec');
}

export function recFrame() {
  if (!rec) return;
  const { rc, rctx } = rec;
  if (rc.width !== canvas.width || rc.height !== canvas.height) {
    rc.width = canvas.width;
    rc.height = canvas.height;
  }
  rctx.fillStyle = state.view3d ? '#14202a' : COLORS.bg;
  rctx.fillRect(0, 0, rc.width, rc.height);
  if (state.view3d && GL.ok) rctx.drawImage($('#gl'), 0, 0, rc.width, rc.height);
  rctx.drawImage(canvas, 0, 0);
}
