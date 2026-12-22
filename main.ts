// Entrypoint grader Lentera Grand Prix.
// Menyalin game/ + screenshots/ ke direktori output (MAKEFUN_OUTPUT_DIR
// atau /output) lalu menulis dossier.json memakai buildDossier dari vendor.
// Direktori output itu sendiri tidak pernah dihapus — hanya isinya yang
// dibersihkan supaya hasil selalu deterministik dari entry ini.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const entryDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const gameDir = join(entryDir, 'game');
const screenshotsDir = join(entryDir, 'screenshots');

mkdirSync(outputDir, { recursive: true });

// Bersihkan hanya isi output (bukan direktorinya) agar tidak ada sisa run lama.
for (const name of readdirSync(outputDir)) {
  rmSync(join(outputDir, name), { recursive: true, force: true });
}

if (!existsSync(join(gameDir, 'index.html'))) {
  throw new Error(`game/index.html tidak ditemukan di ${gameDir}`);
}

cpSync(gameDir, join(outputDir, 'game'), { recursive: true });
if (existsSync(screenshotsDir)) {
  cpSync(screenshotsDir, join(outputDir, 'screenshots'), { recursive: true });
} else {
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
}

// Dossier dibangun vendor dari isi output (game/ + screenshots/ di dalamnya)
// dengan cap persis kit bounty ini, lalu ditulis apa adanya sebagai bytes.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 1572864,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);

console.log(`Lentera Grand Prix: game + screenshots disalin ke ${outputDir}`);
