// Heartbeat artifact guard (CMD20261223003): a heartbeat letter must carry a
// current artifact path/commit or an explicit blocker. Pure heartbeat that
// only repeats an old artifact does not count as development.
const PATH_RE = /(?:[\w.-]+\/)+[\w.-]+\.(?:mjs|js|ts|json|md|html|py|sh)\b/;
const SHA_RE = /\b[0-9a-f]{7,40}\b/;
const BLOCKER_RE = /卡点|blocked|blocker/i;

export function checkHeartbeat(letter, { previousArtifactSha = null } = {}) {
  const text = `${letter?.title ?? ''} ${letter?.body ?? ''} ${letter?.evidence ?? ''}`;
  const isHeartbeat = /心跳|heartbeat/i.test(text);
  if (!isHeartbeat) return { ok: true, reason: 'not-heartbeat' };
  const hasPath = PATH_RE.test(text);
  const shas = text.match(new RegExp(SHA_RE, 'g')) ?? [];
  const hasBlocker = BLOCKER_RE.test(text);
  if (hasBlocker) return { ok: true, reason: 'blocker-stated' };
  if (!hasPath && shas.length === 0) return { ok: false, reason: 'pure-heartbeat-no-artifact' };
  if (previousArtifactSha && shas.length > 0 && shas.every((s) => previousArtifactSha.startsWith(s) || s.startsWith(previousArtifactSha)) && !hasPath) {
    return { ok: false, reason: 'repeats-old-artifact-only' };
  }
  return { ok: true, reason: 'artifact-path-or-new-commit', shas };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const fs = await import('node:fs');
  const letter = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const prev = process.argv[3] ?? null;
  const r = checkHeartbeat(letter, { previousArtifactSha: prev });
  console.log(JSON.stringify(r));
  process.exit(r.ok ? 0 : 1);
}
