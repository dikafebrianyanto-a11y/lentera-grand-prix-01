// Sistem item: undian berbobot posisi (comeback), proyektil tempurung &
// roket homing, tumpahan minyak, dan efek boost/shield/magnet/spin.
// AI memakai sistem yang sama persis dengan pemain.

import { ITEMS, ITEM_IDS, clamp, overlap, ROAD } from './config.js';

// Undian item menurut posisi (1 = terdepan). Yang di belakang lebih sering
// dapat roket/bintang/tempurung; pemimpin kebanyakan minyak & magnet.
export function rollItem(position) {
  let total = 0;
  const weights = ITEM_IDS.map((id) => {
    const w = Math.max(0, ITEMS[id].weight(position));
    total += w;
    return w;
  });
  let roll = Math.random() * total;
  for (let i = 0; i < ITEM_IDS.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return ITEM_IDS[i];
  }
  return 'turbo';
}

export class ItemSystem {
  constructor() {
    this.projectiles = []; // {kind:'shell'|'rocket', dist, offset, speed, owner, target}
    this.slicks = [];      // {dist, offset, owner, life}
  }

  reset() {
    this.projectiles.length = 0;
    this.slicks.length = 0;
  }

  // Pakai item yang sedang dipegang racer. ctx: { racers, boostDuration,
  // boostPower, onEvent(type, racer, detail) } — onEvent untuk suara/pesan.
  use(racer, ctx) {
    const id = racer.item;
    if (!id || racer.finished) return;
    racer.item = null;
    const dur = ctx.boostDuration || 1;
    switch (id) {
      case 'turbo':
        racer.boostT = Math.max(racer.boostT, 1.6 * dur);
        ctx.onEvent('boost', racer);
        break;
      case 'star':
        racer.shieldT = Math.max(racer.shieldT, 5.5);
        racer.boostT = Math.max(racer.boostT, 2.2 * dur);
        ctx.onEvent('shield', racer);
        break;
      case 'magnet':
        racer.magnetT = Math.max(racer.magnetT, 7);
        ctx.onEvent('magnet', racer);
        break;
      case 'shell':
        this.projectiles.push({
          kind: 'shell', dist: racer.dist + 500, offset: racer.offset,
          speed: racer.speed + 4200, owner: racer, target: null, life: 6,
        });
        ctx.onEvent('shell', racer);
        break;
      case 'rocket': {
        // Target: kart terdekat di depan; kalau tidak ada, meluncur lurus.
        let target = null, best = Infinity;
        for (const o of ctx.racers) {
          if (o === racer || o.finished) continue;
          const dz = o.dist - racer.dist;
          if (dz > 0 && dz < best) { best = dz; target = o; }
        }
        this.projectiles.push({
          kind: 'rocket', dist: racer.dist + 500, offset: racer.offset,
          speed: racer.speed + 5200, owner: racer, target, life: 8,
        });
        ctx.onEvent('rocket', racer);
        break;
      }
      case 'oil':
        this.slicks.push({
          dist: racer.dist - 600, offset: racer.offset, owner: racer, life: 25,
        });
        ctx.onEvent('oil', racer);
        break;
    }
  }

  // Kena hit: shield menangkis, armor memperpendek spin. Spin sekali saja —
  // selama spin tidak bisa kena lagi (tidak ada stun-lock).
  applyHit(victim, ctx, source) {
    if (victim.finished || victim.spinT > 0) return false;
    if (victim.shieldT > 0) {
      ctx.onEvent('blocked', victim, source);
      return false;
    }
    const armorFactor = victim.isPlayer ? (ctx.playerSpinFactor || 1) : 1;
    victim.spinT = 1.5 * armorFactor;
    victim.speed *= 0.35;
    victim.driftCharge = 0;
    victim.drifting = false;
    ctx.onEvent('hit', victim, source);
    return true;
  }

  update(dt, ctx) {
    // Proyektil
    for (const pr of this.projectiles) {
      pr.life -= dt;
      pr.dist += pr.speed * dt;
      if (pr.kind === 'rocket' && pr.target && !pr.target.finished) {
        // Homing: kejar offset target, kecepatan belok terbatas.
        const want = pr.target.offset;
        pr.offset += clamp(want - pr.offset, -dt * 1.6, dt * 1.6);
        if (pr.target.dist < pr.dist - 400) pr.target = null; // sudah lewat
      }
      for (const r of ctx.racers) {
        if (r === pr.owner || r.finished) continue;
        if (Math.abs(r.dist - pr.dist) < 380 && overlap(r.offset, ROAD.kartWidth, pr.offset, 0.22, 0.9)) {
          this.applyHit(r, ctx, pr.owner);
          pr.life = 0;
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter((pr) => pr.life > 0);

    // Tumpahan minyak
    for (const s of this.slicks) {
      s.life -= dt;
      for (const r of ctx.racers) {
        if (r.finished || r.spinT > 0) continue;
        if (r === s.owner && s.life > 23.5) continue; // pemilik aman sesaat
        if (Math.abs(r.dist - s.dist) < 320 && overlap(r.offset, ROAD.kartWidth, s.offset, 0.4, 0.8)) {
          if (this.applyHit(r, ctx, s.owner)) s.life = 0;
          break;
        }
      }
    }
    this.slicks = this.slicks.filter((s) => s.life > 0);
  }
}
