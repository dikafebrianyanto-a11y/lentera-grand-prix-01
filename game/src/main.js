// Lentera Grand Prix — game loop, state machine, fisika pemain, logika race.
// Layar: menu → pilih track / garasi → grid + countdown → balapan → hasil
// → (season berikutnya / juara season). Mode screenshot: ?shot=menu|grid|
// race|shop|finish|season menampilkan state itu langsung dengan AI jalan.

import { VIEW, ROAD, PHYSICS, RIVALS, PLAYER_STYLE, ITEMS, clamp, rand, overlap } from './config.js';
import { TRACK_DEFS, buildTrack, segmentAt } from './tracks.js';
import { SoundEngine } from './audio.js';
import { Input } from './input.js';
import { Campaign } from './campaign.js';
import { updateRival, onOvertakenByPlayer } from './ai.js';
import { ItemSystem, rollItem } from './items.js';
import { renderRace } from './render.js';
import { drawHUD } from './hud.js';
import { drawMenu, drawTrackSelect, drawShop, drawResults, drawSeasonResults, drawPause } from './screens.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const sound = new SoundEngine();
const input = new Input(canvas, VIEW.width, VIEW.height);
input.attach();

const state = {
  mode: 'menu',           // menu | select | shop | countdown | race | results | season
  paused: false,
  time: 0,
  campaign: new Campaign(),
  buttons: [],
  mouse: null,
  track: null,
  trackIndex: 0,
  inSeason: false,
  racers: [],
  player: null,
  items: new ItemSystem(),
  position: 0,            // posisi kamera di track (unit dunia)
  skyOffset: 0,
  hillOffset: 0,
  raceTime: 0,
  countdownT: 0,
  countdownStep: -1,
  coinsCollected: 0,
  centerMessage: null,
  centerMessageT: 0,
  particles: [],
  shake: 0,
  resultsData: null,
  seasonStandings: null,
  autopilot: false,       // mode screenshot race: AI mengemudikan pemain
  shot: null,
  thudCooldown: 0,
  finishGraceT: 0,
};

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  state.mouse = {
    x: ((e.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((e.clientY - rect.top) / rect.height) * VIEW.height,
  };
});

// ---------- pembuatan racer ----------
function makeRacer(style, personality, isPlayer, gridSlot) {
  // Grid: 2 kolom, slot 0 paling depan. Jarak antar baris ~2 segmen.
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2;
  return {
    name: style.name,
    style,
    personality,
    isPlayer,
    dist: -row * 460 - 200,
    offset: col === 0 ? -0.42 : 0.42,
    speed: 0,
    steer: 0,
    drifting: false,
    driftDir: 0,
    driftCharge: 0,
    driftTier: 0,
    item: null,
    boostT: 0,
    boostTier: 0,
    shieldT: 0,
    magnetT: 0,
    spinT: 0,
    spinAngle: 0,
    lap: 1,
    lapStartTime: 0,
    bestLap: null,
    position: gridSlot + 1,
    finished: false,
    finishTime: null,
    offroad: false,
    inShortcut: false,
    aiTimer: rand(0.5, 2),
    temperT: 0,
    wanderPhase: rand(0, 6.28),
    shortcutDecision: null,
    targetSpeedFactor: 1,
    prevPosition: gridSlot + 1,
  };
}

