// Campaign: save localStorage, koin, upgrade shop, bintang, grade,
// unlock track, dan tabel poin championship 6 race (season/cup).

import { UPGRADES, MAX_UPGRADE_LEVEL, POINTS_TABLE, COIN_TABLE, clamp } from './config.js';
import { TRACK_DEFS } from './tracks.js';

const SAVE_KEY = 'lentera-grand-prix-save-v1';

function freshSave() {
  return {
    coins: 60,                       // modal awal biar shop langsung terasa
    upgrades: { engine: 0, tires: 0, boost: 0, armor: 0 },
    stars: {},                       // trackId -> 0..3
    unlocked: 1,                     // jumlah track terbuka (dari depan)
    bestLap: {},                     // trackId -> detik
    season: null,                    // { index, points: {nama: poin}, wins: {nama: n} }
    seasonsWon: 0,
    racesPlayed: 0,
  };
}

export class Campaign {
  constructor() {
    this.data = freshSave();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) this.data = { ...freshSave(), ...JSON.parse(raw) };
    } catch { /* localStorage tidak tersedia: main tanpa save */ }
  }

  save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch { /* abaikan */ }
  }

  resetAll() {
    this.data = freshSave();
    this.save();
  }

  get coins() { return this.data.coins; }
  level(id) { return this.data.upgrades[id] || 0; }
  starsFor(trackId) { return this.data.stars[trackId] || 0; }
  isUnlocked(trackIndex) { return trackIndex < this.data.unlocked; }

  // Efek upgrade yang dibaca fisika pemain.
  playerStats() {
    const e = this.level('engine'), t = this.level('tires');
    const b = this.level('boost'), a = this.level('armor');
    return {
      maxSpeedBonus: e * 280,
      accelBonus: e * 160,
      grip: 1 + t * 0.09,               // steering + drift charge
      driftChargeRate: 1 + t * 0.14,
      boostPower: 1 + b * 0.07,         // pengali kecepatan saat boost
      boostDuration: 1 + b * 0.16,
      spinFactor: 1 - a * 0.13,         // durasi spin saat kena item
      stability: 1 - a * 0.1,           // seberapa jauh terdorong senggolan
    };
  }

  upgradeCost(id) {
    const def = UPGRADES.find((u) => u.id === id);
    const lvl = this.level(id);
    if (!def || lvl >= MAX_UPGRADE_LEVEL) return null;
    return def.costs[lvl];
  }

  buyUpgrade(id) {
    const cost = this.upgradeCost(id);
    if (cost == null || this.data.coins < cost) return false;
    this.data.coins -= cost;
    this.data.upgrades[id] = this.level(id) + 1;
    this.save();
    return true;
  }

  // ---- season / cup ----
  ensureSeason() {
    if (!this.data.season) {
      this.data.season = { index: 0, points: {}, wins: {} };
      this.save();
    }
    return this.data.season;
  }

  seasonStandings(racerNames) {
    const season = this.ensureSeason();
    return racerNames
      .map((name) => ({
        name,
        points: season.points[name] || 0,
        wins: season.wins[name] || 0,
      }))
      .sort((a, b) => b.points - a.points || b.wins - a.wins);
  }

  // Catat hasil satu race. results: [{name, isPlayer}] urut finis.
  // Mengembalikan ringkasan hadiah pemain untuk layar hasil.
  recordRace({ trackIndex, results, coinsCollected, bestLap, inSeason }) {
    const def = TRACK_DEFS[trackIndex];
    const playerPos = results.findIndex((r) => r.isPlayer) + 1;
    const coinReward = COIN_TABLE[playerPos - 1] + coinsCollected;
    this.data.coins += coinReward;
    this.data.racesPlayed += 1;

    const stars = playerPos === 1 ? 3 : playerPos <= 3 ? 2 : playerPos <= 5 ? 1 : 0;
    if (stars > this.starsFor(def.id)) this.data.stars[def.id] = stars;
    if (playerPos <= 5 && trackIndex + 2 > this.data.unlocked)
      this.data.unlocked = clamp(trackIndex + 2, 1, TRACK_DEFS.length);
    if (bestLap && (!this.data.bestLap[def.id] || bestLap < this.data.bestLap[def.id]))
      this.data.bestLap[def.id] = bestLap;

    let pointsEarned = 0;
    if (inSeason) {
      const season = this.ensureSeason();
      results.forEach((r, i) => {
        season.points[r.name] = (season.points[r.name] || 0) + POINTS_TABLE[i];
        if (i === 0) season.wins[r.name] = (season.wins[r.name] || 0) + 1;
      });
      pointsEarned = POINTS_TABLE[playerPos - 1];
      season.index += 1;
    }

    const grade = playerPos === 1 ? 'S' : playerPos <= 3 ? 'A' : playerPos <= 5 ? 'B' : 'C';
    this.save();
    return { playerPos, coinReward, stars, grade, pointsEarned };
  }

  seasonFinished() {
    return this.data.season && this.data.season.index >= TRACK_DEFS.length;
  }

  // Tutup season: catat juara, reset untuk cup berikutnya.
  closeSeason(racerNames) {
    const standings = this.seasonStandings(racerNames);
    const champion = standings[0];
    if (champion && champion.name === 'Kamu') this.data.seasonsWon += 1;
    this.data.season = null;
    this.save();
    return standings;
  }
}
