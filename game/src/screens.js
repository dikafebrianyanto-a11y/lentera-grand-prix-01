// Layar non-balapan: menu utama, pilih track/cup, garasi/shop upgrade,
// hasil race (podium + poin + koin + grade), dan hasil akhir season.
// Tombol didaftarkan ke state.buttons untuk diklik mouse/sentuh.

import { VIEW, UPGRADES, MAX_UPGRADE_LEVEL, RIVALS, PLAYER_STYLE, formatTime, clamp } from './config.js';
import { TRACK_DEFS } from './tracks.js';
import { drawBackdrop, drawKart, roundRect } from './render.js';

const W = VIEW.width, H = VIEW.height;

function title(ctx, str, x, y, size, color = '#ffffff', align = 'center') {
  ctx.font = `900 ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.strokeStyle = 'rgba(8,10,24,0.75)';
  ctx.lineWidth = Math.max(3, size / 8);
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function body(ctx, str, x, y, size, color = '#e8eefc', align = 'center', weight = 600) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.strokeStyle = 'rgba(8,10,24,0.55)';
  ctx.lineWidth = 3;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function button(ctx, state, x, y, w, h, label, action, opts = {}) {
  const { color = '#ffb400', textColor = '#3a2400', size = 24, disabled = false, sub = null } = opts;
  const hover = state.mouse && state.mouse.x >= x && state.mouse.x <= x + w &&
    state.mouse.y >= y && state.mouse.y <= y + h;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = disabled ? 2 : 5;
  ctx.fillStyle = disabled ? '#5a6274' : color;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.restore();
  if (hover && !disabled) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRect(ctx, x, y, w, h, 16); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  title(ctx, label, x + w / 2, y + h / 2 + (sub ? -2 : size * 0.36), size, disabled ? '#cfd8ea' : textColor);
  if (sub) body(ctx, sub, x + w / 2, y + h / 2 + 24, 15, disabled ? '#aab6cc' : textColor, 'center', 700);
  if (!disabled) state.buttons.push({ x, y, w, h, action });
}

function panelBox(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(10,14,30,${alpha})`;
  roundRect(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2; ctx.stroke();
}

function starsRow(ctx, x, y, count, size = 20) {
  ctx.font = `${size}px sans-serif`;
  ctx.textAlign = 'left';
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < count ? '#ffd23f' : 'rgba(255,255,255,0.28)';
    ctx.fillText('★', x + i * (size + 2), y);
  }
}

