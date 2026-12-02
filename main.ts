/**
 * SUNFURROW -- a slow, offline garden game for the make.fun best-game bounty.
 *
 * The game itself lives as plain static files in game/ (no network, no build
 * step). This program bundles those files and the four season screenshots into
 * the output directory and writes dossier.json, the canonical manifest the
 * judge reads. Only Node's standard library and the vendored makefun helper are
 * used, so a plain `node main.ts` is enough.
 *
 * Run it locally with:
 *   MAKEFUN_OUTPUT_DIR=out node main.ts
 */

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const VERSION = '1.1.0';
const ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const LIMITS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyDirectory(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

function countRegularFiles(dir: string): number {
  if (!existsSync(dir)) return 0;
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      total += countRegularFiles(join(dir, entry.name));
    } else if (entry.isFile()) {
      total += 1;
    }
  }
  return total;
}

function countScreenshots(dir: string): number {
  if (!existsSync(dir)) return 0;
  return readdirSync(dir, { withFileTypes: true }).filter(
    (entry) => entry.isFile() && !entry.name.startsWith('.'),
  ).length;
}

function publish(): void {
  const gameSource = join(ROOT, 'game');
  const shotsSource = join(ROOT, 'screenshots');

  if (!existsSync(gameSource)) {
    console.error(
      `SUNFURROW v${VERSION}: game/ is missing beside main.ts, so there is nothing to publish.`,
    );
    process.exitCode = 1;
    return;
  }

  mkdirSync(OUTPUT, { recursive: true });
  copyDirectory(gameSource, join(OUTPUT, 'game'));
  mkdirSync(join(OUTPUT, 'screenshots'), { recursive: true });
  if (existsSync(shotsSource)) {
    copyDirectory(shotsSource, join(OUTPUT, 'screenshots'));
  }

  try {
    const dossier = buildDossier(OUTPUT, LIMITS);
    writeFileSync(join(OUTPUT, 'dossier.json'), dossier);
  } catch (error) {
    if (!(error instanceof DossierError)) throw error;
    console.error(
      `SUNFURROW v${VERSION}: dossier.json was not written because the entry was refused.`,
    );
    console.error(`  Reason: ${error.message}`);
    if (error.limit !== null) {
      console.error(`  Cap reached: ${error.limit}`);
    }
    console.error(
      '  Check game/ and screenshots/, or loosen the matching cap in main.ts, then run again.',
    );
    process.exitCode = 1;
    return;
  }

  const gameFiles = countRegularFiles(join(OUTPUT, 'game'));
  const screenshots = countScreenshots(join(OUTPUT, 'screenshots'));
  console.log(
    `SUNFURROW v${VERSION}: wrote dossier.json plus ${gameFiles} game file${
      gameFiles === 1 ? '' : 's'
    } and ${screenshots} screenshot${screenshots === 1 ? '' : 's'} to ${OUTPUT}.`,
  );
}

publish();
