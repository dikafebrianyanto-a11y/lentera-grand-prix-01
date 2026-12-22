// HUD balapan: posisi besar, lap, waktu + best lap, speedometer, slot item,
// minimap dengan titik kart, tabel posisi mini, bar charge drift, pesan tengah.

import { VIEW, ITEMS, clamp, formatTime } from './config.js';
import { roundRect } from './render.js';

const W = VIEW.width, H = VIEW.height;

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.fillStyle = `rgba(10,14,28,${alpha})`;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#ffffff', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = Math.max(2, size / 9);
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawHUD(ctx, state) {
  const { player, racers, track } = state;
  const total = racers.length;

  // ---- kiri atas: posisi raksasa + lap ----
  panel(ctx, 14, 12, 172, 96);
  const posColor = player.position === 1 ? '#ffd23f' : player.position <= 3 ? '#7CFC9A' : '#ffffff';
  text(ctx, `${player.position}`, 30, 78, 62, posColor, 'left', 900);
  text(ctx, `/ ${total}`, 92, 78, 30, '#cfd8ea', 'left', 800);
  text(ctx, 'POSISI', 30, 100, 15, '#9fb4d8', 'left', 700);
  text(ctx, `LAP ${Math.min(player.lap, track.def.laps)}/${track.def.laps}`, 104, 100, 19, '#ffffff', 'left', 900);
  if (player.lap >= track.def.laps && !player.finished)
    text(ctx, 'LAP TERAKHIR!', 104, 34, 15, '#ff8c42', 'left', 900);

  // ---- tengah atas: waktu ----
  panel(ctx, W / 2 - 108, 12, 216, 62);
  text(ctx, formatTime(state.raceTime), W / 2, 44, 30, '#ffffff', 'center', 900);
  text(ctx, `TERBAIK ${formatTime(player.bestLap)}`, W / 2, 66, 14, '#9fb4d8', 'center', 700);

  // ---- kanan atas: koin + minimap ----
  panel(ctx, W - 196, 12, 182, 150);
  text(ctx, `🪙 ${state.coinsCollected}`, W - 182, 42, 22, '#ffd23f', 'left', 900);
  text(ctx, track.def.name.toUpperCase(), W - 28, 42, 13, '#9fb4d8', 'right', 700);
  drawMinimap(ctx, state, W - 182, 52, 154, 100);

  // ---- tabel posisi mini (kanan, di bawah minimap) ----
  const sorted = [...racers].sort((a, b) => a.position - b.position);
  panel(ctx, W - 196, 170, 182, 8 + total * 21, 0.45);
  sorted.forEach((r, i) => {
    const y = 192 + i * 21;
    ctx.fillStyle = r.style.color;
    roundRect(ctx, W - 186, y - 12, 14, 14, 4); ctx.fill();
    const label = `${r.position}. ${r.name}${r.finished ? ' 🏁' : ''}`;
    text(ctx, label, W - 166, y, 14, r.isPlayer ? '#ffd23f' : '#e8eefc', 'left', r.isPlayer ? 900 : 600);
  });

  // ---- kiri bawah: slot item ----
  const slotX = 18, slotY = H - 118, slotS = 92;
  panel(ctx, slotX, slotY, slotS, slotS, 0.6);
  if (player.item) {
    const def = ITEMS[player.item];
    ctx.fillStyle = def.color + '55';
    roundRect(ctx, slotX + 6, slotY + 6, slotS - 12, slotS - 12, 12); ctx.fill();
    const pulse = 1 + Math.sin(state.time * 6) * 0.06;
    ctx.save();
    ctx.translate(slotX + slotS / 2, slotY + slotS / 2 - 8);
    ctx.scale(pulse, pulse);
    ctx.font = '46px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(def.icon, 0, 0);
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
    text(ctx, def.name.toUpperCase(), slotX + slotS / 2, slotY + slotS - 10, 11.5, '#ffffff', 'center', 800);
    text(ctx, 'SPASI = PAKAI', slotX + slotS / 2, slotY - 8, 13, '#ffd23f', 'center', 800);
  } else {
    text(ctx, '?', slotX + slotS / 2, slotY + 58, 44, 'rgba(255,255,255,0.35)', 'center', 900);
    text(ctx, 'KOTAK ITEM', slotX + slotS / 2, slotY + slotS - 10, 11.5, '#9fb4d8', 'center', 700);
  }
  // Indikator efek aktif
  let fx = slotX + slotS + 12;
  const effects = [
    [player.shieldT, '⭐ PERISAI', '#ffd23f'],
    [player.magnetT, '🧲 MAGNET', '#ff8fb3'],
    [player.boostT, '🔥 BOOST', '#ff8c42'],
  ];
  for (const [t, label, color] of effects) {
    if (t > 0) { text(ctx, `${label} ${t.toFixed(0)}s`, fx, H - 96, 15, color, 'left', 800); fx += 128; }
  }

  // ---- kanan bawah: speedometer ----
  drawSpeedometer(ctx, state);

  // ---- bar charge drift (tengah bawah, di atas kart) ----
  if (player.drifting || player.driftCharge > 0.02) {
    const bw = 280, bx = W / 2 - bw / 2, by = H - 148;
    panel(ctx, bx - 8, by - 24, bw + 16, 46, 0.5);
    text(ctx, player.driftTier >= 2 ? 'DRIFT BOOST ORANYE!' : player.driftTier >= 1 ? 'DRIFT BOOST BIRU!' : 'DRIFT…',
      W / 2, by - 6, 15, player.driftTier >= 2 ? '#ff8c1a' : player.driftTier >= 1 ? '#37b6ff' : '#ffffff', 'center', 900);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, bx, by + 2, bw, 13, 7); ctx.fill();
    const fill = clamp(player.driftCharge / 1.7, 0, 1);
    ctx.fillStyle = player.driftTier >= 2 ? '#ff8c1a' : player.driftTier >= 1 ? '#37b6ff' : '#cfd8ea';
    if (fill > 0.01) { roundRect(ctx, bx, by + 2, bw * fill, 13, 7); ctx.fill(); }
    // Penanda tier
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx + bw * (0.75 / 1.7) - 1, by, 2, 17);
  }

  // Label jalur pintas / offroad
  if (player.inShortcut)
    text(ctx, '⚡ JALAN PINTAS! ⚡', W / 2, 108, 24, '#ffd23f', 'center', 900);
  else if (player.offroad && player.speed > 1500)
    text(ctx, 'DI LUAR ASPAL — LAMBAT!', W / 2, 108, 19, '#ff8c42', 'center', 800);

  // ---- pesan tengah besar (countdown, LAP TERAKHIR, FINISH, item) ----
  if (state.centerMessage && state.centerMessageT > 0) {
    const msg = state.centerMessage;
    const scaleIn = clamp(1 - state.centerMessageT / (msg.duration || 1.6), 0, 1);
    const pop = 1 + Math.max(0, 0.35 - scaleIn) * 1.4;
    ctx.save();
    ctx.translate(W / 2, H * 0.36);
    ctx.scale(pop, pop);
    ctx.globalAlpha = clamp(state.centerMessageT / 0.35, 0, 1);
    text(ctx, msg.text, 0, 0, msg.size || 64, msg.color || '#ffffff', 'center', 900);
    if (msg.sub) text(ctx, msg.sub, 0, 38, 21, '#e8eefc', 'center', 700);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

function drawMinimap(ctx, state, x, y, w, h) {
  const pts = state.track.minimap;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const px = x + p.nx * w, py = y + p.ny * h;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(20,26,44,0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Titik start
  if (pts.length) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + pts[0].nx * w - 3, y + pts[0].ny * h - 3, 6, 6);
  }
  // Titik kart: pemain kuning besar, rival warna bodinya.
  const segLen = state.track.segmentLength;
  const totalSegs = state.track.segments.length;
  for (const r of state.racers) {
    const wrapped = ((r.dist % state.track.trackLength) + state.track.trackLength) % state.track.trackLength;
    const segIdx = Math.floor(wrapped / segLen);
    const idx = Math.min(pts.length - 1, Math.floor((segIdx / totalSegs) * pts.length));
    const p = pts[idx];
    if (!p) continue;
    const px = x + p.nx * w, py = y + p.ny * h;
    ctx.fillStyle = r.isPlayer ? '#ffd23f' : r.style.color;
    ctx.beginPath();
    ctx.arc(px, py, r.isPlayer ? 5 : 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

function drawSpeedometer(ctx, state) {
  const cx = W - 104, cy = H - 92, r = 72;
  const kmh = Math.round((state.player.speed / 6300) * 126);
  const pct = clamp(state.player.speed / 9200, 0, 1);
  panel(ctx, cx - r - 14, cy - r - 16, (r + 14) * 2, r + 78, 0.5);
  // Busur latar
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.85, Math.PI * 2.15); ctx.stroke();
  // Busur kecepatan
  const grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  grad.addColorStop(0, '#37b6ff'); grad.addColorStop(0.6, '#ffd23f'); grad.addColorStop(1, '#ff4b2e');
  ctx.strokeStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.85, Math.PI * (0.85 + 1.3 * pct));
  ctx.stroke();
  text(ctx, `${kmh}`, cx, cy + 16, 42, '#ffffff', 'center', 900);
  text(ctx, 'km/jam', cx, cy + 38, 14, '#9fb4d8', 'center', 700);
  if (state.player.boostT > 0)
    text(ctx, 'BOOST!', cx, cy - r - 24, 16, '#ff8c42', 'center', 900);
}
