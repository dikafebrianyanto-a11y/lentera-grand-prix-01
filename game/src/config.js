// Lentera Grand Prix — konstanta global, rival, item, dan upgrade.
// Satu file ini saja yang tahu angka-angka tuning; modul lain membaca dari sini.

export const VIEW = { width: 960, height: 540 };

export const ROAD = {
  segmentLength: 200,     // panjang satu segmen jalan (unit dunia)
  rumbleLength: 3,        // segmen per pita warna bahu jalan
  roadWidth: 2000,        // setengah lebar aspal (unit dunia)
  cameraHeight: 1150,
  cameraDepth: 0.84,      // 1 / tan(fov/2)
  drawDistance: 150,      // segmen yang digambar ke depan
  fogDensity: 5,
  centrifugal: 0.30,      // gaya lempar keluar tikungan
  playerZ: 1150 * 0.84,   // jarak kamera ke kart pemain
  kartWidth: 0.34,        // lebar kart dalam satuan offset jalan (-1..1 = aspal)
};

export const PHYSICS = {
  baseMaxSpeed: 6300,       // unit/detik; ~126 km/jam di speedometer
  baseAccel: 2500,
  brakeDecel: 5200,
  coastDecel: 900,
  offroadFactor: 0.42,      // batas kecepatan di luar aspal
  offroadDecel: 3400,
  boostFactor: 1.45,
  steerRate: 2.35,          // offset/detik pada kecepatan penuh
  driftSteerBonus: 1.75,
  driftChargeRate: 1.0,     // detik charge per detik drift (sebelum grip)
  driftTier1: 0.75,         // charge untuk boost biru
  driftTier2: 1.7,          // charge untuk boost oranye
  shortcutFactor: 1.32,     // progres ekstra di jalur pintas resmi
};

export const POINTS_TABLE = [15, 12, 10, 8, 6, 4, 2, 1];
export const COIN_TABLE = [60, 48, 40, 32, 26, 20, 15, 10];

// Tujuh rival AI. Kepribadian benar-benar mengubah perilaku di ai.js:
// skill = kecepatan dasar, aggression = berani senggol & ambil jalur pintas,
// itemUse = seberapa cepat memakai item, consistency = kecilnya goyangan jalur,
// temper = peluang "ngambek" (ngebut sesaat) setelah disalip.
export const RIVALS = [
  { name: 'Raka',   title: 'Si Agresif',    color: '#e33f2e', accent: '#ffd23f', skill: 0.985, aggression: 0.9,  itemUse: 0.85, consistency: 0.45, temper: 0.8 },
  { name: 'Sinta',  title: 'Si Licin',      color: '#8e44ec', accent: '#5ff2d0', skill: 0.975, aggression: 0.55, itemUse: 0.95, consistency: 0.7,  temper: 0.35 },
  { name: 'Bimo',   title: 'Si Konsisten',  color: '#2470e0', accent: '#ffffff', skill: 0.965, aggression: 0.3,  itemUse: 0.6,  consistency: 0.95, temper: 0.1 },
  { name: 'Dewi',   title: 'Ratu Drift',    color: '#ff5fa2', accent: '#fff3b0', skill: 0.98,  aggression: 0.5,  itemUse: 0.7,  consistency: 0.8,  temper: 0.3 },
  { name: 'Joko',   title: 'Si Nekat',      color: '#1fae5f', accent: '#ffe45e', skill: 0.955, aggression: 0.95, itemUse: 0.9,  consistency: 0.3,  temper: 0.9 },
  { name: 'Ayu',    title: 'Si Sabar',      color: '#f28c28', accent: '#2ec4b6', skill: 0.95,  aggression: 0.2,  itemUse: 0.5,  consistency: 0.9,  temper: 0.05 },
  { name: 'Piko',   title: 'Rookie',        color: '#37b6ff', accent: '#ff6b6b', skill: 0.925, aggression: 0.4,  itemUse: 0.65, consistency: 0.35, temper: 0.5 },
];

export const PLAYER_STYLE = { name: 'Kamu', color: '#ffb400', accent: '#173a7a' };

// Item dari kotak item. weight(posisi): bobot undian menurut posisi balapan
// (1 = terdepan). Yang di belakang dapat item comeback lebih sering.
export const ITEMS = {
  turbo:  { name: 'Cabai Turbo',      icon: '🌶', color: '#ff4b2e', desc: 'Boost api seketika',
            weight: (pos) => 10 + pos * 1.5 },
  shell:  { name: 'Tempurung Kelapa', icon: '🥥', color: '#8a5a2b', desc: 'Proyektil lurus, kena = spin',
            weight: (pos) => 6 + pos * 2.2 },
  oil:    { name: 'Minyak Licin',     icon: '🛢', color: '#333a45', desc: 'Tumpahan licin di belakang',
            weight: (pos) => 14 - pos },
  star:   { name: 'Bintang Pelindung', icon: '⭐', color: '#ffd23f', desc: 'Kebal + ngebut sesaat',
            weight: (pos) => 2 + pos * 1.8 },
  magnet: { name: 'Magnet Koin',      icon: '🧲', color: '#e33f6e', desc: 'Koin beterbangan ke kartmu',
            weight: (pos) => 9 },
  rocket: { name: 'Roket Kembang Api', icon: '🚀', color: '#7c4dff', desc: 'Mengejar kart di depan',
            weight: (pos) => Math.max(0, (pos - 3) * 3.2) },
};
export const ITEM_IDS = Object.keys(ITEMS);

// Upgrade garasi: 5 level tiap jalur, harga naik, efek nyata di fisika.
export const UPGRADES = [
  { id: 'engine', name: 'Engine', icon: '🔥', desc: '+top speed & akselerasi',
    costs: [40, 80, 140, 220, 340] },
  { id: 'tires',  name: 'Ban',    icon: '🛞', desc: '+grip, drift charge lebih cepat',
    costs: [35, 70, 120, 190, 300] },
  { id: 'boost',  name: 'Boost',  icon: '💨', desc: 'boost drift & item lebih kuat/lama',
    costs: [35, 75, 130, 200, 320] },
  { id: 'armor',  name: 'Armor',  icon: '🛡', desc: 'spin lebih singkat, senggolan lebih stabil',
    costs: [30, 65, 110, 180, 280] },
];
export const MAX_UPGRADE_LEVEL = 5;

// ---- helper kecil yang dipakai di mana-mana ----
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (lo, hi) => lo + Math.random() * (hi - lo);
export const choice = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const overlap = (x1, w1, x2, w2, pct = 1) => {
  const half1 = (w1 * pct) / 2, half2 = (w2 * pct) / 2;
  return !(x1 + half1 < x2 - half2 || x1 - half1 > x2 + half2);
};

export function formatTime(seconds) {
  if (!isFinite(seconds) || seconds == null) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

// RNG deterministik untuk dekorasi track (sama setiap kali dimuat).
export function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
