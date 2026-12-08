// Entrypoint for the token-radar-01 program harness.
// Reads the sealed snapshot, derives the ranked radar, copies the static dashboard and captures,
// then writes the byte-canonical dossier the scorer rebuilds.

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const TEXT_MAX_BYTES = 65_536;
const SHOT_CAPS = { max: 4, max_bytes: 524_288 };
const DASH_CAPS = { max_files: 400, max_bytes: 4_194_304 };
const PLAIN_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function argument(name: string, fallback: string): string {
  const exact = process.argv.indexOf(`--${name}`);
  if (exact >= 0 && exact + 1 < process.argv.length) return process.argv[exact + 1]!;
  const assigned = process.argv.find((part) => part.startsWith(`--${name}=`));
  return assigned === undefined ? fallback : assigned.slice(name.length + 3);
}

function fail(message: string, code = 1): never {
  process.stderr.write(`token-launch-radar: ${message}\n`);
  process.exit(code);
}

function copyTree(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  const walk = (source: string, target: string, prefix: string): void => {
    for (const entry of readdirSync(source, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      if (entry.name.startsWith('.')) continue;
      const s = join(source, entry.name);
      const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
      if (entry.isDirectory()) {
        mkdirSync(join(target, entry.name), { recursive: true });
        walk(s, join(target, entry.name), rel);
      } else if (entry.isFile()) {
        copyFileSync(s, join(target, entry.name));
        copied.push(rel);
      }
    }
  };
  walk(from, to, '');
  return copied;
}

const inputArg = argument('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) fail(`no sealed snapshot at ${inputFile}`, 2);
const outputDir = argument('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

let snapshot;
try {
  snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
} catch (error) {
  fail(error instanceof Error ? error.message : String(error), 2);
}

const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) fail(`model self-check failed: ${issue}`);

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, 'board.json'), `${JSON.stringify({ rows: board }, null, 2)}\n`);
writeFileSync(join(outputDir, 'data.js'), dataScript(radar));

const dashboardFiles = copyTree(join(root, 'dashboard'), join(outputDir, 'dashboard'));
writeFileSync(join(outputDir, 'dashboard', 'data.js'), dataScript(radar));
dashboardFiles.push('data.js');
if (!dashboardFiles.includes('index.html')) fail('dashboard/index.html is missing');
if (!dashboardFiles.some((name) => name.endsWith('.css'))) fail('dashboard has no css file');
if (!dashboardFiles.some((name) => name.endsWith('.js'))) fail('dashboard has no js file');

const screenshots = copyTree(join(root, 'screenshots'), join(outputDir, 'screenshots')).filter((name) => statSync(join(outputDir, 'screenshots', name)).isFile());
if (screenshots.length < 3 || screenshots.length > 4) fail(`screenshots/ must hold 3 or 4 captures; found ${screenshots.length}`);
for (const name of screenshots) {
  if (!PLAIN_NAME.test(name)) fail(`screenshots/${name} is not a dossier-safe file name`);
}

writeFileSync(
  join(outputDir, 'dossier.json'),
  buildDossier(outputDir, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SHOT_CAPS, dashboard: DASH_CAPS }),
);

process.stdout.write(
  `token-launch-radar: ${board.length} ranked rows; watchlist ${radar.totals.watchlist_covered}/${snapshot.watchlist.length}; tokenless universe ${radar.tokenless_universe}\n` +
    `token-launch-radar: wrote board.json, data.js, dashboard/ (${dashboardFiles.length} files), screenshots/ (${screenshots.length} captures), dossier.json in ${outputDir}\n`,
);
