// Render pseudo-3D: langit + parallax per tema, jalan segmen (kurva & bukit),
// sprite pinggir jalan vektor, kotak item, koin, proyektil, minyak, dan kart.
// Semua digambar canvas — tanpa gambar eksternal.

import { VIEW, ROAD, clamp, lerp } from './config.js';

const W = VIEW.width, H = VIEW.height;

function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = ROAD.cameraDepth / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + (p.screen.scale * p.camera.x * W) / 2);
  p.screen.y = Math.round(H / 2 - (p.screen.scale * p.camera.y * H) / 2);
  p.screen.w = Math.round((p.screen.scale * ROAD.roadWidth * W) / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function fogRect(ctx, x, y, w, h, fog, color) {
  if (fog <= 0.01) return;
  ctx.globalAlpha = clamp(fog, 0, 1);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = 1;
}

// ---------- langit & latar parallax ----------
export function drawBackdrop(ctx, theme, skyOffset, hillOffset, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, theme.sky[0]);
  grad.addColorStop(0.55, theme.sky[1]);
  grad.addColorStop(1, theme.sky[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Bintang untuk tema malam
  if (theme.night) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 137.5 + skyOffset * 12) % W + W) % W;
      const sy = (i * 53.7) % (H * 0.42);
      ctx.globalAlpha = 0.35 + ((i * 7) % 10) / 16;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // Matahari / bulan
  const sunX = W * 0.78 - (skyOffset % 1) * 30;
  const sunY = H * theme.sunY;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 110);
  glow.addColorStop(0, theme.sun);
  glow.addColorStop(0.35, theme.sun + '88');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sunX, sunY, 110, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = theme.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, theme.night ? 26 : 34, 0, Math.PI * 2); ctx.fill();
  if (theme.night) { // kawah bulan
    ctx.fillStyle = '#d9d2f2';
    ctx.beginPath(); ctx.arc(sunX - 8, sunY - 4, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sunX + 9, sunY + 8, 4, 0, Math.PI * 2); ctx.fill();
  }

  // Awan melayang (bukan malam)
  if (!theme.night) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 6; i++) {
      const cx = (((i * 211 + time * 6 - skyOffset * 220) % (W + 260)) + W + 260) % (W + 260) - 130;
      const cy = 34 + (i % 3) * 38;
      cloud(ctx, cx, cy, 34 + (i % 3) * 14);
    }
  }

  // Dua lapis siluet bukit/kota yang bergeser mengikuti kurva (parallax).
  hillLayer(ctx, theme.far, H * 0.52, 46, hillOffset * 0.35, 0.9);
  hillLayer(ctx, theme.near, H * 0.575, 34, hillOffset * 0.7, 1.7);
}

function cloud(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
  ctx.arc(x + r * 0.55, y + 4, r * 0.42, 0, Math.PI * 2);
  ctx.arc(x - r * 0.55, y + 5, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
}

function hillLayer(ctx, color, baseY, amp, offset, freq) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.62);
  for (let x = 0; x <= W; x += 16) {
    const y = baseY - Math.abs(Math.sin((x / W) * Math.PI * freq + offset)) * amp
      - Math.sin((x / W) * Math.PI * freq * 2.7 + offset * 1.6) * amp * 0.3;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H * 0.62);
  ctx.closePath();
  ctx.fill();
}

