// Bright-noon renderer: blue sky, patchwork fields, one huge red biplane and
// giant golden rings. Designed to read at thumbnail size: few, big, bright shapes.
import { RINGS, RUNWAY, BALLOONS, riverX, FIELD_TONES } from './world.js';

export function makeCamera(plane, view) {
  const back = view === 'cockpit' ? 2 : 34, up = view === 'cockpit' ? 3.2 : 11;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    y: plane.y + up,
    z: plane.z - Math.cos(plane.heading) * back,
    heading: plane.heading, pitch: plane.pitch * 0.55,
  };
}

// Project a world point; returns null behind the camera. f = focal length px.
export function project(cam, W, H, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const s = Math.sin(cam.heading), c = Math.cos(cam.heading);
  const fwd = dx * s + dz * c, right = dx * c - dz * s;
  if (fwd < 4) return null;
  const f = H * 1.05;
  return { x: W / 2 + (right / fwd) * f, y: H * 0.52 - ((dy / fwd) - cam.pitch) * f, scale: f / fwd, dist: fwd };
}

function poly(ctx, pts, fill) {
  if (pts.some((p) => !p)) return;
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

export function drawScene(ctx, W, H, plane, scenery, state, time) {
  const cam = makeCamera(plane, state.view);
  // Sky and sun
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  sky.addColorStop(0, '#3aa7e8'); sky.addColorStop(0.7, '#8fd4f7'); sky.addColorStop(1, '#dff5ff');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(W * 0.86, H * 0.13, H * 0.055, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,243,176,.35)'; ctx.beginPath(); ctx.arc(W * 0.86, H * 0.13, H * 0.09, 0, 7); ctx.fill();
  // Distant green hills on the horizon
  ctx.fillStyle = '#69b96a';
  ctx.beginPath(); ctx.moveTo(0, H * 0.56);
  for (let i = 0; i <= 8; i++) ctx.lineTo((W / 8) * i, H * (0.5 + 0.035 * Math.sin(i * 1.7 + plane.heading * 2)));
  ctx.lineTo(W, H * 0.62); ctx.lineTo(0, H * 0.62); ctx.fill();

  // Patchwork fields: a grid of quads ahead of the plane, checkerboard tones.
  const cell = 300, z0 = Math.floor((plane.z - 600) / cell) * cell;
  for (let gz = z0; gz < plane.z + 4200; gz += cell) {
    for (let gx = -1800; gx < 1800; gx += cell) {
      const tone = FIELD_TONES[Math.abs(((gx / cell) * 7 + (gz / cell) * 13) | 0) % FIELD_TONES.length];
      poly(ctx, [
        project(cam, W, H, gx, 0, gz), project(cam, W, H, gx + cell, 0, gz),
        project(cam, W, H, gx + cell, 0, gz + cell), project(cam, W, H, gx, 0, gz + cell),
      ], tone);
    }
  }
  // River ribbon
  ctx.lineCap = 'round';
  for (let z = z0; z < plane.z + 4200; z += 150) {
    const a = project(cam, W, H, riverX(z), 0.5, z), b = project(cam, W, H, riverX(z + 150), 0.5, z + 150);
    if (!a || !b) continue;
    ctx.strokeStyle = '#39b6e8'; ctx.lineWidth = Math.min(64, Math.max(2, 46 * a.scale));
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  drawRunway(ctx, W, H, cam);

  // Sorted billboards: clouds, balloons, houses, trees, sheep.
  const items = [];
  for (const c of scenery.clouds) items.push({ d: dist2(plane, c), draw: () => drawCloud(ctx, project(cam, W, H, c.x, c.y, c.z), c.s) });
  for (const b of BALLOONS) items.push({ d: dist2(plane, b), draw: () => drawBalloon(ctx, project(cam, W, H, b.x, b.y + Math.sin(time * 0.4 + b.z) * 4, b.z), b.hue) });
  for (const h of scenery.houses) items.push({ d: dist2(plane, h), draw: () => drawHouse(ctx, project(cam, W, H, h.x, 0, h.z), h) });
  for (const t of scenery.trees) items.push({ d: dist2(plane, t), draw: () => drawTree(ctx, project(cam, W, H, t.x, 0, t.z), t) });
  for (const s of scenery.sheep) items.push({ d: dist2(plane, s), draw: () => drawSheep(ctx, project(cam, W, H, s.x, 0, s.z), s.s) });
  items.sort((a, b) => b.d - a.d).forEach((i) => i.draw());

  // Rings: next one huge and gold, later ones pale; cleared ones vanish.
  RINGS.forEach((ring, i) => {
    if (i < state.ringIndex) return;
    const p = project(cam, W, H, ring.x, ring.y, ring.z);
    if (!p) return;
    const r = ring.r * p.scale, next = i === state.ringIndex;
    ctx.strokeStyle = next ? '#ffb400' : 'rgba(255,255,255,.75)';
    ctx.lineWidth = Math.max(3, (next ? 7 : 3.5) * p.scale);
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke();
    if (next) {
      ctx.strokeStyle = 'rgba(255,180,0,.35)'; ctx.lineWidth = Math.max(6, 16 * p.scale);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke();
      // Bouncing arrow so the target is unmissable even in a thumbnail.
      const ay = p.y - r - 26 - Math.abs(Math.sin(time * 3)) * 14;
      ctx.fillStyle = '#ff5964';
      ctx.beginPath(); ctx.moveTo(p.x - 20, ay - 26); ctx.lineTo(p.x + 20, ay - 26); ctx.lineTo(p.x, ay); ctx.fill();
    }
  });

  if (state.view === 'chase') drawBiplane(ctx, W, H, plane, time);
  else drawCockpit(ctx, W, H, plane, state, time);
  return cam;
}

const dist2 = (p, o) => (p.x - o.x) ** 2 + (p.z - o.z) ** 2;

function drawRunway(ctx, W, H, cam) {
  const { x, z, length, width } = RUNWAY, hw = width / 2;
  poly(ctx, [project(cam, W, H, x - hw, 0.4, z - length / 2), project(cam, W, H, x + hw, 0.4, z - length / 2),
             project(cam, W, H, x + hw, 0.4, z + length / 2), project(cam, W, H, x - hw, 0.4, z + length / 2)], '#5b6670');
  for (let i = 0; i < 8; i++) {
    const zz = z - length / 2 + 40 + i * 72;
    poly(ctx, [project(cam, W, H, x - 2.4, 0.6, zz), project(cam, W, H, x + 2.4, 0.6, zz),
               project(cam, W, H, x + 2.4, 0.6, zz + 34), project(cam, W, H, x - 2.4, 0.6, zz + 34)], '#ffffff');
  }
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) {
    const p = project(cam, W, H, x + side * (hw + 7), 1, z - length / 2 + i * 76);
    if (!p) continue;
    ctx.fillStyle = '#ffe45e'; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, 2.6 * p.scale), 0, 7); ctx.fill();
  }
}

