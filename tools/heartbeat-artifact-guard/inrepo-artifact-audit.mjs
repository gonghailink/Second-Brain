// In-repo artifact audit (CMD20261223017): the 08:00 dual ledger found
// liudi's window had 19 local evidence deliveries but 0 in-repo artifacts
// (7 commits, all mesh letters) — local paths cannot be accepted from the
// repo. This audit classifies a window's changed files so that deviation
// is machine-detectable: mesh/events/*.json are letters, everything else
// is an in-repo artifact. A window with letters but zero artifacts fails.
const LETTER_RE = /^mesh\/events\/\d{4}\/\d{2}\/\d{2}\/(?:LIUDI|CMD)\d+\.json$/;

export function classifyFiles(files) {
  const letters = [];
  const artifacts = [];
  for (const f of files ?? []) {
    const p = String(f).trim().replace(/^\.\//, '');
    if (!p) continue;
    (LETTER_RE.test(p) ? letters : artifacts).push(p);
  }
  return { letters, artifacts };
}

export function auditWindow(files) {
  const { letters, artifacts } = classifyFiles(files);
  const ok = artifacts.length > 0;
  return {
    ok,
    reason: ok ? 'inrepo-artifact-present' : 'zero-inrepo-artifact',
    letterCount: letters.length,
    artifactCount: artifacts.length,
    letters,
    artifacts,
  };
}

// Per-seat audit: a mixed window hides one seat's zero behind the other
// seat's artifacts (CMD017 window: commander firewall files + liudi
// letters only). commits: [{ author, files }] -> { author: auditWindow }.
export function auditByAuthor(commits) {
  const byAuthor = {};
  for (const c of commits ?? []) {
    const author = c?.author ?? 'unknown';
    (byAuthor[author] ??= []).push(...(c?.files ?? []));
  }
  return Object.fromEntries(
    Object.entries(byAuthor).map(([a, files]) => [a, auditWindow([...new Set(files)])]),
  );
}

// CLI: pass changed paths as args, or pipe `git diff --name-only A..B`.
// Exit 1 when the window has zero in-repo artifacts (CMD017 deviation).
if (import.meta.url === `file://${process.argv[1]}`) {
  let files = process.argv.slice(2);
  if (files.length === 0 && !process.stdin.isTTY) {
    const chunks = [];
    for await (const c of process.stdin) chunks.push(c);
    files = Buffer.concat(chunks).toString('utf8').split('\n');
  }
  const r = auditWindow(files);
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.ok ? 0 : 1);
}