// ---------- satu segmen jalan ----------
function renderSegment(ctx, theme, seg, x1, y1, w1, x2, y2, w2, isStart) {
  const band = seg.band;
  const r1 = w1 / 7, r2 = w2 / 7;       // lebar bahu (rumble)
  const l1 = w1 / 36, l2 = w2 / 36;     // lebar garis lajur

  // Tanah / rumput / pasir
  ctx.fillStyle = theme.ground[band];
  ctx.fillRect(0, y2, W, y1 - y2);

  // Strip tanah jalur pintas di sisi resmi (lebih lebar, warna tanah).
  if (seg.shortcut) {
    const side = seg.shortcutSide || 1;
    const sw1 = w1 * 1.15, sw2 = w2 * 1.15;
    if (side > 0) polygon(ctx, x1 + w1, y1, x1 + w1 + sw1, y1, x2 + w2 + sw2, y2, x2 + w2, y2, '#b07a3f');
    else polygon(ctx, x1 - w1 - sw1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - sw2, y2, '#b07a3f');
  }

  // Bahu jalan
  polygon(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, theme.rumble[band]);
  polygon(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, theme.rumble[band]);
  // Aspal (garis start = papan catur)
  if (isStart) {
    const cols = 8;
    for (let c = 0; c < cols; c++) {
      const t1a = -1 + (c / cols) * 2, t1b = -1 + ((c + 1) / cols) * 2;
      polygon(ctx,
        x1 + w1 * t1a, y1, x1 + w1 * t1b, y1,
        x2 + w2 * t1b, y2, x2 + w2 * t1a, y2,
        (c + band) % 2 ? '#f5f5f5' : '#22242a');
    }
  } else {
    polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, theme.road[band]);
    // Garis lajur putus-putus
    if (band === 0) {
      for (const laneX of [-0.34, 0.34]) {
        polygon(ctx,
          x1 + w1 * laneX - l1, y1, x1 + w1 * laneX + l1, y1,
          x2 + w2 * laneX + l2, y2, x2 + w2 * laneX - l2, y2, theme.lane);
      }
    }
  }
  fogRect(ctx, 0, y2, W, y1 - y2, seg.fog, theme.fog);
}

