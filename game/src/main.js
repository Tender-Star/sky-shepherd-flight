// Sky Shepherd — Cloud Roundup.
// Fly a red biplane through eight golden rings over a bright green valley,
// mind stall, crosswind and fuel, then land on the home runway. Keyboard and
// mouse, chase or cockpit view, fully offline static files.
import { RINGS, RUNWAY, buildScenery } from './world.js';
import { drawScene } from './render.js';
import { drawHud, drawTitle, drawEnd } from './hud.js';
import { Sound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const scenery = buildScenery();
const sound = new Sound();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let W = 1280, H = 720;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize); resize();

const plane = { x: 0, y: 120, z: -120, heading: 0, pitch: 0, roll: 0, speed: 46 };
const state = {
  mode: 'title', view: 'chase', ringIndex: 0, score: 0, combo: 0,
  throttle: 0.62, fuel: 100, timeLeft: 240, message: '', messageT: 0,
  endTitle: '', endText: '', wind: 0, prevRingDist: null,
};
const keys = new Set();
let mouse = null;

function reset() {
  Object.assign(plane, { x: 0, y: 120, z: -120, heading: 0, pitch: 0, roll: 0, speed: 46 });
  Object.assign(state, { mode: 'flying', ringIndex: 0, score: 0, combo: 0, throttle: 0.62, fuel: 100, timeLeft: 240, message: '', messageT: 0, prevRingDist: null });
  say('Fly through the golden ring ahead.');
}
function say(text) { statusEl.textContent = text; }
function banner(text) { state.message = text; state.messageT = 2.2; say(text); }

function end(title, text, bonus = 0) {
  state.mode = 'ended'; state.endTitle = title; state.endText = text;
  state.score += bonus; say(`${title}. ${text} Score ${state.score}.`);
  sound.engine(0, 0, false);
  if (bonus > 0) sound.fanfare();
}

function step(dt, time) {
  if (state.mode !== 'flying') return;
  // Steering: keys, or hold mouse and steer toward the pointer.
  let bank = 0, climb = 0;
  if (keys.has('arrowleft') || keys.has('a')) bank -= 1;
  if (keys.has('arrowright') || keys.has('d')) bank += 1;
  if (keys.has('arrowup') || keys.has('w')) climb += 1;
  if (keys.has('arrowdown') || keys.has('s')) climb -= 1;
  if (mouse) {
    bank += Math.max(-1, Math.min(1, (mouse.x - W / 2) / (W * 0.28)));
    climb += Math.max(-1, Math.min(1, (H * 0.45 - mouse.y) / (H * 0.3)));
  }
  if (keys.has('shift')) state.throttle = Math.min(1, state.throttle + dt * 0.55);
  if (keys.has('control')) state.throttle = Math.max(0, state.throttle - dt * 0.55);

  plane.roll += ((bank * 0.85) - plane.roll) * Math.min(1, dt * 5);
  plane.heading += plane.roll * dt * 0.62;
  const targetPitch = climb * 0.34;
  plane.pitch += (targetPitch - plane.pitch) * Math.min(1, dt * 3.2);

  // Energy: throttle vs drag vs gravity; braking with SPACE.
  const brake = keys.has(' ') ? 14 : 0;
  const accel = state.throttle * 26 - plane.speed * 0.34 - Math.sin(plane.pitch) * 22 - brake;
  plane.speed = Math.max(0, Math.min(78, plane.speed + accel * dt));
  const stalled = plane.speed < 24;
  const sink = stalled ? (24 - plane.speed) * 0.55 : 0;

  state.wind = Math.sin(time * 0.35) * 3.2 + Math.sin(time * 1.7) * 1.1; // gentle crosswind gusts
  plane.x += (Math.sin(plane.heading) * plane.speed + state.wind) * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * dt;
  plane.y += (Math.sin(plane.pitch) * plane.speed - sink) * dt;
  plane.y = Math.min(420, plane.y);
  state.fuel = Math.max(0, state.fuel - dt * (0.22 + state.throttle * 0.5));
  if (state.fuel <= 0) state.throttle = 0;
  state.timeLeft -= dt;
  if (state.messageT > 0) state.messageT -= dt;
  sound.engine(state.throttle, plane.speed, true);

  checkRing();
  if (plane.y <= 2.2) landOrCrash();
  if (state.timeLeft <= 0 && state.mode === 'flying') end('OUT OF DAYLIGHT', 'The flock settles without you tonight.');
}

