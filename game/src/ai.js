// Perilaku rival AI: racing line, hindari kart di depan, jalur pintas,
// rubber-band ringan, dan keputusan memakai item. Kepribadian dari config
// (skill / aggression / itemUse / consistency / temper) benar-benar terasa.

import { clamp, rand } from './config.js';
import { segmentAt } from './tracks.js';

// ctx: { track, player, racers, dt, useItem(racer), difficulty }
// Hasil ditulis ke racer.steer (-1..1) dan racer.targetSpeedFactor.
export function updateRival(r, ctx) {
  const { track, player, racers, dt } = ctx;
  const p = r.personality;
  r.aiTimer = (r.aiTimer || 0) - dt;
  r.temperT = Math.max(0, (r.temperT || 0) - dt);

  const seg = segmentAt(track, r.dist);
  const ahead = segmentAt(track, r.dist + 2600);

  // Racing line: masuk tikungan dari sisi luar, keluar melebar.
  let target = clamp(-ahead.curve * 0.16, -0.72, 0.72);
  // Goyangan jalur menurut konsistensi: rookie zig-zag, konsisten mulus.
  r.wanderPhase = (r.wanderPhase || rand(0, 6.28)) + dt * (0.7 + (1 - p.consistency) * 1.6);
  target += Math.sin(r.wanderPhase) * (1 - p.consistency) * 0.38;

  // Jalur pintas: yang agresif berani ambil, yang sabar tetap di aspal.
  const inShortcutWindow = seg.shortcut || segmentAt(track, r.dist + 1800).shortcut;
  if (inShortcutWindow && r.shortcutDecision == null)
    r.shortcutDecision = Math.random() < p.aggression * 0.75;
  if (!inShortcutWindow) r.shortcutDecision = null;
  if (r.shortcutDecision) target = track.def.shortcutSide * 1.55;

  // Hindari / salip kart tepat di depan. Agresif = mepet & menyenggol,
  // sabar = menghindar lebar lebih awal.
  for (const other of racers) {
    if (other === r || other.finished) continue;
    const dz = other.dist - r.dist;
    if (dz > 0 && dz < 1500 && Math.abs(other.offset - r.offset) < 0.45) {
      const side = r.offset <= other.offset ? -1 : 1;
      const urgency = 1 - dz / 1500;
      target = clamp(other.offset + side * (0.55 + (1 - p.aggression) * 0.35), -0.9, 0.9);
      if (p.aggression > 0.8 && urgency > 0.6 && Math.random() < dt * 0.8)
        target = other.offset; // senggol!
      break;
    }
  }

  // Steering menuju target dengan batas kecepatan belok per kepribadian.
  const steerSpeed = 1.5 + p.consistency * 0.9;
  const delta = clamp((target - r.offset) * 2.4, -1, 1);
  r.steer = clamp(delta * steerSpeed, -1, 1);
  r.drifting = Math.abs(ahead.curve) >= 3.4 && r.speed > 3800 && p.consistency > 0.5;

  // Kecepatan target: skill dasar, pelan di tikungan tajam, rubber-band ringan
  // terhadap pemain supaya balapan tetap rapat tapi bisa dimenangkan.
  let factor = p.skill * (ctx.difficulty || 1);
  const curveLoad = Math.abs(ahead.curve);
  if (curveLoad > 2.5) factor -= (curveLoad - 2.5) * 0.028 * (1.15 - p.consistency * 0.4);
  const gap = r.dist - player.dist; // positif = AI di depan pemain
  if (gap > 9000) factor -= Math.min(0.055, (gap - 9000) / 400000);       // yang kabur melambat
  else if (gap < -9000) factor += Math.min(0.045, (-gap - 9000) / 450000); // yang tertinggal mengejar
  if (r.temperT > 0) factor += 0.035; // ngambek setelah disalip: ngebut sesaat
  if (r.position === 1) factor -= 0.008; // pemimpin tidak kabur sendirian
  r.targetSpeedFactor = clamp(factor, 0.78, 1.06);

  // Keputusan item: jeda acak menurut itemUse; item serang dipakai saat ada
  // target masuk akal di depan, item bertahan saat ada yang mepet di belakang.
  if (r.item && r.aiTimer <= 0) {
    r.aiTimer = rand(0.4, 1.4) / Math.max(0.2, p.itemUse);
    const front = racers.some((o) => o !== r && !o.finished && o.dist - r.dist > 600 && o.dist - r.dist < 9000);
    const behind = racers.some((o) => o !== r && !o.finished && r.dist - o.dist > 0 && r.dist - o.dist < 3500);
    const wants =
      r.item === 'turbo' || r.item === 'magnet' || r.item === 'star' ? Math.random() < 0.75 :
      r.item === 'shell' || r.item === 'rocket' ? front :
      r.item === 'oil' ? behind || Math.random() < 0.3 :
      false;
    if (wants && Math.random() < 0.35 + p.itemUse * 0.6) ctx.useItem(r);
  }
}

// Dipanggil main saat pemain menyalip rival: rival bertemperamen panas
// dapat dorongan kecepatan singkat (balapan terasa hidup).
export function onOvertakenByPlayer(r) {
  if (Math.random() < r.personality.temper * 0.7) r.temperT = rand(2.5, 5);
}