// ---------- sprite pinggir jalan (vektor) ----------
function drawRoadside(ctx, type, x, y, size, hue, time) {
  const s = size;
  if (s < 3) return;
  ctx.save();
  ctx.translate(x, y);
  switch (type) {
    case 'palm': {
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = s * 0.07;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 0.12, -s * 0.6, s * 0.3, -s * 1.05); ctx.stroke();
      ctx.strokeStyle = '#1fae5f'; ctx.lineWidth = s * 0.06;
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI * (0.08 + i * 0.17);
        ctx.beginPath();
        ctx.moveTo(s * 0.3, -s * 1.05);
        ctx.quadraticCurveTo(s * 0.3 + Math.cos(a) * s * 0.5, -s * 1.05 + Math.sin(a) * s * 0.42,
          s * 0.3 + Math.cos(a) * s * 0.78, -s * 1.05 + Math.sin(a) * s * 0.42 + s * 0.3);
        ctx.stroke();
      }
      ctx.fillStyle = '#6b4423';
      ctx.beginPath(); ctx.arc(s * 0.24, -s * 0.98, s * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * 0.38, -s * 0.96, s * 0.08, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'umbrella': {
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = s * 0.05;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.8); ctx.stroke();
      const cols = ['#ff5fa2', '#37e0ff', '#ffd23f'];
      ctx.fillStyle = cols[Math.floor(hue * 3) % 3];
      ctx.beginPath(); ctx.moveTo(-s * 0.75, -s * 0.72);
      ctx.quadraticCurveTo(0, -s * 1.35, s * 0.75, -s * 0.72);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'tree': case 'deadTree': {
      ctx.fillStyle = type === 'deadTree' ? '#2b2118' : '#6b4423';
      ctx.fillRect(-s * 0.06, -s * 0.55, s * 0.12, s * 0.55);
      if (type === 'tree') {
        ctx.fillStyle = hue < 0.5 ? '#1e7a3d' : '#27a34f';
        for (const [ox, oy, r] of [[0, -1.0, 0.52], [-0.34, -0.72, 0.38], [0.34, -0.72, 0.38]]) {
          ctx.beginPath(); ctx.arc(ox * s, oy * s, r * s, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        ctx.strokeStyle = '#2b2118'; ctx.lineWidth = s * 0.05;
        for (const a of [-2.4, -1.9, -1.2, -0.7]) {
          ctx.beginPath(); ctx.moveTo(0, -s * 0.5);
          ctx.lineTo(Math.cos(a) * s * 0.7, -s * 0.5 + Math.sin(a) * s * 0.7); ctx.stroke();
        }
      }
      break;
    }
    case 'fern': {
      ctx.strokeStyle = '#2ecc71'; ctx.lineWidth = s * 0.05;
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI * (0.12 + i * 0.13);
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(Math.cos(a) * s * 0.4, Math.sin(a) * s * 0.6,
          Math.cos(a) * s * 0.75, Math.sin(a) * s * 0.6 + s * 0.18);
        ctx.stroke();
      }
      break;
    }
    case 'rock': {
      ctx.fillStyle = hue < 0.5 ? '#7d828c' : '#5f646e';
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, 0); ctx.lineTo(-s * 0.3, -s * 0.55); ctx.lineTo(s * 0.15, -s * 0.8);
      ctx.lineTo(s * 0.55, -s * 0.3); ctx.lineTo(s * 0.5, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, -s * 0.55); ctx.lineTo(s * 0.15, -s * 0.8); ctx.lineTo(s * 0.2, -s * 0.3);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'lantern': {
      ctx.strokeStyle = '#1a1030'; ctx.lineWidth = s * 0.06;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 1.5); ctx.stroke();
      const cols = ['#ff5fa2', '#ffd23f', '#37e0ff', '#ff8c42'];
      const col = cols[Math.floor(hue * 4) % 4];
      const flicker = 0.85 + Math.sin(time * 6 + hue * 20) * 0.15;
      const glow = ctx.createRadialGradient(0, -s * 1.35, 2, 0, -s * 1.35, s * 0.85);
      glow.addColorStop(0, col); glow.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.55 * flicker;
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, -s * 1.35, s * 0.85, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(0, -s * 1.35, s * 0.26, s * 0.34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff7d6';
      ctx.beginPath(); ctx.ellipse(0, -s * 1.35, s * 0.13, s * 0.2, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'stall': {
      ctx.fillStyle = '#4a2c14'; ctx.fillRect(-s * 0.6, -s * 0.55, s * 1.2, s * 0.55);
      const cols = ['#e33f2e', '#2470e0', '#1fae5f'];
      ctx.fillStyle = cols[Math.floor(hue * 3) % 3];
      ctx.beginPath();
      ctx.moveTo(-s * 0.78, -s * 0.55); ctx.lineTo(0, -s * 1.15); ctx.lineTo(s * 0.78, -s * 0.55);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd23f';
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(i * s * 0.24, -s * 0.38, s * 0.07, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case 'banner': {
      ctx.fillStyle = '#2c1e4a'; ctx.fillRect(-s * 0.05, -s * 1.6, s * 0.1, s * 1.6);
      ctx.fillStyle = hue < 0.5 ? '#ff5fa2' : '#37e0ff';
      ctx.fillRect(0, -s * 1.6, s * 0.62, s * 0.85);
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.max(6, s * 0.4)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('★', s * 0.31, -s * 1.02);
      break;
    }
    case 'terrace': {
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? '#5cb85c' : '#7ed957';
        const wHalf = s * (1.15 - i * 0.22);
        ctx.fillRect(-wHalf, -s * 0.22 * (i + 1), wHalf * 2, s * 0.22);
        ctx.fillStyle = 'rgba(120,200,255,0.55)';
        ctx.fillRect(-wHalf, -s * 0.22 * (i + 1), wHalf * 2, s * 0.05);
      }
      break;
    }
    case 'hut': {
      ctx.fillStyle = '#a9743a'; ctx.fillRect(-s * 0.5, -s * 0.6, s, s * 0.6);
      ctx.fillStyle = '#6b4423';
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, -s * 0.6); ctx.lineTo(0, -s * 1.2); ctx.lineTo(s * 0.72, -s * 0.6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3d2812'; ctx.fillRect(-s * 0.16, -s * 0.45, s * 0.32, s * 0.45);
      break;
    }
    case 'lava': {
      const pulse = 0.8 + Math.sin(time * 3 + hue * 12) * 0.2;
      ctx.fillStyle = '#2b1a12';
      ctx.beginPath();
      ctx.moveTo(-s * 0.6, 0); ctx.lineTo(-s * 0.25, -s * 0.7); ctx.lineTo(s * 0.3, -s * 0.85);
      ctx.lineTo(s * 0.6, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,${Math.floor(90 + pulse * 60)},20,${pulse})`;
      ctx.beginPath();
      ctx.moveTo(-s * 0.18, -s * 0.1); ctx.lineTo(0, -s * 0.62); ctx.lineTo(s * 0.2, -s * 0.15);
      ctx.lineTo(s * 0.05, 0); ctx.closePath(); ctx.fill();
      break;
    }
    case 'container': {
      const cols = ['#e33f2e', '#2470e0', '#1fae5f', '#f28c28', '#8e44ec'];
      ctx.fillStyle = cols[Math.floor(hue * 5) % 5];
      ctx.fillRect(-s * 0.95, -s * 0.78, s * 1.9, s * 0.78);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = Math.max(1, s * 0.03);
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(i * s * 0.26, -s * 0.78); ctx.lineTo(i * s * 0.26, 0); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = `bold ${Math.max(6, s * 0.3)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('LGP', 0, -s * 0.3);
      break;
    }
    case 'crate': {
      ctx.fillStyle = '#b07a3f'; ctx.fillRect(-s * 0.45, -s * 0.8, s * 0.9, s * 0.8);
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = Math.max(1, s * 0.05);
      ctx.strokeRect(-s * 0.45, -s * 0.8, s * 0.9, s * 0.8);
      ctx.beginPath();
      ctx.moveTo(-s * 0.45, -s * 0.8); ctx.lineTo(s * 0.45, 0);
      ctx.moveTo(s * 0.45, -s * 0.8); ctx.lineTo(-s * 0.45, 0);
      ctx.stroke();
      break;
    }
    case 'lamp': {
      ctx.strokeStyle = '#333a45'; ctx.lineWidth = s * 0.06;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 1.5); ctx.lineTo(s * 0.4, -s * 1.5); ctx.stroke();
      ctx.fillStyle = '#ffe9a3';
      ctx.beginPath(); ctx.arc(s * 0.45, -s * 1.45, s * 0.13, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'crane': {
      ctx.strokeStyle = '#e33f2e'; ctx.lineWidth = s * 0.09;
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, 0); ctx.lineTo(-s * 0.3, -s * 2.1); ctx.lineTo(s * 1.2, -s * 2.1);
      ctx.moveTo(-s * 0.3, -s * 2.1); ctx.lineTo(-s * 0.9, -s * 1.7);
      ctx.stroke();
      ctx.lineWidth = s * 0.03; ctx.strokeStyle = '#333a45';
      ctx.beginPath(); ctx.moveTo(s * 0.9, -s * 2.1); ctx.lineTo(s * 0.9, -s * 1.35); ctx.stroke();
      ctx.fillStyle = '#2470e0'; ctx.fillRect(s * 0.55, -s * 1.35, s * 0.7, s * 0.4);
      break;
    }
    case 'sign': {
      ctx.fillStyle = '#6b4423'; ctx.fillRect(-s * 0.05, -s * 0.9, s * 0.1, s * 0.9);
      ctx.fillStyle = '#173a7a';
      roundRect(ctx, -s * 0.55, -s * 1.35, s * 1.1, s * 0.5, s * 0.08); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.max(6, s * 0.3)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('LGP →', 0, -s * 0.98);
      break;
    }
    case 'shortcutSign': {
      ctx.fillStyle = '#6b4423'; ctx.fillRect(-s * 0.06, -s * 1.1, s * 0.12, s * 1.1);
      ctx.fillStyle = '#ffb400';
      roundRect(ctx, -s * 0.95, -s * 1.75, s * 1.9, s * 0.68, s * 0.1); ctx.fill();
      ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = Math.max(1, s * 0.04); ctx.stroke();
      ctx.fillStyle = '#4a2c00';
      ctx.font = `bold ${Math.max(7, s * 0.34)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('JALAN PINTAS!', 0, -s * 1.28);
      break;
    }
    case 'gantry': {
      // Digambar terpisah sebagai gerbang melintang (lihat drawGantry).
      break;
    }
    default: break;
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// Gerbang start/finish melintang di atas jalan.
function drawGantry(ctx, x, y, roadHalfW, scale) {
  const postH = roadHalfW * 1.15;
  const postW = Math.max(3, roadHalfW * 0.07);
  ctx.fillStyle = '#22242a';
  ctx.fillRect(x - roadHalfW - postW, y - postH, postW, postH);
  ctx.fillRect(x + roadHalfW, y - postH, postW, postH);
  // Banner papan catur
  const bannerH = Math.max(8, roadHalfW * 0.34);
  const cols = 12, rows = 2;
  const bw = (roadHalfW * 2 + postW * 2) / cols;
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    ctx.fillStyle = (c + r) % 2 ? '#f5f5f5' : '#22242a';
    ctx.fillRect(x - roadHalfW - postW + c * bw, y - postH + r * (bannerH / rows), bw + 1, bannerH / rows + 1);
  }
  if (scale > 0.0012) {
    ctx.fillStyle = '#ffb400';
    ctx.font = `900 ${Math.max(10, roadHalfW * 0.3)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 4;
    const label = '🏁 LENTERA GP';
    ctx.strokeText(label, x, y - postH - bannerH * 0.25);
    ctx.fillText(label, x, y - postH - bannerH * 0.25);
  }
}

// ---------- kart vektor (tampak belakang 3/4) ----------
export function drawKart(ctx, x, y, w, style, opts = {}) {
  const { steer = 0, drift = 0, spinAngle = 0, shield = false, boost = 0,
    name = null, isPlayer = false, bounce = 0, time = 0 } = opts;
  const h = w * 0.62;
  ctx.save();
  ctx.translate(x, y + bounce);
  if (spinAngle) ctx.rotate(spinAngle);
  ctx.rotate(drift * 0.38 + steer * 0.06);

  // Bayangan
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, h * 0.06, w * 0.52, h * 0.16, 0, 0, Math.PI * 2); ctx.fill();

  // Api boost dari knalpot
  if (boost > 0) {
    const flame = (0.55 + Math.sin(time * 40) * 0.18) * w;
    for (const side of [-1, 1]) {
      const fx = side * w * 0.3;
      const grad = ctx.createLinearGradient(fx, 0, fx, flame * 0.5);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.3, boost >= 2 ? '#ff8c1a' : '#37b6ff');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.09, -h * 0.12);
      ctx.lineTo(fx + w * 0.09, -h * 0.12);
      ctx.lineTo(fx, flame * 0.5);
      ctx.closePath(); ctx.fill();
    }
  }

  // Ban belakang besar + ban depan
  ctx.fillStyle = '#15171c';
  for (const side of [-1, 1]) {
    roundRect(ctx, side * w * 0.5 - w * 0.13, -h * 0.52, w * 0.26, h * 0.52, w * 0.07); ctx.fill();
    roundRect(ctx, side * w * 0.38 - w * 0.09, -h * 0.78, w * 0.18, h * 0.34, w * 0.05); ctx.fill();
    ctx.fillStyle = '#c9ced6';
    ctx.beginPath(); ctx.arc(side * w * 0.5, -h * 0.26, w * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#15171c';
  }

  // Bodi kart
  ctx.fillStyle = style.color;
  roundRect(ctx, -w * 0.44, -h * 0.62, w * 0.88, h * 0.5, w * 0.14); ctx.fill();
  ctx.fillStyle = style.accent;
  roundRect(ctx, -w * 0.44, -h * 0.34, w * 0.88, h * 0.14, w * 0.06); ctx.fill();
  // Hidung depan
  ctx.fillStyle = style.color;
  ctx.beginPath();
  ctx.moveTo(-w * 0.3, -h * 0.62); ctx.lineTo(w * 0.3, -h * 0.62);
  ctx.lineTo(w * 0.18, -h * 0.92); ctx.lineTo(-w * 0.18, -h * 0.92);
  ctx.closePath(); ctx.fill();
  // Spoiler belakang
  ctx.fillStyle = style.accent;
  roundRect(ctx, -w * 0.52, -h * 1.02, w * 1.04, h * 0.16, w * 0.05); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(-w * 0.3, -h * 0.88, w * 0.08, h * 0.2);
  ctx.fillRect(w * 0.22, -h * 0.88, w * 0.08, h * 0.2);
  // Knalpot
  ctx.fillStyle = '#9aa1ad';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(side * w * 0.3, -h * 0.16, w * 0.075, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a3f47';
    ctx.beginPath(); ctx.arc(side * w * 0.3, -h * 0.16, w * 0.04, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9aa1ad';
  }

  // Pembalap: baju, lengan ke setir, helm
  ctx.fillStyle = style.accent;
  roundRect(ctx, -w * 0.2, -h * 1.06, w * 0.4, h * 0.5, w * 0.12); ctx.fill();
  ctx.strokeStyle = style.accent; ctx.lineWidth = w * 0.11; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.18, -h * 0.92);
    ctx.lineTo(side * w * 0.3 + steer * w * 0.05, -h * 0.72);
    ctx.stroke();
  }
  // Setir
  ctx.strokeStyle = '#22242a'; ctx.lineWidth = Math.max(2, w * 0.045);
  ctx.beginPath();
  ctx.ellipse(steer * w * 0.05, -h * 0.72, w * 0.17, h * 0.13, steer * 0.5, 0, Math.PI * 2);
  ctx.stroke();
  // Helm
  ctx.fillStyle = style.color;
  ctx.beginPath(); ctx.arc(0, -h * 1.22, w * 0.21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = style.accent;
  ctx.beginPath(); ctx.arc(0, -h * 1.22, w * 0.21, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(-w * 0.08, -h * 1.32, w * 0.06, h * 0.07, -0.5, 0, Math.PI * 2); ctx.fill();

  // Gelembung pelindung bintang
  if (shield) {
    ctx.strokeStyle = 'rgba(255,210,63,0.9)';
    ctx.lineWidth = Math.max(2, w * 0.03);
    ctx.fillStyle = 'rgba(255,210,63,0.14)';
    ctx.beginPath(); ctx.arc(0, -h * 0.62, w * 0.68, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();

  // Label nama di atas kart rival
  if (name && w > 34) {
    ctx.font = `bold ${clamp(w * 0.16, 10, 17)}px sans-serif`;
    ctx.textAlign = 'center';
    const ly = y - h * 1.62 + bounce;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 4;
    ctx.strokeText(name, x, ly);
    ctx.fillStyle = isPlayer ? '#ffd23f' : '#ffffff';
    ctx.fillText(name, x, ly);
  }
}

// Kotak item melayang berputar + koin emas.
function drawItemBox(ctx, x, y, size, time) {
  const bob = Math.sin(time * 3.2 + x * 0.01) * size * 0.12;
  const squash = Math.abs(Math.cos(time * 2.4 + x * 0.01)) * 0.55 + 0.45;
  ctx.save();
  ctx.translate(x, y - size * 0.9 + bob);
  ctx.scale(squash, 1);
  const grad = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  grad.addColorStop(0, '#7ce7ff');
  grad.addColorStop(0.5, '#37b6ff');
  grad.addColorStop(1, '#8e44ec');
  ctx.fillStyle = grad;
  roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.18); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.5, size * 0.07); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${size * 0.72}px sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, size * 0.04);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

function drawCoin(ctx, x, y, size, time) {
  const squash = Math.abs(Math.cos(time * 4 + x * 0.02)) * 0.8 + 0.2;
  ctx.save();
  ctx.translate(x, y - size * 0.75);
  ctx.scale(squash, 1);
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d99a06'; ctx.lineWidth = Math.max(1.5, size * 0.09); ctx.stroke();
  ctx.fillStyle = '#d99a06';
  ctx.font = `900 ${size * 0.5}px sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★', 0, size * 0.03);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

function drawProjectile(ctx, kind, x, y, size, time) {
  ctx.save();
  ctx.translate(x, y - size * 0.5);
  if (kind === 'shell') {
    ctx.rotate(time * 9);
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c98d4b';
    ctx.beginPath(); ctx.arc(-size * 0.14, -size * 0.14, size * 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5c3a17';
    for (const [ox, oy] of [[0.2, 0.1], [-0.05, 0.25], [0.05, -0.28]]) {
      ctx.beginPath(); ctx.arc(ox * size, oy * size, size * 0.09, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // Roket kembang api
    ctx.fillStyle = '#e33f2e';
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.65); ctx.lineTo(size * 0.24, -size * 0.1);
    ctx.lineTo(size * 0.24, size * 0.4); ctx.lineTo(-size * 0.24, size * 0.4);
    ctx.lineTo(-size * 0.24, -size * 0.1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(0, -size * 0.05, size * 0.12, 0, Math.PI * 2); ctx.fill();
    const flame = size * (0.5 + Math.sin(time * 34) * 0.16);
    const grad = ctx.createLinearGradient(0, size * 0.4, 0, size * 0.4 + flame);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.4, '#ff8c1a'); grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-size * 0.16, size * 0.4); ctx.lineTo(size * 0.16, size * 0.4);
    ctx.lineTo(0, size * 0.4 + flame); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawSlick(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(20,22,30,0.88)';
  ctx.beginPath(); ctx.ellipse(x, y, w * 0.5, w * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(120,90,255,0.5)';
  ctx.beginPath(); ctx.ellipse(x - w * 0.14, y - w * 0.03, w * 0.2, w * 0.06, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(80,220,255,0.45)';
  ctx.beginPath(); ctx.ellipse(x + w * 0.16, y + w * 0.02, w * 0.16, w * 0.05, 0.3, 0, Math.PI * 2); ctx.fill();
}

// ---------- render balapan penuh ----------
// state: { track, player, racers, items, position, time, skyOffset, hillOffset,
//          particles, shake }
export function renderRace(ctx, state) {
  const { track, player } = state;
  const theme = track.def.theme;
  const segments = track.segments;
  const segLen = track.segmentLength;
  const trackLength = track.trackLength;

  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 14, (Math.random() - 0.5) * state.shake * 10);
  }

  drawBackdrop(ctx, theme, state.skyOffset, state.hillOffset, state.time);

  const position = state.position;
  const baseSegment = segments[Math.floor(position / segLen) % segments.length];
  const basePercent = (position % segLen) / segLen;
  const playerSegment = segments[Math.floor((position + ROAD.playerZ) / segLen) % segments.length];
  const playerPercent = ((position + ROAD.playerZ) % segLen) / segLen;
  const playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);

  let maxY = H;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);

  for (let n = 0; n < ROAD.drawDistance; n++) {
    const seg = segments[(baseSegment.index + n) % segments.length];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.pow(n / ROAD.drawDistance, 2) * 0.92;
    seg.clip = maxY;
    seg.shortcutSide = track.def.shortcutSide;

    project(seg.p1, player.offset * ROAD.roadWidth - x,
      ROAD.cameraHeight + playerY, position - (seg.looped ? trackLength : 0));
    project(seg.p2, player.offset * ROAD.roadWidth - x - dx,
      ROAD.cameraHeight + playerY, position - (seg.looped ? trackLength : 0));

    x += dx;
    dx += seg.curve;

    if (seg.p1.camera.z <= ROAD.cameraDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY)
      continue;
    renderSegment(ctx, theme, seg,
      seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w,
      seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w,
      seg.index < 3);
    maxY = seg.p1.screen.y;
  }

  // Posisi layar untuk entitas pada jarak total tertentu (relatif pemain).
  const entityScreen = (dist, offset) => {
    const dz = dist - player.dist;
    if (dz < -ROAD.playerZ * 0.4 || dz > ROAD.drawDistance * segLen) return null;
    const wrapped = ((dist % trackLength) + trackLength) % trackLength;
    const seg = segments[Math.floor(wrapped / segLen) % segments.length];
    const pct = (wrapped % segLen) / segLen;
    const scale = lerp(seg.p1.screen.scale, seg.p2.screen.scale, pct);
    const sx = lerp(seg.p1.screen.x, seg.p2.screen.x, pct) + (scale * offset * ROAD.roadWidth * W) / 2;
    const sy = lerp(seg.p1.screen.y, seg.p2.screen.y, pct);
    return { x: sx, y: sy, scale, clip: seg.clip, seg };
  };

  // Sprite + pickup + entitas dari jauh ke dekat.
  for (let n = ROAD.drawDistance - 1; n >= 0; n--) {
    const seg = segments[(baseSegment.index + n) % segments.length];
    const scale = seg.p1.screen.scale;
    if (!scale || seg.p1.camera.z <= ROAD.cameraDepth) continue;

    for (const spr of seg.sprites) {
      const destX = seg.p1.screen.x + (scale * spr.offset * ROAD.roadWidth * W) / 2;
      const destY = seg.p1.screen.y;
      if (spr.type === 'gantry') {
        if (destY < seg.clip + 4) drawGantry(ctx, seg.p1.screen.x, destY, seg.p1.screen.w, scale);
        continue;
      }
      // Ukuran layar = scale * ukuran dunia * (H/2) untuk tinggi sprite.
      const size = scale * 1750 * spr.scale * (H / 2);
      if (destY > seg.clip + size * 0.2 && n > 2) continue;
      drawRoadside(ctx, spr.type, destX, destY, size, spr.hue, state.time);
      fogRect(ctx, destX - size, destY - size * 2, size * 2, size * 2, seg.fog * 0.85, theme.fog);
    }

    for (const box of seg.boxes) {
      if (box.taken) continue;
      const bx = seg.p1.screen.x + (scale * box.offset * ROAD.roadWidth * W) / 2;
      const size = scale * 700 * (W / 2);
      if (size > 4) drawItemBox(ctx, bx, seg.p1.screen.y, size, state.time);
    }
    for (const coin of seg.coins) {
      if (coin.taken) continue;
      const cx = seg.p1.screen.x + (scale * coin.offset * ROAD.roadWidth * W) / 2;
      const size = scale * 430 * (W / 2);
      if (size > 3) drawCoin(ctx, cx, seg.p1.screen.y, size, state.time);
    }
  }

  // Minyak & proyektil
  for (const slick of state.items.slicks) {
    const s = entityScreen(slick.dist, slick.offset);
    if (s) drawSlick(ctx, s.x, s.y, s.scale * 820 * (W / 2));
  }
  for (const pr of state.items.projectiles) {
    const s = entityScreen(pr.dist, pr.offset);
    if (s) drawProjectile(ctx, pr.kind, s.x, s.y, s.scale * 540 * (W / 2), state.time);
  }

  // Kart rival dari jauh ke dekat (pemain digambar terakhir, paling depan).
  const rivals = state.racers.filter((r) => !r.isPlayer)
    .map((r) => ({ r, s: entityScreen(r.dist, r.offset) }))
    .filter((e) => e.s)
    .sort((a, b) => b.r.dist - a.r.dist);
  for (const { r, s } of rivals) {
    const w = s.scale * 690 * (W / 2);
    if (w < 6) continue;
    drawKart(ctx, s.x, s.y, w, r.style, {
      steer: r.steer || 0,
      drift: r.drifting ? (r.steer || 0) : 0,
      spinAngle: r.spinT > 0 ? r.spinAngle : 0,
      shield: r.shieldT > 0,
      boost: r.boostT > 0 ? 1 : 0,
      name: r.name,
      bounce: Math.abs(Math.sin(state.time * 22 + r.dist * 0.01)) * w * 0.012 * (r.speed / 6000),
      time: state.time,
    });
  }

  // Partikel (asap drift, percikan, confetti)
  for (const pt of state.particles) {
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1) * 0.85;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (1.6 - pt.life / pt.maxLife), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Kart pemain: besar di bawah tengah, terasa dekat.
  const speedPct = player.speed / 6800;
  const playerW = 252 + speedPct * 26;
  const bounce = player.offroad && player.speed > 800
    ? (Math.random() - 0.5) * 7
    : Math.abs(Math.sin(state.time * 24)) * 2.2 * speedPct;
  drawKart(ctx, W / 2 + (player.steer || 0) * 14, H - 26, playerW, player.style, {
    steer: player.steer || 0,
    drift: player.drifting ? player.driftDir : 0,
    spinAngle: player.spinT > 0 ? player.spinAngle : 0,
    shield: player.shieldT > 0,
    boost: player.boostT > 0 ? (player.boostTier || 1) : 0,
    isPlayer: true,
    bounce,
    time: state.time,
  });

  // Vignette kecepatan saat boost
  if (player.boostT > 0) {
    const grad = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.85);
    grad.addColorStop(0, 'transparent');
    grad.addColorStop(1, player.boostTier >= 2 ? 'rgba(255,110,0,0.28)' : 'rgba(40,140,255,0.24)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  ctx.restore();
}