// Latar menu: langit senja + jalan perspektif + barisan kart.
function menuBackdrop(ctx, state) {
  const theme = TRACK_DEFS[0].theme;
  drawBackdrop(ctx, theme, state.time * 0.02, state.time * 0.05, state.time);
  // Jalan menuju horizon
  ctx.fillStyle = '#f2d492';
  ctx.fillRect(0, H * 0.58, W, H * 0.42);
  ctx.fillStyle = '#565b66';
  ctx.beginPath();
  ctx.moveTo(W * 0.40, H * 0.58); ctx.lineTo(W * 0.60, H * 0.58);
  ctx.lineTo(W * 0.94, H); ctx.lineTo(W * 0.06, H);
  ctx.closePath(); ctx.fill();
  // Bahu merah-putih + garis tengah bergerak
  for (let i = 0; i < 9; i++) {
    const t = ((i / 9) + (state.time * 0.55) % (1 / 9)) % 1;
    const y = H * 0.58 + Math.pow(t, 1.7) * H * 0.42;
    const half = 0.10 * W + Math.pow(t, 1.7) * 0.34 * W;
    const segH = 3 + t * 16;
    ctx.fillStyle = i % 2 ? '#ffffff' : '#e33f2e';
    ctx.fillRect(W / 2 - half - 14 - t * 26, y, 14 + t * 26, segH);
    ctx.fillRect(W / 2 + half, y, 14 + t * 26, segH);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(W / 2 - 3 - t * 7, y, 6 + t * 14, segH * 0.7);
  }
  // Palem kiri-kanan
  ctx.fillStyle = 'rgba(20,90,50,0.9)';
  for (const [px, ps] of [[70, 1.15], [150, 0.8], [W - 80, 1.05], [W - 170, 0.7]]) {
    ctx.save(); ctx.translate(px, H * 0.72); ctx.scale(ps, ps);
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(0, 90); ctx.quadraticCurveTo(14, 0, 36, -70); ctx.stroke();
    ctx.strokeStyle = '#1fae5f'; ctx.lineWidth = 8;
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * (0.08 + i * 0.17);
      ctx.beginPath(); ctx.moveTo(36, -70);
      ctx.quadraticCurveTo(36 + Math.cos(a) * 62, -70 + Math.sin(a) * 52,
        36 + Math.cos(a) * 98, -70 + Math.sin(a) * 52 + 38);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawMenu(ctx, state) {
  state.buttons = [];
  menuBackdrop(ctx, state);
  const camp = state.campaign;
  const season = camp.ensureSeason();
  const nextTrack = TRACK_DEFS[Math.min(season.index, TRACK_DEFS.length - 1)];

  // Judul besar berlapis
  title(ctx, '🏮 LENTERA', W / 2, 92, 76, '#ffd23f');
  title(ctx, 'GRAND PRIX', W / 2, 158, 76, '#ffffff');
  body(ctx, 'Balapan kart 6 sirkuit • drift boost • item comeback • upgrade garasi', W / 2, 188, 18, '#ffffff', 'center', 700);

  // Barisan kart rival + pemain di depan
  const lineup = [RIVALS[0], RIVALS[3], null, RIVALS[1], RIVALS[4]];
  lineup.forEach((rival, i) => {
    const x = W / 2 + (i - 2) * 168;
    const isPlayer = rival === null;
    const style = isPlayer ? PLAYER_STYLE : rival;
    const bob = Math.abs(Math.sin(state.time * 5 + i * 1.3)) * 5;
    drawKart(ctx, x, H - 118 - bob, isPlayer ? 168 : 138, style, {
      name: isPlayer ? 'Kamu' : rival.name, isPlayer, time: state.time,
      boost: isPlayer ? 1 : 0,
    });
  });

  // Tombol utama BESAR — langsung main.
  button(ctx, state, W / 2 - 230, 216, 460, 84,
    season.index === 0 ? '🏁 MULAI SEASON' : `🏁 LANJUT RACE ${season.index + 1}/6`,
    'race-season', { size: 36, sub: `Berikutnya: ${nextTrack.name} • 3 lap • 8 kart` });
  button(ctx, state, W / 2 - 340, 316, 320, 58, '🗺 PILIH TRACK', 'select',
    { color: '#37b6ff', textColor: '#06283d', size: 23 });
  button(ctx, state, W / 2 + 20, 316, 320, 58, `🔧 GARASI  🪙 ${camp.coins}`, 'shop',
    { color: '#7CFC9A', textColor: '#0c3a1a', size: 23 });

  body(ctx, 'Panah/WASD: gas & belok • Shift: drift (charge boost!) • Spasi: pakai item • P: pause • M: mute',
    W / 2, H - 18, 16, '#ffffff', 'center', 700);
  if (camp.data.seasonsWon > 0)
    body(ctx, `🏆 Juara season ${camp.data.seasonsWon}x`, 24, 36, 18, '#ffd23f', 'left', 800);
}

export function drawTrackSelect(ctx, state) {
  state.buttons = [];
  menuBackdrop(ctx, state);
  const camp = state.campaign;
  title(ctx, '🗺 PILIH TRACK', W / 2, 64, 46, '#ffffff');
  body(ctx, 'Finis 5 besar untuk membuka track berikutnya. Bintang dari posisi finis terbaikmu.',
    W / 2, 94, 17, '#ffffff', 'center', 700);

  TRACK_DEFS.forEach((def, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 46 + col * 296, y = 118 + row * 172, w = 272, h = 152;
    const unlocked = camp.isUnlocked(i);
    // Kartu dengan gradien langit tema track
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, def.theme.sky[0]);
    grad.addColorStop(1, def.theme.sky[2]);
    ctx.fillStyle = unlocked ? grad : '#3a4050';
    roundRect(ctx, x, y, w, h, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    // Mini jalan di kartu
    ctx.fillStyle = unlocked ? def.theme.road[0] : '#2c3038';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.42, y + h * 0.52); ctx.lineTo(x + w * 0.58, y + h * 0.52);
    ctx.lineTo(x + w * 0.86, y + h); ctx.lineTo(x + w * 0.14, y + h);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + w / 2 - 2, y + h * 0.72, 4, 16);
    ctx.fillRect(x + w / 2 - 3, y + h * 0.88, 6, 20);

    title(ctx, `${i + 1}. ${def.name}`, x + w / 2, y + 36, 24, '#ffffff');
    body(ctx, def.sub, x + w / 2, y + 60, 14.5, '#ffffff', 'center', 600);
    if (unlocked) {
      starsRow(ctx, x + 16, y + h - 14, camp.starsFor(def.id), 21);
      const best = camp.data.bestLap[def.id];
      body(ctx, best ? `Lap terbaik ${formatTime(best)}` : 'Belum ada catatan',
        x + w - 14, y + h - 14, 14, '#ffffff', 'right', 700);
      state.buttons.push({ x, y, w, h, action: `track:${i}` });
    } else {
      title(ctx, '🔒', x + w / 2, y + h - 34, 34, '#ffffff');
      body(ctx, 'Finis 5 besar di track sebelumnya', x + w / 2, y + h - 12, 13.5, '#cfd8ea', 'center', 600);
    }
  });

  button(ctx, state, W / 2 - 130, H - 66, 260, 50, '← MENU', 'menu',
    { color: '#e8eefc', textColor: '#173a7a', size: 21 });
}

