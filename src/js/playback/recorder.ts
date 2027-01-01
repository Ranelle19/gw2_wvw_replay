// Records the replay as a video.
import { COLORS } from '../constants.ts';
import { togglePlay } from './player.ts';
import { canvas, context2d, ctx, freshCanvas, glCanvas } from '../render/canvas.ts';
import { GL } from '../render3d/gl.ts';
import { state } from '../state.ts';
import { alertBox, errorText } from '../toast.ts';
import type { Ctx } from '../types.ts';
import { download } from '../util/download.ts';

/** The recording in progress: every frame is copied to `frame`, which the recorder films. */
export let rec: { recorder: MediaRecorder; frame: HTMLCanvasElement; frameCtx: Ctx } | null = null;

export function startRec() {
  if (rec) {
    stopRec();
    return;
  }
  let dirty = state.canvasTainted;
  try {
    ctx.getImageData(0, 0, 1, 1);
  } catch {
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
  const frame = document.createElement('canvas');
  frame.width = canvas.width;
  frame.height = canvas.height;
  const stream = frame.captureStream(30);
  const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m =>
    MediaRecorder.isTypeSupported(m),
  );
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 8e6 } : {});
  } catch (e) {
    alertBox('Recording failed to start: ' + errorText(e));
    return;
  }
  const chunks: Blob[] = [];
  recorder.ondataavailable = e => {
    if (e.data.size) chunks.push(e.data);
  };
  recorder.onstop = () => {
    const name = (state.fight?.file || 'fight').replace(/\.z?evtc$/i, '');
    download(name + '-replay.webm', new Blob(chunks, { type: 'video/webm' }));
  };
  rec = { recorder, frame, frameCtx: context2d(frame) };
  recorder.start(500);
  state.recording = true;
  if (!state.playing) togglePlay();
}

export function stopRec() {
  if (!rec) return;
  rec.recorder.stop();
  rec = null;
  state.recording = false;
}

export function recFrame() {
  if (!rec) return;
  const { frame, frameCtx } = rec;
  if (frame.width !== canvas.width || frame.height !== canvas.height) {
    frame.width = canvas.width;
    frame.height = canvas.height;
  }
  frameCtx.fillStyle = state.view3d ? '#14202a' : COLORS.bg;
  frameCtx.fillRect(0, 0, frame.width, frame.height);
  if (state.view3d && GL.ok) frameCtx.drawImage(glCanvas, 0, 0, frame.width, frame.height);
  frameCtx.drawImage(canvas, 0, 0);
}