function setupRace(trackIndex, inSeason) {
  state.trackIndex = trackIndex;
  state.inSeason = inSeason;
  state.track = buildTrack(TRACK_DEFS[trackIndex]);
  state.items.reset();
  state.particles = [];
  state.raceTime = 0;
  state.coinsCollected = 0;
  state.finishGraceT = 0;
  state.centerMessage = null;
  state.centerMessageT = 0;
  state.paused = false;

  // Urutan grid: rival acak, pemain slot 6 (baris ke-4) biar grid terlihat.
  const rivals = [...RIVALS].sort(() => Math.random() - 0.5);
  state.racers = [];
  let rivalIdx = 0;
  for (let slot = 0; slot < 8; slot++) {
    if (slot === 5) {
      state.player = makeRacer(PLAYER_STYLE, null, true, slot);
      state.racers.push(state.player);
    } else {
      const rival = rivals[rivalIdx++];
      state.racers.push(makeRacer(rival, rival, false, slot));
    }
  }
  state.position = Math.max(0, state.player.dist - ROAD.playerZ);
  state.skyOffset = 0;
  state.hillOffset = 0;
  state.mode = 'countdown';
  state.countdownT = 3.6;
  state.countdownStep = -1;
  sound.ensure();
  sound.startEngine();
}

function showMessage(text, sub = null, color = '#ffffff', size = 64, duration = 1.6) {
  // Mode screenshot race: pesan LAP pembuka tidak boleh ditimpa event
  // balapan (item/kena hit) selama autopilot jalan menuju capture.
  if (state.shot === 'race' && state.centerMessage) return;
  state.centerMessage = { text, sub, color, size, duration };
  state.centerMessageT = duration;
}

function spawnParticles(x, y, count, colors, spread = 130, size = 7) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + rand(-30, 30), y: y + rand(-8, 8),
      vx: rand(-spread, spread), vy: rand(-spread * 0.9, -20),
      life: rand(0.35, 0.85), maxLife: 0.85,
      size: rand(size * 0.5, size * 1.3),
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }
}

// ---------- item: konteks bersama pemain & AI ----------
function itemContext() {
  const stats = state.campaign.playerStats();
  return {
    racers: state.racers,
    boostDuration: stats.boostDuration,
    playerSpinFactor: stats.spinFactor,
    onEvent(type, racer, source) {
      if (racer.isPlayer) {
        if (type === 'boost') { sound.boost(); showMessage('🌶 CABAI TURBO!', null, '#ff8c42', 44, 1.0); }
        if (type === 'shield') { sound.shield(); showMessage('⭐ BINTANG PELINDUNG!', null, '#ffd23f', 42, 1.1); }
        if (type === 'magnet') { sound.itemGet(); showMessage('🧲 MAGNET KOIN!', null, '#ff8fb3', 42, 1.0); }
        if (type === 'shell') sound.shellFire();
        if (type === 'rocket') { sound.shellFire(); showMessage('🚀 ROKET MELUNCUR!', null, '#b39dff', 42, 1.0); }
        if (type === 'oil') sound.click();
        if (type === 'hit') {
          sound.hit();
          state.shake = 1;
          showMessage('💥 KENA!', source ? `${source.name} menyerangmu` : null, '#ff6b6b', 56, 1.3);
          spawnParticles(VIEW.width / 2, VIEW.height - 130, 26, ['#ffd23f', '#ff8c42', '#ffffff']);
        }
        if (type === 'blocked') {
          sound.shield();
          showMessage('⭐ DITANGKIS PERISAI!', null, '#ffd23f', 40, 1.0);
        }
      } else if (source && source.isPlayer && type === 'hit') {
        sound.hit();
        showMessage(`🎯 KENA! ${racer.name} spin!`, null, '#7CFC9A', 42, 1.2);
      }
    },
  };
}

function useItem(racer) {
  state.items.use(racer, itemContext());
}

// ---------- fisika satu racer ----------
function racerMaxSpeed(r) {
  if (r.isPlayer) return PHYSICS.baseMaxSpeed + state.campaign.playerStats().maxSpeedBonus;
  return PHYSICS.baseMaxSpeed * 1.02;
}