export function drawShop(ctx, state) {
  state.buttons = [];
  menuBackdrop(ctx, state);
  const camp = state.campaign;
  title(ctx, '🔧 GARASI & UPGRADE', W / 2, 62, 44, '#ffffff');
  body(ctx, `Koinmu: 🪙 ${camp.coins}   •   Koin didapat dari posisi finis + koin di track`,
    W / 2, 94, 18, '#ffd23f', 'center', 800);

  UPGRADES.forEach((up, i) => {
    const x = 56 + i * 222, y = 122, w = 202, h = 268;
    const lvl = camp.level(up.id);
    const cost = camp.upgradeCost(up.id);
    panelBox(ctx, x, y, w, h, 0.8);
    ctx.font = '52px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(up.icon, x + w / 2, y + 60);
    title(ctx, up.name.toUpperCase(), x + w / 2, y + 98, 25, '#ffffff');
    // Deskripsi di-wrap maks 2 baris selebar kartu (dulu overflow keluar
    // kartu dan bertabrakan dengan kartu sebelah).
    ctx.font = '600 13.5px "Segoe UI", system-ui, sans-serif';
    const words = up.desc.split(' ');
    const lines = [''];
    for (const word of words) {
      const trial = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
      if (ctx.measureText(trial).width > w - 26 && lines.length < 2) lines.push(word);
      else lines[lines.length - 1] = trial;
    }
    lines.forEach((line, li) =>
      body(ctx, line, x + w / 2, y + 122 + li * 17, 13.5, '#cfd8ea', 'center', 600));
    // Pips level
    for (let p = 0; p < MAX_UPGRADE_LEVEL; p++) {
      ctx.fillStyle = p < lvl ? '#ffd23f' : 'rgba(255,255,255,0.22)';
      roundRect(ctx, x + 26 + p * 32, y + 158, 26, 14, 5); ctx.fill();
    }
    body(ctx, `Level ${lvl}/${MAX_UPGRADE_LEVEL}`, x + w / 2, y + 194, 15, '#9fb4d8', 'center', 700);
    if (cost == null) {
      button(ctx, state, x + 18, y + h - 58, w - 36, 44, 'MAX ⭐', 'none',
        { disabled: true, size: 19 });
    } else {
      button(ctx, state, x + 18, y + h - 58, w - 36, 44, `BELI 🪙 ${cost}`, `buy:${up.id}`,
        { size: 19, disabled: camp.coins < cost });
    }
  });

  // Kart pemain pajangan (tanpa label nama: labelnya menimpa tombol BELI)
  drawKart(ctx, W / 2, H - 30, 150, PLAYER_STYLE, { isPlayer: true, time: state.time });
  button(ctx, state, 40, H - 66, 220, 50, '← MENU', 'menu',
    { color: '#e8eefc', textColor: '#173a7a', size: 21 });
  const season = camp.ensureSeason();
  if (season.index < TRACK_DEFS.length)
    button(ctx, state, W - 300, H - 66, 260, 50, `RACE ${season.index + 1}/6 →`, 'race-season', { size: 21 });
}

