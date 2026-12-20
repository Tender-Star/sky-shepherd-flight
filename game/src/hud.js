// HUD: three huge readouts (altitude, speed, heading) on white pills, plus
// score, ring progress, throttle and fuel. Few elements, all thumbnail-legible.
import { RINGS, RUNWAY } from './world.js';

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function pill(ctx, x, y, w, h, label, value, align = 'center') {
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,60,90,.25)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = align; ctx.fillStyle = '#14506e';
  const tx = align === 'left' ? x + 18 : x + w / 2;
  ctx.font = `bold ${Math.round(h * 0.3)}px system-ui, sans-serif`;
  ctx.fillText(label, tx, y + h * 0.38);
  ctx.fillStyle = '#0b2e42';
  ctx.font = `900 ${Math.round(h * 0.44)}px system-ui, sans-serif`;
  ctx.fillText(value, tx, y + h * 0.84);
}

export function drawHud(ctx, W, H, plane, state) {
  const u = H / 720;
  const headingDeg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  const compass = COMPASS[Math.round(headingDeg / 45) % 8];
  pill(ctx, 18 * u, 16 * u, 196 * u, 86 * u, 'ALTITUDE', `${Math.round(plane.y)} m`);
  pill(ctx, W - 214 * u, 16 * u, 196 * u, 86 * u, 'SPEED', `${Math.round(plane.speed * 3.6)} km/h`);
  pill(ctx, W / 2 - 110 * u, 16 * u, 220 * u, 86 * u, 'HEADING', `${compass} ${String(Math.round(headingDeg)).padStart(3, '0')}°`);

  // Score + rings, bottom-left; throttle + fuel bars, bottom-right.
  pill(ctx, 18 * u, H - 104 * u, 292 * u, 86 * u, `RINGS ${Math.min(state.ringIndex, 8)}/8 · SCORE`, `${state.score}`, 'left');
  bar(ctx, W - 268 * u, H - 96 * u, 250 * u, 'THROTTLE', state.throttle, '#ffb400', u);
  bar(ctx, W - 268 * u, H - 58 * u, 250 * u, 'FUEL', state.fuel / 100, state.fuel < 25 ? '#ff5964' : '#3ec1d3', u);

  // Next-target banner: name + distance, or the runway once rings are done.
  const target = state.ringIndex < RINGS.length ? RINGS[state.ringIndex] : RUNWAY;
  const dist = Math.round(Math.hypot(target.x - plane.x, target.z - plane.z));
  const name = state.ringIndex < RINGS.length ? `◎ ${target.name}` : '🛬 Land on the runway';
  ctx.font = `900 ${Math.round(30 * u)}px system-ui, sans-serif`;
  const label = `${name} · ${dist} m`;
  const tw = ctx.measureText(label).width + 44 * u;
  ctx.fillStyle = 'rgba(11,46,66,.82)';
  ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2, 118 * u, tw, 52 * u, 26 * u); ctx.fill();
  ctx.fillStyle = '#ffe45e'; ctx.textAlign = 'center';
  ctx.fillText(label, W / 2, 118 * u + 37 * u);

  if (state.message && state.messageT > 0) {
    ctx.font = `900 ${Math.round(54 * u)}px system-ui, sans-serif`;
    ctx.lineWidth = 8 * u; ctx.strokeStyle = 'rgba(11,46,66,.85)';
    ctx.strokeText(state.message, W / 2, H * 0.3);
    ctx.fillStyle = '#ffe45e'; ctx.fillText(state.message, W / 2, H * 0.3);
  }
  if (plane.speed < 24 && plane.y > 12) {
    ctx.font = `900 ${Math.round(40 * u)}px system-ui, sans-serif`;
    ctx.fillStyle = '#ff5964'; ctx.textAlign = 'center';
    ctx.fillText('⚠ STALL — nose down, add throttle!', W / 2, H * 0.42);
  }
}

function bar(ctx, x, y, w, label, frac, colour, u) {
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 30 * u, 15 * u); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x + 3 * u, y + 3 * u, Math.max(0, (w - 6 * u) * Math.min(1, frac)), 24 * u, 12 * u); ctx.fill();
  ctx.fillStyle = '#0b2e42'; ctx.textAlign = 'left';
  ctx.font = `900 ${Math.round(17 * u)}px system-ui, sans-serif`;
  ctx.fillText(label, x + 14 * u, y + 21 * u);
}

export function drawTitle(ctx, W, H, time) {
  const u = H / 720;
  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.round(92 * u)}px system-ui, sans-serif`;
  ctx.lineWidth = 14 * u; ctx.strokeStyle = 'rgba(11,46,66,.9)';
  ctx.strokeText('SKY SHEPHERD', W / 2, H * 0.2);
  ctx.fillStyle = '#ffffff'; ctx.fillText('SKY SHEPHERD', W / 2, H * 0.2);
  ctx.font = `900 ${Math.round(40 * u)}px system-ui, sans-serif`;
  ctx.fillStyle = '#ffe45e'; ctx.strokeText('— Cloud Roundup —', W / 2, H * 0.2 + 58 * u);
  ctx.fillText('— Cloud Roundup —', W / 2, H * 0.2 + 58 * u);
  ctx.font = `bold ${Math.round(27 * u)}px system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(11,46,66,.88)';
  const lines = [
    'Thread 8 golden rings over the green valley, then land home.',
    '←→ / A D bank · ↑↓ / W S climb & dive · SHIFT/CTRL throttle · SPACE brake',
    'Hold the mouse to steer · C cockpit view · P pause · M mute',
  ];
  lines.forEach((line, i) => {
    const w = ctx.measureText(line).width + 40 * u;
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, H * 0.82 + i * 44 * u, w, 38 * u, 19 * u); ctx.fill();
    ctx.fillStyle = '#0b2e42'; ctx.fillText(line, W / 2, H * 0.82 + i * 44 * u + 27 * u);
  });
  if (Math.sin(time * 3.2) > -0.25) {
    ctx.font = `900 ${Math.round(44 * u)}px system-ui, sans-serif`;
    ctx.fillStyle = '#ff5964';
    ctx.fillText('▶  CLICK OR PRESS ENTER TO FLY', W / 2, H * 0.72);
  }
}

export function drawEnd(ctx, W, H, state) {
  const u = H / 720;
  ctx.fillStyle = 'rgba(11,46,66,.45)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.round(76 * u)}px system-ui, sans-serif`;
  ctx.fillStyle = '#ffe45e';
  ctx.fillText(state.endTitle, W / 2, H * 0.34);
  ctx.font = `bold ${Math.round(32 * u)}px system-ui, sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(state.endText, W / 2, H * 0.34 + 58 * u);
  ctx.font = `900 ${Math.round(44 * u)}px system-ui, sans-serif`;
  ctx.fillText(`SCORE  ${state.score}`, W / 2, H * 0.34 + 130 * u);
  ctx.font = `bold ${Math.round(28 * u)}px system-ui, sans-serif`;
  ctx.fillText('Press R or click to fly again', W / 2, H * 0.34 + 190 * u);
}