function integrateRacer(r, dt, throttle, brake) {
  const track = state.track;
  const seg = segmentAt(track, r.dist + ROAD.playerZ * 0.5);
  const stats = r.isPlayer ? state.campaign.playerStats() : null;
  let maxSpeed = racerMaxSpeed(r) * (r.isPlayer ? 1 : r.targetSpeedFactor);
  if (r.boostT > 0) maxSpeed *= PHYSICS.boostFactor * (stats ? stats.boostPower : 1);

  // Offroad vs jalur pintas resmi
  const side = track.def.shortcutSide;
  r.inShortcut = seg.shortcut && r.offset * side > 0.95 && r.offset * side < 2.3;
  r.offroad = Math.abs(r.offset) > 1 && !r.inShortcut;
  if (r.offroad) maxSpeed = Math.min(maxSpeed, racerMaxSpeed(r) * PHYSICS.offroadFactor);

  if (r.spinT > 0) {
    r.spinT -= dt;
    r.spinAngle += dt * 11;
    r.speed = Math.max(600, r.speed - PHYSICS.brakeDecel * dt);
  } else {
    r.spinAngle = 0;
    const accel = PHYSICS.baseAccel + (stats ? stats.accelBonus : 0);
    if (throttle) r.speed += accel * dt * (r.boostT > 0 ? 1.7 : 1);
    else if (brake) r.speed -= PHYSICS.brakeDecel * dt;
    else r.speed -= PHYSICS.coastDecel * dt;
    if (r.offroad && r.speed > maxSpeed) r.speed -= PHYSICS.offroadDecel * dt;
    if (r.drifting) r.speed -= 260 * dt; // drift sedikit mengerem, boost membayarnya
  }
  r.speed = clamp(r.speed, 0, maxSpeed * 1.12);
  if (r.speed > maxSpeed && r.boostT <= 0) r.speed = Math.max(maxSpeed, r.speed - 1800 * dt);

  // Kemudi + gaya sentrifugal tikungan
  const speedPct = r.speed / PHYSICS.baseMaxSpeed;
  const grip = stats ? stats.grip : 1;
  if (r.spinT <= 0) {
    const steerPower = PHYSICS.steerRate * grip * (r.drifting ? PHYSICS.driftSteerBonus : 1);
    r.offset += r.steer * steerPower * clamp(speedPct, 0, 1.15) * dt;
    // centrifugal ada di ROAD, bukan PHYSICS — salah namespace = offset NaN,
    // road/sprite/kart rival hilang dari layar (cuma pita tanah yang tersisa).
    r.offset -= seg.curve * ROAD.centrifugal * speedPct * dt * (r.drifting ? 0.45 : 1);
  }
  r.offset = clamp(r.offset, -2.6, 2.6);

  // Maju (jalur pintas = progres ekstra, terasa memotong)
  const progress = r.speed * dt * (r.inShortcut ? PHYSICS.shortcutFactor : 1);
  r.dist += progress;

  // Timer efek
  r.boostT = Math.max(0, r.boostT - dt);
  r.shieldT = Math.max(0, r.shieldT - dt);
  r.magnetT = Math.max(0, r.magnetT - dt);
  if (r.boostT <= 0) r.boostTier = 0;
}

// Tabrakan antar kart: saling dorong, yang lebih lambat terpental sedikit.
function collideKarts(dt) {
  const racers = state.racers;
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i], b = racers[j];
      const dz = Math.abs(a.dist - b.dist);
      if (dz > 340) continue;
      if (!overlap(a.offset, ROAD.kartWidth, b.offset, ROAD.kartWidth, 0.92)) continue;
      const push = (a.offset <= b.offset ? -1 : 1) * dt * 2.6;
      const stabA = a.isPlayer ? state.campaign.playerStats().stability : 1;
      const stabB = b.isPlayer ? state.campaign.playerStats().stability : 1;
      a.offset = clamp(a.offset + push * stabA, -2.6, 2.6);
      b.offset = clamp(b.offset - push * stabB, -2.6, 2.6);
      const slower = a.speed < b.speed ? a : b;
      const faster = slower === a ? b : a;
      if (faster.speed - slower.speed > 900) {
        faster.speed -= (faster.speed - slower.speed) * 0.35;
        if ((a.isPlayer || b.isPlayer) && state.thudCooldown <= 0) {
          sound.thud();
          state.shake = Math.max(state.shake, 0.45);
          state.thudCooldown = 0.35;
          spawnParticles(VIEW.width / 2 + (a.isPlayer ? b.offset - a.offset : a.offset - b.offset) * 120,
            VIEW.height - 120, 10, ['#ffffff', '#ffd23f'], 90, 5);
        }
      }
    }
  }
}