export function drawResults(ctx, state) {
  state.buttons = [];
  menuBackdrop(ctx, state);
  const { results, reward, trackIndex, inSeason } = state.resultsData;
  const def = TRACK_DEFS[trackIndex];
  title(ctx, reward.playerPos === 1 ? '🏆 MENANG!' : `FINIS POSISI ${reward.playerPos}`, W / 2, 52, 48,
    reward.playerPos === 1 ? '#ffd23f' : '#ffffff');
  body(ctx, `${def.name} • Grade ${reward.grade} • ${'★'.repeat(reward.stars)}${'☆'.repeat(3 - reward.stars)}` +
    (inSeason ? ` • +${reward.pointsEarned} poin championship` : ''),
    W / 2, 80, 19, '#ffffff', 'center', 800);

  // Podium 3 besar (base diturunkan + kart sedikit lebih kecil supaya
  // label nama juara tidak menimpa baris grade/bintang di atasnya)
  const podium = results.slice(0, 3);
  const spots = [
    { r: podium[1], x: W / 2 - 215, hgt: 64, medal: '🥈' },
    { r: podium[0], x: W / 2, hgt: 100, medal: '🥇' },
    { r: podium[2], x: W / 2 + 215, hgt: 46, medal: '🥉' },
  ];
  for (const spot of spots) {
    if (!spot.r) continue;
    const baseY = 330;
    ctx.fillStyle = spot.r.isPlayer ? '#ffb400' : '#8a93a6';
    roundRect(ctx, spot.x - 82, baseY - spot.hgt, 164, spot.hgt, 10); ctx.fill();
    title(ctx, spot.medal, spot.x, baseY - spot.hgt + 38, 30, '#ffffff');
    const bob = Math.abs(Math.sin(state.time * 6 + spot.x)) * 6;
    drawKart(ctx, spot.x, baseY - spot.hgt - 6 - bob, 112, spot.r.style, {
      name: spot.r.name, isPlayer: spot.r.isPlayer, time: state.time,
    });
  }

  // Tabel hasil lengkap + hadiah (baris dirapatkan, hadiah di bawah
  // baris peringkat 8 — dulu keduanya bertumpuk)
  panelBox(ctx, W / 2 - 330, 340, 660, 112, 0.78);
  results.forEach((r, i) => {
    const col = i < 4 ? 0 : 1;
    const row = i % 4;
    const x = W / 2 - 306 + col * 330;
    const y = 364 + row * 21;
    ctx.fillStyle = r.style.color;
    roundRect(ctx, x, y - 14, 16, 16, 4); ctx.fill();
    body(ctx, `${i + 1}. ${r.name}${r.time ? '  ' + formatTime(r.time) : ''}`,
      x + 24, y, 16.5, r.isPlayer ? '#ffd23f' : '#e8eefc', 'left', r.isPlayer ? 900 : 600);
  });
  body(ctx, `Hadiah: 🪙 +${reward.coinReward} koin (termasuk koin di track)`,
    W / 2, 446, 17, '#ffd23f', 'center', 800);

  const seasonDone = inSeason && state.campaign.seasonFinished();
  if (seasonDone) {
    button(ctx, state, W / 2 - 220, 466, 440, 56, '🏆 LIHAT JUARA SEASON', 'season-results', { size: 24 });
  } else if (inSeason) {
    button(ctx, state, W / 2 - 330, 466, 320, 56, '🔧 GARASI DULU', 'shop',
      { color: '#7CFC9A', textColor: '#0c3a1a', size: 22 });
    button(ctx, state, W / 2 + 10, 466, 320, 56,
      `RACE ${state.campaign.ensureSeason().index + 1}/6 →`, 'race-season', { size: 22 });
  } else {
    button(ctx, state, W / 2 - 330, 466, 320, 56, '🗺 PILIH TRACK', 'select',
      { color: '#37b6ff', textColor: '#06283d', size: 22 });
    button(ctx, state, W / 2 + 10, 466, 320, 56, '↻ BALAPAN LAGI', `track:${trackIndex}`, { size: 22 });
  }
}

