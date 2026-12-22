// Audit mesh letters for pure heartbeats that bypassed send-letter guard
// (CMD20261223007: LIUDI019-023 auto-heartbeat wrote directly to ledger).
import fs from 'node:fs';
import path from 'node:path';
import { checkHeartbeat } from './guard.mjs';

export function auditLetters(letters) {
  return letters
    .map((letter) => ({ id: letter.id ?? null, ...checkHeartbeat(letter) }))
    .filter((r) => !r.ok);
}

export function auditDir(dir) {
  const letters = fs.readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  return auditLetters(letters);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2];
  const bad = auditDir(dir);
  console.log(JSON.stringify({ dir, pure_heartbeats: bad }, null, 2));
  process.exit(bad.length ? 1 : 0);
}