// Pickup kotak item & koin untuk semua racer (kotak respawn setelah 6 detik).
function checkPickups(dt) {
  const track = state.track;
  for (const r of state.racers) {
    if (r.finished) continue;
    const seg = segmentAt(track, r.dist);
    for (const box of seg.boxes) {
      if (box.taken) continue;
      if (overlap(r.offset, ROAD.kartWidth, box.offset, 0.3, 0.9)) {
        box.taken = true;
        box.respawn = 6;
        if (!r.item) {
          r.item = rollItem(r.position);
          if (r.isPlayer) {
            sound.itemGet();
            showMessage(`${ITEMS[r.item].icon} ${ITEMS[r.item].name}!`, ITEMS[r.item].desc, '#ffffff', 40, 1.2);
          }
        }
      }
    }
    for (const coin of seg.coins) {
      if (coin.taken) continue;
      const reach = r.magnetT > 0 ? 1.5 : 0.34;
      if (Math.abs(r.offset - coin.offset) < reach) {
        coin.taken = true;
        if (r.isPlayer) {
          state.coinsCollected += 1;
          sound.coin();
          spawnParticles(VIEW.width / 2 + (coin.offset - r.offset) * 200, VIEW.height - 150,
            5, ['#ffd23f', '#fff3b0'], 70, 5);
        }
      }
    }
  }
  for (const seg of track.segments) {
    for (const box of seg.boxes) {
      if (box.taken) {
        box.respawn -= dt;
        if (box.respawn <= 0) box.taken = false;
      }
    }
  }
}

// Posisi, lap, finis.
function updateStandings() {
  const track = state.track;
  const sorted = [...state.racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.dist - a.dist;
  });
  sorted.forEach((r, i) => { r.position = i + 1; });

  for (const r of state.racers) {
    const lap = clamp(Math.floor(r.dist / track.trackLength) + 1, 1, track.def.laps);
    if (lap > r.lap) {
      const lapTime = state.raceTime - r.lapStartTime;
      if (r.lapStartTime > 0 && (!r.bestLap || lapTime < r.bestLap)) r.bestLap = lapTime;
      r.lapStartTime = state.raceTime;
      r.lap = lap;
      if (r.isPlayer && !r.finished) {
        if (lap >= track.def.laps) {
          showMessage('🏁 LAP TERAKHIR!', `Lap terbaik ${r.bestLap ? r.bestLap.toFixed(1) + 's' : '-'}`, '#ff8c42', 54, 1.8);
          sound.lapJingle();
        } else {
          showMessage(`LAP ${lap}/${track.def.laps}`, null, '#ffffff', 48, 1.2);
          sound.lapJingle();
        }
      }
    }
    if (!r.finished && r.dist >= track.def.laps * track.trackLength) {
      r.finished = true;
      r.finishTime = state.raceTime;
      const lapTime = state.raceTime - r.lapStartTime;
      if (r.lapStartTime > 0 && (!r.bestLap || lapTime < r.bestLap)) r.bestLap = lapTime;
      if (r.isPlayer) {
        showMessage('🏁 FINISH!', `Posisi ${r.position} dari 8`, '#ffd23f', 72, 2.4);
        sound.fanfare();
        spawnParticles(VIEW.width / 2, VIEW.height * 0.4, 60,
          ['#ffd23f', '#ff5fa2', '#37b6ff', '#7CFC9A'], 260, 8);
      }
    }
  }

  // Pemain menyalip rival → rival panas dapat dorongan (temper).
  const player = state.player;
  for (const r of state.racers) {
    if (r.isPlayer) continue;
    if (r.prevPosition < player.prevPosition && r.position > player.position)
      onOvertakenByPlayer(r);
  }
  for (const r of state.racers) r.prevPosition = r.position;
}

