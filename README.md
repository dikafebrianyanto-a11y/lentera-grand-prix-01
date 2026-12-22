# 🏮 Lentera Grand Prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/dikafebrianyanto-a11y/lentera-grand-prix-01/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/dikafebrianyanto-a11y/lentera-grand-prix-01/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Balapan kart pseudo-3D (jalan segmen dengan kurva & bukit, sprite kart vektor
canvas) dibungkus campaign season penuh: 6 sirkuit, 7 rival AI berkepribadian,
drift boost dua tier, item comeback, dan garasi upgrade. Tanpa network, tanpa
aset eksternal — semua grafik dan suara digambar/disintesis di kode.

## Fitur

- **Season / cup 6 race** berurutan dengan tabel poin championship
  (15-12-10-8-6-4-2-1), klasemen akhir, dan gelar juara season.
- **6 track bertema beda**: Pantai Senja (pasir & palem), Hutan Rimba,
  Pasar Malam (lampion neon), Sawah Terasering, Gunung Api (lava),
  Kota Pelabuhan (kontainer & crane). Tiap track layout kurva/bukit sendiri,
  3 lap, barisan kotak item, barisan koin, dan **satu jalur pintas resmi**
  bertanda papan "JALAN PINTAS!" — tanah di luar aspal memperlambat,
  jalur pintas justru memotong progres.
- **7 rival AI bernama + berkepribadian**: Raka si Agresif (suka senggol &
  ambil jalur pintas), Sinta si Licin (rajin pakai item), Bimo si Konsisten,
  Dewi Ratu Drift, Joko si Nekat, Ayu si Sabar, Piko si Rookie. Kepribadian
  mengubah racing line, keberanian, dan kecepatan memakai item; rubber-band
  ringan menjaga balapan rapat tapi tetap bisa dimenangkan.
- **Item dari kotak item**, undian berbobot posisi (yang tertinggal dapat
  item comeback): 🌶 Cabai Turbo (boost), 🥥 Tempurung Kelapa (proyektil
  lurus, kena = spin sekali), 🛢 Minyak Licin (tumpahan di belakang),
  ⭐ Bintang Pelindung (kebal + ngebut), 🧲 Magnet Koin,
  🚀 Roket Kembang Api (homing ke kart di depan). AI memakai item yang sama.
- **Drift boost**: tahan Shift sambil belok untuk charge — api biru lalu
  oranye — lepas untuk boost. Offroad lambat, senggolan antar kart saling
  dorong, kena item = spin sekali (tidak ada stun-lock).
- **Ekonomi & garasi**: koin dari posisi finis + koin di track, dibelanjakan
  ke upgrade **Engine / Ban / Boost / Armor** (5 level, harga naik, efek
  nyata ke top speed, grip & drift charge, kekuatan boost, ketahanan spin).
- **Progression**: bintang 1–3 dan grade S/A/B/C per race, unlock track
  berikutnya, catatan lap terbaik, save otomatis di `localStorage`.
- **HUD lengkap**: posisi besar, lap, waktu + lap terbaik, speedometer,
  slot item, minimap dengan titik semua kart, tabel posisi mini, bar
  charge drift, pesan countdown 3-2-1 GO / LAP TERAKHIR / FINISH.
- **Audio WebAudio synth**: mesin yang pitch-nya ikut kecepatan, drift,
  boost, item, koin, countdown, fanfare, loop musik balapan. `M` untuk mute.
- **Mode screenshot** `?shot=menu|grid|race|shop|finish|season` langsung
  menampilkan state itu dari kode game asli (AI jalan di mode race).

## Cara main

| Tombol | Aksi |
| --- | --- |
| Panah / WASD | Gas, rem, belok |
| Shift (tahan + belok) | Drift — charge boost biru → oranye, lepas untuk boost |
| Spasi / E | Pakai item |
| P / Esc | Pause |
| M | Mute |
| Mouse / sentuh | Klik tombol layar; di HP ada tombol sentuh besar (belok, drift, gas, rem, item) |

Tips: ambil racing line dari sisi luar tikungan, drift di tikungan tajam
untuk boost di lurusan, simpan roket untuk rival yang kabur di depan, dan
berani ambil jalur pintas bertanda papan kuning.

## Menjalankan

```bash
node serve.ts
# buka http://localhost:8077
```

Atau buka `game/index.html` langsung di Chrome — game statis murni
(HTML + CSS + modul JS), tanpa build step dan tanpa network.

Struktur source (satu tugas per file): `game/src/config.js` (tuning, rival,
item, upgrade), `tracks.js` (6 track + builder segmen), `audio.js`,
`input.js`, `campaign.js` (save/poin/shop), `ai.js`, `items.js`,
`render.js` (pseudo-3D), `hud.js`, `screens.js`, `main.js` (loop & fisika).

<sub>Dibuat untuk bounty <a href="https://make.fun/bounty/best-kart-racer-game-20261222-1600">best-kart-racer-game-20261222-1600</a> di make.fun.</sub>
