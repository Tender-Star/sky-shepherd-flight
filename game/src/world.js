// Sky Shepherd world data: a bright noon valley of patchwork fields, a river,
// a village, balloons and eight golden sheep-rings, ending at a grass runway.
// All positions are metres: x east, z north, y altitude above the fields.

export const RINGS = [
  { x: 0,    y: 120, z: 650,  r: 42, name: 'Meadow Gate' },
  { x: -260, y: 150, z: 1250, r: 40, name: 'River Bend' },
  { x: 180,  y: 105, z: 1850, r: 38, name: 'Village Arch' },
  { x: 520,  y: 190, z: 2450, r: 40, name: 'Balloon Lane' },
  { x: 120,  y: 240, z: 3100, r: 42, name: 'Cloud Steps' },
  { x: -380, y: 170, z: 3750, r: 38, name: 'Windmill Turn' },
  { x: -80,  y: 110, z: 4400, r: 36, name: 'Low Bridge' },
  { x: 260,  y: 150, z: 5050, r: 40, name: 'Home Ring' },
];

export const RUNWAY = { x: 260, z: 5850, heading: 0, length: 620, width: 46 };

export const BALLOONS = [
  { x: -420, y: 210, z: 1500, hue: '#ff5964' }, { x: 430, y: 260, z: 2150, hue: '#ffb400' },
  { x: -160, y: 300, z: 2850, hue: '#3ec1d3' }, { x: 640, y: 180, z: 3400, hue: '#ff8fab' },
  { x: -620, y: 240, z: 4150, hue: '#7bd389' }, { x: 60,  y: 330, z: 4750, hue: '#ff5964' },
];

// Deterministic scatter so every flight (and every screenshot) sees the same valley.
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function buildScenery() {
  const rand = rng(20261220);
  const trees = [], houses = [], clouds = [], sheep = [];
  for (let i = 0; i < 260; i++) {
    const x = (rand() - 0.5) * 3600, z = rand() * 6600 - 300;
    if (Math.abs(x - RUNWAY.x) < 90 && z > 5400) continue;
    trees.push({ x, z, s: 0.7 + rand() * 0.9, tone: rand() });
  }
  for (let i = 0; i < 46; i++) { // village clustered near the third ring
    const a = rand() * Math.PI * 2, d = 120 + rand() * 420;
    houses.push({ x: 180 + Math.cos(a) * d, z: 1850 + Math.sin(a) * d * 0.7, s: 0.8 + rand() * 0.7, roof: ['#e4572e', '#c0392b', '#f2a541'][i % 3] });
  }
  for (let i = 0; i < 42; i++) clouds.push({ x: (rand() - 0.5) * 4200, y: 300 + rand() * 220, z: rand() * 6800 - 200, s: 60 + rand() * 110 });
  for (let i = 0; i < 90; i++) sheep.push({ x: (rand() - 0.5) * 2400, z: rand() * 6000, s: 0.8 + rand() * 0.5 });
  return { trees, houses, clouds, sheep };
}

// River centreline x as a function of z: a lazy S through the valley.
export const riverX = (z) => Math.sin(z / 900) * 420 - 120;
export const FIELD_TONES = ['#7ec850', '#a8d94e', '#5fb84a', '#cde86b', '#8fd35f', '#f4d35e'];