function finishRace() {
  const sorted = [...state.racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.dist - a.dist;
  });
  const results = sorted.map((r) => ({
    name: r.name, isPlayer: r.isPlayer, style: r.style,
    time: r.finishTime,
  }));
  const reward = state.campaign.recordRace({
    trackIndex: state.trackIndex,
    results,
    coinsCollected: state.coinsCollected,
    bestLap: state.player.bestLap,
    inSeason: state.inSeason,
  });
  state.resultsData = { results, reward, trackIndex: state.trackIndex, inSeason: state.inSeason };
  state.mode = 'results';
  sound.stopEngine();
}

// ---------- update balapan ----------
function updateRace(dt) {
  const player = state.player;
  const stats = state.campaign.playerStats();
  state.thudCooldown = Math.max(0, state.thudCooldown - dt);

  // Input pemain (atau autopilot untuk screenshot)
  let throttle = input.isHeld('up');
  let brake = input.isHeld('down');
  if (state.autopilot) {
    // Personality WAJIB diisi sebelum updateRival: pemain lahir dengan
    // personality null, dan ai.js langsung membaca p.consistency dll.
    // (Urutan terbalik = crash tiap frame sebelum canvas sempat digambar.)
    player.personality = player.personality || { skill: 0.99, aggression: 0.6, itemUse: 0.8, consistency: 0.85, temper: 0.2 };
    updateRival(player, {
      track: state.track, player, racers: state.racers, dt,
      useItem, difficulty: 1,
    });
    throttle = true;
    brake = false;
    player.drifting = Math.abs(segmentAt(state.track, player.dist + 2200).curve) >= 3.6 && player.speed > 4200;
    if (player.drifting) {
      player.driftDir = Math.sign(player.steer) || 1;
      player.driftCharge = Math.min(2.2, player.driftCharge + dt);
    } else if (player.driftCharge > PHYSICS.driftTier1) {
      player.boostT = Math.max(player.boostT, 1.4);
      player.boostTier = player.driftCharge >= PHYSICS.driftTier2 ? 2 : 1;
      player.driftCharge = 0;
    } else player.driftCharge = 0;
    player.driftTier = player.driftCharge >= PHYSICS.driftTier2 ? 2
      : player.driftCharge >= PHYSICS.driftTier1 ? 1 : 0;
  } else {
    player.steer = input.steerAxis();
    // Drift: tahan Shift sambil belok pada kecepatan cukup.
    const wantDrift = input.isHeld('drift') && player.steer !== 0 &&
      player.speed > PHYSICS.baseMaxSpeed * 0.42 && player.spinT <= 0;
    if (wantDrift) {
      if (!player.drifting) player.driftDir = player.steer;
      player.drifting = true;
      player.driftCharge = Math.min(2.4,
        player.driftCharge + dt * PHYSICS.driftChargeRate * stats.driftChargeRate);
      if (Math.random() < 0.75) {
        const tier = player.driftCharge >= PHYSICS.driftTier2 ? 2
          : player.driftCharge >= PHYSICS.driftTier1 ? 1 : 0;
        spawnParticles(VIEW.width / 2 - player.driftDir * 105, VIEW.height - 42, 2,
          tier >= 2 ? ['#ff8c1a', '#ffd23f'] : tier >= 1 ? ['#37b6ff', '#bfe9ff'] : ['#e8eefc', '#9fb4d8'],
          60, 6);
      }
    } else if (player.drifting) {
      player.drifting = false;
      const tier = player.driftCharge >= PHYSICS.driftTier2 ? 2
        : player.driftCharge >= PHYSICS.driftTier1 ? 1 : 0;
      if (tier > 0 && player.spinT <= 0) {
        player.boostT = Math.max(player.boostT, (tier >= 2 ? 1.9 : 1.15) * stats.boostDuration);
        player.boostTier = tier;
        sound.boost();
        showMessage(tier >= 2 ? '🔥 DRIFT BOOST ORANYE!' : '💙 DRIFT BOOST!',
          null, tier >= 2 ? '#ff8c1a' : '#37b6ff', 40, 0.9);
      }
      player.driftCharge = 0;
    }
    player.driftTier = player.driftCharge >= PHYSICS.driftTier2 ? 2
      : player.driftCharge >= PHYSICS.driftTier1 ? 1 : 0;

    if (input.wasPressed('item') && player.item && !player.finished) useItem(player);
  }

  integrateRacer(player, dt, throttle, brake);

  // Rival AI
  const difficulty = 0.985 + state.trackIndex * 0.008; // makin akhir season makin sengit
  for (const r of state.racers) {
    if (r.isPlayer) continue;
    updateRival(r, { track: state.track, player, racers: state.racers, dt, useItem, difficulty });
    integrateRacer(r, dt, true, false);
  }

  collideKarts(dt);
  state.items.update(dt, itemContext());
  checkPickups(dt);
  updateStandings();

  // Kamera mengikuti pemain; parallax mengikuti kurva.
  const seg = segmentAt(state.track, player.dist);
  state.position = ((player.dist - ROAD.playerZ) % state.track.trackLength + state.track.trackLength)
    % state.track.trackLength;
  state.skyOffset += seg.curve * (player.speed / PHYSICS.baseMaxSpeed) * dt * 0.02;
  state.hillOffset += seg.curve * (player.speed / PHYSICS.baseMaxSpeed) * dt * 0.045;
  state.shake = Math.max(0, state.shake - dt * 2.2);

  sound.updateEngine(player.speed / (PHYSICS.baseMaxSpeed * 1.45),
    player.boostT > 0, player.drifting);
  sound.updateMusic(dt, true);

  // Selesai: pemain finis → beri 2,5 detik perayaan, lalu layar hasil.
  if (player.finished) {
    state.finishGraceT += dt;
    if (state.finishGraceT > 2.5) finishRace();
  }
}

