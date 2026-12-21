// CMD202612220015: verify packaged ledger evidence is repo-reproducible.
// Usage: node docs/liudi-evidence-2026-12-22/verify-ledger-evidence.mjs
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..');
const manifest = JSON.parse(readFileSync(join(here, 'ledger-evidence-manifest-2026-12-22.json'), 'utf8'));
let ok = 0; const bad = [];
for (const e of manifest.entries) {
  const p = join(repoRoot, e.repoPath);
  if (!existsSync(p)) { bad.push(['missing', e.repoPath]); continue; }
  const data = readFileSync(p);
  const sha = createHash('sha256').update(data).digest('hex');
  if (data.length !== e.bytes || sha !== e.sha256) bad.push(['mismatch', e.repoPath, data.length, e.bytes]);
  else ok++;
}
console.log(JSON.stringify({ summary: manifest.summary, verifiedOk: ok, badCount: bad.length, bad: bad.slice(0, 10) }));
process.exit(bad.length ? 1 : 0);