function checkRing() {
  if (state.ringIndex >= RINGS.length) return;
  const ring = RINGS[state.ringIndex];
  const dz = plane.z - ring.z;
  if (state.prevRingDist !== null && state.prevRingDist < 0 && dz >= 0) {
    const off = Math.hypot(plane.x - ring.x, plane.y - ring.y);
    if (off <= ring.r) {
      state.combo += 1;
      const centred = off < ring.r * 0.38;
      const points = (centred ? 300 : 180) + state.combo * 25;
      state.score += points;
      banner(centred ? `◎ BULLSEYE +${points}` : `◎ ${ring.name} +${points}`);
      sound.ring(state.combo);
      state.ringIndex += 1; state.prevRingDist = null;
      if (state.ringIndex >= RINGS.length) banner('All rings! Land on the runway 🛬');
      return;
    }
    if (off <= ring.r * 2.4) { // near miss: ring stays, combo resets
      state.combo = 0; banner('So close — circle back for the ring!'); sound.miss();
    }
  }
  state.prevRingDist = dz;
}

function landOrCrash() {
  plane.y = 2.2;
  const onRunway = Math.abs(plane.x - RUNWAY.x) < RUNWAY.width / 2 + 8
    && Math.abs(plane.z - RUNWAY.z) < RUNWAY.length / 2;
  const gentle = plane.speed < 42 && plane.pitch > -0.22;
  if (state.ringIndex >= RINGS.length && onRunway && gentle) {
    const bonus = 500 + Math.round(state.fuel) * 3 + Math.round(state.timeLeft);
    end('HOME SAFE! 🏆', `Every ring threaded and a gentle touchdown. Landing bonus +${bonus}.`, bonus);
    sound.thump(false);
  } else if (onRunway && gentle) {
    end('LANDED EARLY', `Touchdown with ${RINGS.length - state.ringIndex} rings still glowing.`, 120);
    sound.thump(false);
  } else if (gentle) {
    end('FIELD LANDING', 'Down among the sheep — soft, but not home.', 60);
    sound.thump(false);
  } else {
    end('CRASHED 💥', 'Too fast, too steep. The sheep are unimpressed.');
    sound.thump(true);
  }
}

// Deterministic poses for the four screenshots (?shot=1..4), real renders of this code.
function poseShot(n) {
  state.mode = 'flying';
  if (n === '1') { Object.assign(plane, { x: -40, y: 118, z: 215, heading: 0, pitch: 0.02, roll: -0.18, speed: 52 }); state.ringIndex = 0; state.score = 0; }
  if (n === '2') { Object.assign(plane, { x: -120, y: 148, z: 980, heading: -0.32, pitch: 0.03, roll: 0.2, speed: 55 }); state.ringIndex = 1; state.score = 325; state.view = 'cockpit'; }
  if (n === '3') { Object.assign(plane, { x: 300, y: 150, z: 2180, heading: 0.28, pitch: 0.05, roll: 0.42, speed: 58 }); state.ringIndex = 3; state.score = 980; }
  if (n === '4') { Object.assign(plane, { x: 150, y: 88, z: 5400, heading: 0.14, pitch: -0.06, roll: 0.05, speed: 38 }); state.ringIndex = 8; state.score = 2640; state.throttle = 0.34; }
  state.fuel = 76; state.message = ''; state.messageT = 0;
}
if (shot) poseShot(shot);

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'enter' && state.mode === 'title') { sound.start(); reset(); }
  if (k === 'r' && state.mode !== 'title') { sound.start(); reset(); }
  if (k === 'c') { state.view = state.view === 'chase' ? 'cockpit' : 'chase'; say(`${state.view} view`); }
  if (k === 'p' && state.mode === 'flying') { state.mode = 'paused'; banner('Paused'); }
  else if (k === 'p' && state.mode === 'paused') state.mode = 'flying';
  if (k === 'm') say(sound.toggleMute() ? 'Muted' : 'Sound on');
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', (e) => {
  sound.start();
  if (state.mode === 'title' || state.mode === 'ended') { reset(); return; }
  mouse = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointermove', (e) => { if (mouse) mouse = { x: e.clientX, y: e.clientY }; });
window.addEventListener('pointerup', () => { mouse = null; });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const time = now / 1000;
  if (!shot) step(dt, time);
  drawScene(ctx, W, H, plane, scenery, state, shot ? 12.5 : time);
  if (state.mode === 'title') drawTitle(ctx, W, H, time);
  else if (state.mode === 'ended') { drawHud(ctx, W, H, plane, state); drawEnd(ctx, W, H, state); }
  else drawHud(ctx, W, H, plane, state);
  if (state.mode === 'paused') {
    ctx.fillStyle = 'rgba(11,46,66,.4)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(H * 0.07)}px system-ui, sans-serif`;
    ctx.fillText('PAUSED — press P', W / 2, H / 2);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