function updateCountdown(dt) {
  state.countdownT -= dt;
  const step = Math.ceil(state.countdownT - 0.6);
  if (step !== state.countdownStep && step >= 0 && step <= 3) {
    state.countdownStep = step;
    if (step > 0) {
      showMessage(`${step}`, state.track.def.name + ' • 3 lap', '#ffffff', 110, 0.95);
      sound.countBeep(false);
    } else {
      showMessage('GO! 🏁', 'Shift = drift • Spasi = item', '#7CFC9A', 96, 1.1);
      sound.countBeep(true);
      state.mode = 'race';
      state.raceTime = 0;
      for (const r of state.racers) r.lapStartTime = 0;
    }
  }
  // Kart menggerung di grid, kamera diam.
  state.position = ((state.player.dist - ROAD.playerZ) % state.track.trackLength
    + state.track.trackLength) % state.track.trackLength;
  sound.updateEngine(0.12 + Math.random() * 0.05, false, false);
}

// ---------- aksi tombol layar ----------
function handleAction(action) {
  sound.ensure();
  sound.click();
  const camp = state.campaign;
  if (action === 'menu') { state.mode = 'menu'; state.paused = false; sound.stopEngine(); }
  else if (action === 'select') state.mode = 'select';
  else if (action === 'shop') state.mode = 'shop';
  else if (action === 'race-season') {
    const season = camp.ensureSeason();
    const idx = Math.min(season.index, TRACK_DEFS.length - 1);
    setupRace(idx, true);
  } else if (action.startsWith('track:')) {
    setupRace(Number(action.split(':')[1]), false);
  } else if (action.startsWith('buy:')) {
    if (camp.buyUpgrade(action.split(':')[1])) sound.itemGet();
    else sound.thud();
  } else if (action === 'season-results') {
    const names = [PLAYER_STYLE.name, ...RIVALS.map((r) => r.name)];
    state.seasonStandings = camp.closeSeason(names);
    state.mode = 'season';
    sound.fanfare();
  } else if (action === 'resume') state.paused = false;
  else if (action === 'restart') setupRace(state.trackIndex, state.inSeason);
}