export function drawSeasonResults(ctx, state) {
  state.buttons = [];
  menuBackdrop(ctx, state);
  const standings = state.seasonStandings || [];
  const champion = standings[0];
  const playerWon = champion && champion.name === 'Kamu';
  title(ctx, playerWon ? '👑 KAMU JUARA SEASON!' : `🏆 JUARA: ${champion ? champion.name.toUpperCase() : '-'}`,
    W / 2, 66, 46, '#ffd23f');
  body(ctx, 'Klasemen akhir Lentera Grand Prix — 6 race selesai', W / 2, 96, 18, '#ffffff', 'center', 700);

  if (champion) {
    const style = champion.name === 'Kamu'
      ? PLAYER_STYLE
      : (RIVALS.find((r) => r.name === champion.name) || PLAYER_STYLE);
    const bob = Math.abs(Math.sin(state.time * 5)) * 8;
    drawKart(ctx, W / 2, 268 - bob, 190, style, {
      name: champion.name, isPlayer: playerWon, boost: 1, time: state.time,
    });
    // Confetti sederhana
    const cols = ['#ffd23f', '#ff5fa2', '#37b6ff', '#7CFC9A', '#ff8c42'];
    for (let i = 0; i < 70; i++) {
      const cx = ((i * 173 + state.time * (30 + (i % 5) * 14)) % W + W) % W;
      const cy = ((i * 97 + state.time * (55 + (i % 7) * 11)) % H + H) % H;
      ctx.fillStyle = cols[i % cols.length];
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(state.time * 3 + i);
      ctx.fillRect(-5, -3, 10, 6);
      ctx.restore();
    }
  }

  panelBox(ctx, W / 2 - 280, 292, 560, 8 + standings.length * 24, 0.8);
  standings.forEach((s, i) => {
    const y = 322 + i * 24;
    const isPlayer = s.name === 'Kamu';
    body(ctx, `${i + 1}. ${s.name}`, W / 2 - 250, y, 18, isPlayer ? '#ffd23f' : '#e8eefc', 'left', isPlayer ? 900 : 600);
    body(ctx, `${s.wins}x menang`, W / 2 + 60, y, 16, '#9fb4d8', 'left', 600);
    body(ctx, `${s.points} poin`, W / 2 + 250, y, 18, isPlayer ? '#ffd23f' : '#ffffff', 'right', 800);
  });

  button(ctx, state, W / 2 - 330, H - 62, 320, 52, '🏁 SEASON BARU', 'race-season', { size: 22 });
  button(ctx, state, W / 2 + 10, H - 62, 320, 52, '← MENU', 'menu',
    { color: '#e8eefc', textColor: '#173a7a', size: 22 });
}

export function drawPause(ctx, state) {
  state.buttons = [];
  ctx.fillStyle = 'rgba(6,8,20,0.62)';
  ctx.fillRect(0, 0, W, H);
  panelBox(ctx, W / 2 - 230, H / 2 - 168, 460, 336, 0.92);
  title(ctx, '⏸ PAUSE', W / 2, H / 2 - 104, 44, '#ffffff');
  body(ctx, 'Panah/WASD gas & belok • Shift drift • Spasi item', W / 2, H / 2 - 66, 16, '#cfd8ea', 'center', 600);
  button(ctx, state, W / 2 - 170, H / 2 - 40, 340, 56, '▶ LANJUT BALAPAN', 'resume', { size: 23 });
  button(ctx, state, W / 2 - 170, H / 2 + 30, 340, 52, '↻ ULANG RACE', 'restart',
    { color: '#37b6ff', textColor: '#06283d', size: 21 });
  button(ctx, state, W / 2 - 170, H / 2 + 96, 340, 52, '← KELUAR KE MENU', 'menu',
    { color: '#e8eefc', textColor: '#173a7a', size: 21 });
}
