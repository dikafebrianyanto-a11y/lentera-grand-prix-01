// Definisi 6 track bertema + builder segmen pseudo-3D.
// Setiap track: layout kurva/bukit sendiri, palet warna, objek pinggir jalan,
// satu section jalur pintas (shortcut), barisan kotak item, dan barisan koin.

import { ROAD, seededRandom, clamp } from './config.js';

// sections: [segmen masuk, segmen tahan, segmen keluar, kurva, bukit]
// kurva positif = belok kanan; bukit = perubahan ketinggian total section.
export const TRACK_DEFS = [
  {
    id: 'pantai', name: 'Pantai Senja', sub: 'Pasir emas, palem, angin laut',
    laps: 3, seed: 1101, shortcutAt: 0.52, shortcutSide: 1,
    theme: {
      sky: ['#2e7fd9', '#7ec8f7', '#ffe3a3'], sun: '#fff3b0', sunY: 0.30,
      far: '#5b9bd5', near: '#3f7fbf', ground: ['#f2d492', '#eac87e'],
      road: ['#5a5f6b', '#545963'], rumble: ['#ffffff', '#e33f2e'], lane: '#ffffff',
      fog: '#cfe8f7', objects: ['palm', 'umbrella', 'palm', 'rock', 'sign'],
      night: false,
    },
    sections: [
      [40, 40, 40, 0, 0], [50, 50, 50, 2, 12], [40, 40, 40, 0, -8],
      [60, 60, 60, -3, 18], [40, 40, 40, 0, 0], [50, 50, 50, 4, -14],
      [40, 40, 40, 1, 10], [60, 60, 60, -2, -6], [50, 50, 50, 3, 16],
      [40, 40, 40, 0, -12], [50, 50, 50, -4, 8], [60, 60, 60, 2, 0],
    ],
  },
  {
    id: 'rimba', name: 'Hutan Rimba', sub: 'Pohon raksasa & kabut hijau',
    laps: 3, seed: 2202, shortcutAt: 0.38, shortcutSide: -1,
    theme: {
      sky: ['#1d6b4f', '#4fae7d', '#d8f3c5'], sun: '#fff8c9', sunY: 0.24,
      far: '#2c7a52', near: '#1e5c3d', ground: ['#3d8b4f', '#357a44'],
      road: ['#4c4a44', '#46443e'], rumble: ['#f7e8b0', '#2e7d4f'], lane: '#f7e8b0',
      fog: '#bfe6c8', objects: ['tree', 'tree', 'fern', 'rock', 'tree'],
      night: false,
    },
    sections: [
      [40, 40, 40, 0, 6], [50, 50, 50, -3, 14], [40, 40, 40, 2, -10],
      [60, 60, 60, 4, 20], [40, 40, 40, 0, -16], [50, 50, 50, -4, 10],
      [60, 60, 60, 3, -8], [40, 40, 40, -2, 18], [50, 50, 50, 5, -12],
      [40, 40, 40, 0, 0], [60, 60, 60, -3, 12], [50, 50, 50, 2, -10],
    ],
  },
  {
    id: 'pasar', name: 'Pasar Malam', sub: 'Lampion neon di bawah bintang',
    laps: 3, seed: 3303, shortcutAt: 0.62, shortcutSide: 1,
    theme: {
      sky: ['#12082e', '#2a1454', '#5b2a86'], sun: '#f5f0ff', sunY: 0.20,
      far: '#241040', near: '#180a30', ground: ['#2c1e4a', '#261a40'],
      road: ['#3a3f52', '#343950'], rumble: ['#ff5fa2', '#37e0ff'], lane: '#ffe45e',
      fog: '#2a1454', objects: ['lantern', 'stall', 'lantern', 'banner', 'stall'],
      night: true,
    },
    sections: [
      [40, 40, 40, 0, 0], [50, 50, 50, 3, 8], [60, 60, 60, -2, 14],
      [40, 40, 40, 0, -10], [50, 50, 50, -4, 6], [60, 60, 60, 2, 18],
      [40, 40, 40, 4, -14], [50, 50, 50, 0, 0], [60, 60, 60, -3, 10],
      [40, 40, 40, 2, -8], [50, 50, 50, -5, 12], [60, 60, 60, 1, -6],
    ],
  },
  {
    id: 'sawah', name: 'Sawah Terasering', sub: 'Undakan hijau & gubuk bambu',
    laps: 3, seed: 4404, shortcutAt: 0.45, shortcutSide: -1,
    theme: {
      sky: ['#3a9ad9', '#8fd3f4', '#e8fbff'], sun: '#ffffff', sunY: 0.22,
      far: '#6fbf73', near: '#4c9a52', ground: ['#7ed957', '#6fc94a'],
      road: ['#6b6257', '#625a4f'], rumble: ['#ffffff', '#f28c28'], lane: '#ffffff',
      fog: '#d9f2e2', objects: ['terrace', 'hut', 'tree', 'terrace', 'sign'],
      night: false,
    },
    sections: [
      [40, 40, 40, 1, 16], [60, 60, 60, -2, 22], [40, 40, 40, 0, -18],
      [50, 50, 50, 3, 12], [60, 60, 60, -4, -10], [40, 40, 40, 2, 20],
      [50, 50, 50, 0, -22], [60, 60, 60, 4, 8], [40, 40, 40, -3, 14],
      [50, 50, 50, 1, -12], [60, 60, 60, -2, 18], [40, 40, 40, 0, -14],
    ],
  },
  {
    id: 'gunung', name: 'Gunung Api', sub: 'Lava membara, batu hitam',
    laps: 3, seed: 5505, shortcutAt: 0.58, shortcutSide: 1,
    theme: {
      sky: ['#3d0c02', '#8a2a0a', '#ff8c42'], sun: '#ffd23f', sunY: 0.34,
      far: '#5c1a08', near: '#3d1006', ground: ['#4a2c20', '#40261b'],
      road: ['#3f3a3a', '#383333'], rumble: ['#ffd23f', '#e33f2e'], lane: '#ffb400',
      fog: '#7a3418', objects: ['lava', 'rock', 'lava', 'deadTree', 'rock'],
      night: false,
    },
    sections: [
      [40, 40, 40, 0, 10], [50, 50, 50, 4, 20], [40, 40, 40, -2, -14],
      [60, 60, 60, -5, 16], [40, 40, 40, 0, -20], [50, 50, 50, 3, 12],
      [60, 60, 60, 5, -8], [40, 40, 40, -3, 22], [50, 50, 50, 0, -16],
      [60, 60, 60, -4, 10], [40, 40, 40, 2, -12], [50, 50, 50, -1, 6],
    ],
  },
  {
    id: 'pelabuhan', name: 'Kota Pelabuhan', sub: 'Kontainer warna-warni & crane',
    laps: 3, seed: 6606, shortcutAt: 0.34, shortcutSide: -1,
    theme: {
      sky: ['#274b8f', '#5b8fd6', '#ffd9a0'], sun: '#ffe9b8', sunY: 0.28,
      far: '#3d5a80', near: '#2c4464', ground: ['#7a7f8a', '#6e737e'],
      road: ['#4a4f5a', '#444954'], rumble: ['#ffffff', '#2470e0'], lane: '#ffffff',
      fog: '#c3d6ee', objects: ['container', 'crate', 'lamp', 'container', 'crane'],
      night: false,
    },
    sections: [
      [50, 50, 50, 0, 0], [40, 40, 40, 5, 6], [50, 50, 50, 0, 0],
      [60, 60, 60, -4, 10], [40, 40, 40, 2, -6], [50, 50, 50, -5, 8],
      [60, 60, 60, 0, 0], [40, 40, 40, 4, 12], [50, 50, 50, -2, -10],
      [60, 60, 60, 3, 6], [40, 40, 40, -4, 0], [50, 50, 50, 1, -4],
    ],
  },
];

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);