// ---------- mode screenshot (?shot=...) ----------
// State asli dari kode game, disiapkan agar screenshot langsung bercerita.
function setupShot(shot) {
  state.shot = shot;
  const camp = state.campaign;
  if (shot === 'menu') {
    state.mode = 'menu';
  } else if (shot === 'shop') {
    camp.data.coins = Math.max(camp.data.coins, 420);
    camp.data.upgrades = { engine: 2, tires: 1, boost: 2, armor: 1 };
    state.mode = 'shop';
  } else if (shot === 'grid') {
    setupRace(0, true);
    state.countdownT = 2.55; // menampilkan "2" di atas grid penuh
    state.countdownStep = -1;
    // Pemain di slot terakhir supaya 7 kart terlihat berbaris di depan.
    state.player.dist = -3 * 460 - 200;
    state.player.offset = 0.42;
    state.racers.filter((r) => !r.isPlayer).forEach((r, i) => {
      r.dist = -Math.floor(i / 2) * 460 - 200;
      r.offset = i % 2 === 0 ? -0.42 : 0.42;
    });
  } else if (shot === 'race') {
    setupRace(2, true); // Pasar Malam: paling berwarna
    state.mode = 'race';
    state.autopilot = true;
    const track = state.track;
    // Mulai sebelum barisan kotak item, di lap 2, tengah rombongan.
    // Jaraknya cukup jauh supaya 3 rival di depan belum menghabiskan
    // kotak-kotaknya sebelum simulasi shot dibekukan.
    const rowSeg = track.itemRows[3] || 300;
    const baseDist = track.trackLength + rowSeg * track.segmentLength - 9500;
    state.player.dist = baseDist;
    state.player.offset = 0.1;
    state.player.speed = 5750;
    state.player.lap = 2;
    state.player.item = 'rocket';
    state.player.aiTimer = 999; // autopilot jangan pakai roketnya: slot item tetap terisi di shot
    // Tanpa drift charge awal: charge langsung jadi boost dan pemain
    // menyalip seluruh rombongan sebelum capture (shot jadi sepi).
    state.player.drifting = false;
    state.player.driftDir = 1;
    state.player.driftCharge = 0;
    state.player.driftTier = 0;
    state.raceTime = 74.3;
    state.coinsCollected = 17;
    state.player.bestLap = 38.6;
    const gaps = [3400, 2300, 1200, -600, -1400, -2400, -3400];
    const offs = [-0.5, 0.45, -0.15, 0.6, -0.62, 0.2, -0.35];
    state.racers.filter((r) => !r.isPlayer).forEach((r, i) => {
      r.dist = baseDist + gaps[i];
      r.offset = offs[i];
      r.speed = 5950 + i * 40;
      r.lap = 2;
      if (i === 1) r.item = 'shell';
      if (i === 4) r.shieldT = 4;
    });
    // Barisan kotak item ekstra jauh di depan: barisan bawaan track
    // keburu diambil rival / tertutup kart saat capture.
    const boxSeg = segmentAt(track, baseDist + 8200);
    for (const off of [-0.62, 0, 0.62])
      boxSeg.boxes.push({ offset: off, taken: false, respawn: 0 });
    // Proyektil tempurung di depan agar aksi terbaca. (Tanpa tumpahan
    // minyak: autopilot pemain menabraknya dan shot berakhir spin.)
    const front = state.racers.find((r) => !r.isPlayer);
    state.items.projectiles.push({
      kind: 'shell', dist: baseDist + 3400, offset: -0.2,
      speed: 9000, owner: front, target: null, life: 5,
    });
    showMessage('LAP 2/3', 'Pasar Malam • salip rombongan di depan!', '#ffffff', 48, 999);
    updateStandings();
  } else if (shot === 'finish') {
    setupRace(0, true);
    const order = [state.player, ...state.racers.filter((r) => !r.isPlayer)];
    const results = order.map((r, i) => ({
      name: r.name, isPlayer: r.isPlayer, style: r.style, time: 118.4 + i * 2.7,
    }));
    state.resultsData = {
      results,
      reward: { playerPos: 1, coinReward: 84, stars: 3, grade: 'S', pointsEarned: 15 },
      trackIndex: 0, inSeason: true,
    };
    state.mode = 'results';
    sound.stopEngine();
  } else if (shot === 'season') {
    const names = [PLAYER_STYLE.name, ...RIVALS.map((r) => r.name)];
    const pts = [74, 68, 61, 55, 49, 42, 35, 28];
    state.seasonStandings = names.map((name, i) => ({
      name, points: pts[i], wins: i === 0 ? 3 : i === 1 ? 2 : i === 2 ? 1 : 0,
    }));
    state.mode = 'season';
  }
}