function drawCloud(ctx, p, s) {
  if (!p) return; const r = s * p.scale;
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  for (const [dx, dy, rr] of [[-0.8, 0.1, 0.55], [0, -0.18, 0.8], [0.85, 0.08, 0.6], [0.1, 0.22, 0.7]]) {
    ctx.beginPath(); ctx.ellipse(p.x + dx * r, p.y + dy * r, rr * r, rr * r * 0.55, 0, 0, 7); ctx.fill();
  }
}
function drawBalloon(ctx, p, hue) {
  if (!p) return; const r = 26 * p.scale; if (r < 3) return;
  ctx.fillStyle = hue; ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.82, r, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.3, r, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#6b4f2a'; ctx.lineWidth = Math.max(1, r * 0.05);
  ctx.beginPath(); ctx.moveTo(p.x - r * 0.4, p.y + r * 0.85); ctx.lineTo(p.x - r * 0.22, p.y + r * 1.45);
  ctx.moveTo(p.x + r * 0.4, p.y + r * 0.85); ctx.lineTo(p.x + r * 0.22, p.y + r * 1.45); ctx.stroke();
  ctx.fillStyle = '#8a5a2b'; ctx.fillRect(p.x - r * 0.3, p.y + r * 1.42, r * 0.6, r * 0.42);
}
function drawHouse(ctx, p, h) {
  if (!p) return; const s = 15 * h.s * p.scale; if (s < 2) return;
  ctx.fillStyle = '#fff6e5'; ctx.fillRect(p.x - s, p.y - s * 1.1, s * 2, s * 1.1);
  ctx.fillStyle = h.roof;
  ctx.beginPath(); ctx.moveTo(p.x - s * 1.25, p.y - s * 1.1); ctx.lineTo(p.x, p.y - s * 2); ctx.lineTo(p.x + s * 1.25, p.y - s * 1.1); ctx.fill();
}
function drawTree(ctx, p, t) {
  if (!p) return; const s = 13 * t.s * p.scale; if (s < 1.5) return;
  ctx.fillStyle = '#7a4a21'; ctx.fillRect(p.x - s * 0.09, p.y - s * 0.7, s * 0.18, s * 0.7);
  ctx.fillStyle = t.tone > 0.5 ? '#2e9e4f' : '#43b968';
  ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.15, s * 0.62, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x - s * 0.4, p.y - s * 0.8, s * 0.42, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + s * 0.4, p.y - s * 0.8, s * 0.42, 0, 7); ctx.fill();
}
function drawSheep(ctx, p, s0) {
  if (!p) return; const s = 3.4 * s0 * p.scale; if (s < 1.2) return;
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(p.x, p.y - s * 0.6, s, s * 0.62, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(p.x + s * 0.95, p.y - s * 0.7, s * 0.34, 0, 7); ctx.fill();
}

// The hero: a big red-and-cream biplane filling the lower centre of the frame.
export function drawBiplane(ctx, W, H, plane, time) {
  const cx = W / 2, cy = H * 0.66, u = H / 720;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-plane.roll * 0.85); ctx.scale(u, u);
  const bob = Math.sin(time * 7) * 3; ctx.translate(0, bob);
  // tail
  ctx.fillStyle = '#d7263d';
  ctx.beginPath(); ctx.moveTo(-14, 66); ctx.lineTo(0, -6); ctx.lineTo(16, 66); ctx.lineTo(8, 92); ctx.lineTo(-8, 92); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 88, 92, 17, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff6e5'; ctx.beginPath(); ctx.ellipse(0, 84, 92, 10, 0, 0, 7); ctx.fill();
  // lower wing
  wing(ctx, 272, 34, 26);
  // fuselage
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#a41623'); body.addColorStop(0.5, '#e63946'); body.addColorStop(1, '#a41623');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 18, 36, 86, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff6e5'; ctx.beginPath(); ctx.ellipse(0, 52, 30, 20, 0, 0, 7); ctx.fill();
  // cockpit + pilot scarf
  ctx.fillStyle = '#5b3a1e'; ctx.beginPath(); ctx.ellipse(0, -6, 24, 30, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(0, -14, 15, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a4a21'; ctx.beginPath(); ctx.arc(0, -19, 15.5, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#ffb400'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(8, -2);
  ctx.quadraticCurveTo(52, 8 + Math.sin(time * 9) * 7, 96, 2 + Math.sin(time * 9 + 1) * 12); ctx.stroke();
  // upper wing + struts
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 7;
  for (const sx of [-150, -52, 52, 150]) { ctx.beginPath(); ctx.moveTo(sx * 0.82, 26); ctx.lineTo(sx, -52); ctx.stroke(); }
  wing(ctx, 318, -72, 30);
  // propeller blur at the nose (top of frame side)
  ctx.fillStyle = 'rgba(90,60,30,.30)';
  ctx.beginPath(); ctx.ellipse(0, -86, 86, 15, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#5b3a1e'; ctx.beginPath(); ctx.arc(0, -86, 12, 0, 7); ctx.fill();
  ctx.restore();
}
function wing(ctx, half, y, thick) {
  ctx.fillStyle = '#d7263d';
  ctx.beginPath(); ctx.ellipse(0, y, half, thick, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff6e5';
  ctx.beginPath(); ctx.ellipse(-half * 0.72, y - thick * 0.18, half * 0.24, thick * 0.62, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(half * 0.72, y - thick * 0.18, half * 0.24, thick * 0.62, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffb400';
  ctx.beginPath(); ctx.arc(-half * 0.72, y - thick * 0.18, thick * 0.4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(half * 0.72, y - thick * 0.18, thick * 0.4, 0, 7); ctx.fill();
}

// Cockpit: wooden dash, three lit gauges, red nose and spinning prop ahead.
export function drawCockpit(ctx, W, H, plane, state, time) {
  const u = H / 720;
  // nose + prop
  ctx.fillStyle = '#d7263d';
  ctx.beginPath(); ctx.moveTo(W * 0.4, H); ctx.quadraticCurveTo(W * 0.47, H * 0.58, W * 0.5, H * 0.56);
  ctx.quadraticCurveTo(W * 0.53, H * 0.58, W * 0.6, H); ctx.fill();
  ctx.fillStyle = 'rgba(90,60,30,.28)';
  ctx.beginPath(); ctx.ellipse(W / 2, H * 0.55, W * 0.17, H * 0.035, Math.sin(time * 40) * 0.06, 0, 7); ctx.fill();
  // wing roots
  ctx.fillStyle = '#d7263d';
  ctx.beginPath(); ctx.moveTo(0, H * 0.9); ctx.lineTo(W * 0.34, H * 0.8); ctx.lineTo(W * 0.34, H); ctx.lineTo(0, H); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, H * 0.9); ctx.lineTo(W * 0.66, H * 0.8); ctx.lineTo(W * 0.66, H); ctx.lineTo(W, H); ctx.fill();
  // dashboard
  const dashY = H * 0.76;
  ctx.fillStyle = '#6b4226'; ctx.fillRect(0, dashY, W, H - dashY);
  ctx.fillStyle = '#8a5a2b'; ctx.fillRect(0, dashY, W, 10 * u);
  const gauges = [
    ['ALT', plane.y, 400, `${Math.round(plane.y)} m`],
    ['SPEED', plane.speed * 3.6, 260, `${Math.round(plane.speed * 3.6)} km/h`],
    ['FUEL', state.fuel, 100, `${Math.round(state.fuel)}%`],
  ];
  gauges.forEach(([label, val, max, text], i) => {
    const gx = W * (0.32 + i * 0.18), gy = dashY + H * 0.105, r = H * 0.082;
    ctx.fillStyle = '#fff8e6'; ctx.beginPath(); ctx.arc(gx, gy, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 5 * u; ctx.stroke();
    for (let k = 0; k <= 8; k++) {
      const a = Math.PI * 0.75 + (k / 8) * Math.PI * 1.5;
      ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 3 * u;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * r * 0.78, gy + Math.sin(a) * r * 0.78);
      ctx.lineTo(gx + Math.cos(a) * r * 0.92, gy + Math.sin(a) * r * 0.92); ctx.stroke();
    }
    const a = Math.PI * 0.75 + Math.min(1, Math.max(0, val / max)) * Math.PI * 1.5;
    ctx.strokeStyle = '#d7263d'; ctx.lineWidth = 6 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + Math.cos(a) * r * 0.8, gy + Math.sin(a) * r * 0.8); ctx.stroke();
    ctx.fillStyle = '#3a2a18'; ctx.textAlign = 'center';
    ctx.font = `bold ${Math.round(17 * u)}px system-ui, sans-serif`;
    ctx.fillText(label, gx, gy + r * 0.52);
    ctx.font = `bold ${Math.round(19 * u)}px system-ui, sans-serif`;
    ctx.fillText(text, gx, gy + r * 1.32);
  });
  // windshield frame
  ctx.strokeStyle = 'rgba(70,45,20,.9)'; ctx.lineWidth = 14 * u;
  ctx.beginPath(); ctx.moveTo(W * 0.06, dashY); ctx.lineTo(W * 0.2, H * 0.04);
  ctx.lineTo(W * 0.8, H * 0.04); ctx.lineTo(W * 0.94, dashY); ctx.stroke();
}