// Bangun daftar segmen lengkap dari definisi track.
// Hasil: { def, segments, trackLength, segmentLength, itemRows, coinRows, minimap }
export function buildTrack(def) {
  const segments = [];
  const rng = seededRandom(def.seed);
  let lastY = 0;

  const addSegment = (curve, y) => {
    const n = segments.length;
    segments.push({
      index: n,
      curve,
      p1: { world: { y: lastY, z: n * ROAD.segmentLength }, camera: {}, screen: {} },
      p2: { world: { y, z: (n + 1) * ROAD.segmentLength }, camera: {}, screen: {} },
      band: Math.floor(n / ROAD.rumbleLength) % 2,
      sprites: [],
      boxes: [],
      coins: [],
      shortcut: false,
      fog: 0,
      clip: 0,
      looped: false,
    });
    lastY = y;
  };

  const addSection = (enter, hold, leave, curve, hill) => {
    const startY = lastY;
    const endY = startY + hill * ROAD.segmentLength;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++)
      addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++)
      addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++)
      addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  };

  // Section diskalakan 0.82 supaya 3 lap selesai ~2,5-3 menit.
  for (const [enter, hold, leave, curve, hill] of def.sections)
    addSection(Math.round(enter * 0.82), Math.round(hold * 0.82),
      Math.round(leave * 0.82), curve, hill);

  const count = segments.length;
  const trackLength = count * ROAD.segmentLength;

  // Tutup loop ketinggian: paksa segmen terakhir kembali ke y awal secara halus.
  const y0 = segments[0].p1.world.y;
  const yEnd = segments[count - 1].p2.world.y;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const fix = (yEnd - y0) * t;
    segments[i].p1.world.y -= fix;
    segments[i].p2.world.y -= (yEnd - y0) * ((i + 1) / count);
  }

  // Section jalur pintas: ~55 segmen di sisi tertentu, ditandai untuk
  // render (strip tanah lebar) dan fisika (progres ekstra, tidak lambat).
  const scStart = Math.floor(count * def.shortcutAt);
  const scLen = 55;
  for (let i = 0; i < scLen; i++) segments[(scStart + i) % count].shortcut = true;

  // Objek pinggir jalan, deterministik per track.
  const kinds = def.theme.objects;
  for (let i = 6; i < count; i += 2) {
    if (rng() < 0.72) {
      const side = rng() < 0.5 ? -1 : 1;
      segments[i].sprites.push({
        type: kinds[Math.floor(rng() * kinds.length)],
        offset: side * (1.7 + rng() * 2.6),
        scale: 0.8 + rng() * 0.9,
        hue: rng(),
      });
    }
    if (rng() < 0.30) {
      const side = rng() < 0.5 ? -1 : 1;
      segments[i].sprites.push({
        type: kinds[Math.floor(rng() * kinds.length)],
        offset: side * (1.35 + rng() * 0.5),
        scale: 0.55 + rng() * 0.5,
        hue: rng(),
      });
    }
  }
  // Gerbang start/finish + papan jalur pintas.
  segments[2].sprites.push({ type: 'gantry', offset: 0, scale: 1, hue: 0 });
  segments[(scStart - 4 + count) % count].sprites.push({
    type: 'shortcutSign', offset: def.shortcutSide * 1.45, scale: 1, hue: 0,
  });

  // Barisan kotak item: 3 kotak melintang, tiap ~105 segmen.
  const itemRows = [];
  for (let i = 70; i < count - 10; i += 105) {
    for (const off of [-0.62, 0, 0.62])
      segments[i].boxes.push({ offset: off, taken: false, respawn: 0 });
    itemRows.push(i);
  }
  // Barisan koin: garis 6 koin mengikuti lengkung, tiap ~64 segmen.
  const coinRows = [];
  for (let i = 36; i < count - 10; i += 64) {
    const baseOff = clamp(-segments[i].curve * 0.14, -0.7, 0.7);
    for (let k = 0; k < 6; k++) {
      const seg = segments[(i + k * 3) % count];
      seg.coins.push({ offset: clamp(baseOff + Math.sin(k * 0.9) * 0.25, -0.85, 0.85), taken: false });
    }
    coinRows.push(i);
  }

  return {
    def, segments, trackLength,
    segmentLength: ROAD.segmentLength,
    itemRows, coinRows,
    shortcutStart: scStart, shortcutLength: scLen,
    minimap: buildMinimap(segments),
  };
}

// Integrasikan kurva menjadi bentuk track 2D untuk minimap HUD.
function buildMinimap(segments) {
  const pts = [];
  let x = 0, y = 0, heading = -Math.PI / 2;
  const step = 6;
  for (let i = 0; i < segments.length; i += step) {
    heading += segments[i].curve * 0.0035 * step;
    x += Math.cos(heading) * step;
    y += Math.sin(heading) * step;
    pts.push({ x, y, seg: i });
  }
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const w = Math.max(1, maxX - minX), h = Math.max(1, maxY - minY);
  for (const p of pts) { p.nx = (p.x - minX) / w; p.ny = (p.y - minY) / h; }
  return pts;
}

export function segmentAt(track, dist) {
  const len = track.trackLength;
  const wrapped = ((dist % len) + len) % len;
  return track.segments[Math.floor(wrapped / track.segmentLength) % track.segments.length];
}