// ---------- loop utama ----------
let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - lastTimestamp) / 1000;
  lastTimestamp = now;
  dt = clamp(dt, 0, 0.05);
  state.time += dt;

  if (input.anyGesture) sound.ensure();
  if (input.wasPressed('mute')) {
    const muted = sound.toggleMute();
    if (state.mode === 'race') showMessage(muted ? '🔇 SUARA MATI' : '🔊 SUARA NYALA', null, '#ffffff', 36, 0.9);
  }

  // Klik tombol layar
  for (const click of input.takeClicks()) {
    sound.ensure();
    const hit = [...state.buttons].reverse().find((b) =>
      click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h);
    if (hit) handleAction(hit.action);
  }

  if ((state.mode === 'race' || state.mode === 'countdown') && input.wasPressed('pause') && !state.autopilot)
    state.paused = !state.paused;
  if (state.mode === 'menu' && input.wasPressed('confirm')) handleAction('race-season');

  if (state.centerMessageT > 0 && state.shot !== 'race') state.centerMessageT -= dt;

  if (!state.paused) {
    if (state.mode === 'countdown') updateCountdown(dt);
    else if (state.mode === 'race') {
      // Mode screenshot: bekukan simulasi setelah 0,8 detik supaya capture
      // kapan pun (headless menjalankan frame tak tentu banyaknya) tetap
      // menampilkan rombongan lap 2, bukan pemain sendirian di lap 3.
      // Animasi (state.time, partikel) tetap jalan.
      state.shotElapsed = (state.shotElapsed || 0) + dt;
      if (state.shot !== 'race' || state.shotElapsed <= 0.8) {
        state.raceTime += dt;
        updateRace(dt);
      }
    }
    // Partikel selalu hidup
    for (const pt of state.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 320 * dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
  }

  // Gambar sesuai mode
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (state.mode === 'menu') drawMenu(ctx, state);
  else if (state.mode === 'select') drawTrackSelect(ctx, state);
  else if (state.mode === 'shop') drawShop(ctx, state);
  else if (state.mode === 'results') drawResults(ctx, state);
  else if (state.mode === 'season') drawSeasonResults(ctx, state);
  else if (state.mode === 'countdown' || state.mode === 'race') {
    state.buttons = [];
    renderRace(ctx, state);
    drawHUD(ctx, state);
    if (state.paused) drawPause(ctx, state);
  }

  input.endFrame();
}

const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) setupShot(shotParam);
requestAnimationFrame(frame);
