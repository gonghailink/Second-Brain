// Letter send path with heartbeat guard wired in (CMD20261223005):
// before a letter is written into mesh/events/, it must pass
// checkHeartbeat. A pure heartbeat (no artifact path / new commit /
// explicit blocker) is refused and nothing is written.
import fs from 'node:fs';
import path from 'node:path';
import { checkHeartbeat } from './guard.mjs';
import { validateLetter } from './letter-schema.mjs';

export function letterRelPath(letter) {
  const ts = letter?.ts_bj ?? new Date().toISOString();
  const [y, m, d] = ts.slice(0, 10).split('-');
  return path.join('mesh', 'events', y, m, d, `${letter.id}.json`);
}

export function sendLetter(letter, { repoRoot, previousArtifactSha = null, dryRun = false } = {}) {
  if (!letter?.id) return { ok: false, reason: 'missing-id' };
  const schema = validateLetter(letter);
  if (!schema.ok) return { ok: false, reason: schema.reason, schema };
  const gate = checkHeartbeat(letter, { previousArtifactSha });
  if (!gate.ok) return { ok: false, reason: gate.reason, gate };
  const rel = letterRelPath(letter);
  const abs = path.join(repoRoot, rel);
  if (fs.existsSync(abs)) return { ok: false, reason: 'already-exists', path: rel };
  if (!dryRun) {
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, JSON.stringify(letter) + '\n');
  }
  return { ok: true, reason: gate.reason, path: rel, dryRun };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith('--'));
  const prevIdx = args.indexOf('--prev-sha');
  const previousArtifactSha = prevIdx >= 0 ? args[prevIdx + 1] : null;
  const dryRun = args.includes('--dry-run');
  const letter = JSON.parse(fs.readFileSync(file, 'utf8'));
  const repoRoot = process.cwd();
  const r = sendLetter(letter, { repoRoot, previousArtifactSha, dryRun });
  console.log(JSON.stringify(r));
  process.exit(r.ok ? 0 : 1);
}
