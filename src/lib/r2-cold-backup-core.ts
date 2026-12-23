// R2 cold-backup skeleton (掌舵人 2026-12-23 大统一架构): the live
// user repo is CF Artifacts, the cold store is R2 only (production
// grade: encrypted packages, latest 2 kept, restore-verified).
// Telegram/GitHub cold stores are retired. Plan-only face: nothing
// is written, pruned or restored here; real wiring waits for
// deployment + the helmsman's nod. Fail-closed throughout.
import { repoNameForUser } from "./user-repo-provision-core";

export const R2_COLD_BUCKET = "nexuscloud";
export const R2_COLD_KEEP = 2;
// R2 free tier (verified 2026-12-23): 10GB storage, no egress fee;
// overage ~US$0.015/GB-month, passed to paid users, never pre-burned.
export const R2_FREE_BYTES = 10 * 1024 * 1024 * 1024;

const SHA256_RE = /^[0-9a-f]{64}$/;

function keyPrefix(repo: string): string {
  return `user-repos/${repo}/`;
}

function stampOf(iso: string): string | null {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const d = new Date(t);
  // Reject loose strings Date.parse tolerates ("yesterday" etc.):
  // require an ISO-like date prefix.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(iso)) return null;
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}` +
    `T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`
  );
}

const KEY_RE =
  /^user-repos\/(user-[a-z0-9-]+)\/(\d{8}T\d{6}Z)-([0-9a-f]{8})\.enc$/;

export function planColdBackupPackage(input: {
  userId: unknown;
  createdAt: unknown;
  sizeBytes: unknown;
  sha256: unknown;
  encrypted: unknown;
}) {
  const repo = repoNameForUser(input.userId);
  if (!repo) return { ok: false as const, reason: "invalid_user_id", price: null };
  if (input.encrypted !== true) {
    return { ok: false as const, reason: "encryption_required", price: null };
  }
  if (typeof input.sha256 !== "string" || !SHA256_RE.test(input.sha256)) {
    return { ok: false as const, reason: "invalid_sha256", price: null };
  }
  if (
    typeof input.sizeBytes !== "number" ||
    !Number.isInteger(input.sizeBytes) ||
    input.sizeBytes <= 0
  ) {
    return { ok: false as const, reason: "invalid_size", price: null };
  }
  const stamp =
    typeof input.createdAt === "string" ? stampOf(input.createdAt) : null;
  if (!stamp) {
    return { ok: false as const, reason: "invalid_created_at", price: null };
  }
  return {
    ok: true as const,
    cold_store: "r2",
    bucket: R2_COLD_BUCKET,
    repo,
    // Deterministic key: same package re-planned lands on same key
    // (idempotent), hash prefix pins content identity in the name.
    key: `${keyPrefix(repo)}${stamp}-${input.sha256.slice(0, 8)}.enc`,
    size_bytes: input.sizeBytes,
    sha256: input.sha256,
    keep: R2_COLD_KEEP,
    encrypted: true,
    telegram_cold: false,
    github_cold: false,
    real_backup_written: false,
    awaiting_helmsman_nod: true,
    price: null,
    purchasable: false,
  };
}

export function planColdBackupRotation(input: {
  userId: unknown;
  existingKeys: unknown;
}) {
  const repo = repoNameForUser(input.userId);
  if (!repo) return { ok: false as const, reason: "invalid_user_id", price: null };
  if (
    !Array.isArray(input.existingKeys) ||
    input.existingKeys.some((k) => typeof k !== "string")
  ) {
    return {
      ok: false as const,
      reason: "invalid_existing_keys",
      price: null,
    };
  }
  const parsed: { key: string; stamp: string }[] = [];
  for (const key of input.existingKeys as string[]) {
    const m = KEY_RE.exec(key);
    if (!m || m[1] !== repo) {
      // A foreign/malformed key is never silently pruned.
      return { ok: false as const, reason: "foreign_key", price: null };
    }
    parsed.push({ key, stamp: m[2] });
  }
  parsed.sort((a, b) => (a.stamp < b.stamp ? 1 : a.stamp > b.stamp ? -1 : 0));
  return {
    ok: true as const,
    cold_store: "r2",
    bucket: R2_COLD_BUCKET,
    repo,
    keep: R2_COLD_KEEP,
    keep_keys: parsed.slice(0, R2_COLD_KEEP).map((p) => p.key),
    // Older packages are candidates only: deletion is reserved and
    // never automatic (user data is not deleted by rotation alone).
    prune_candidates: parsed.slice(R2_COLD_KEEP).map((p) => p.key),
    real_delete_performed: false,
    deletion_requires_approval: true,
    awaiting_helmsman_nod: true,
    price: null,
  };
}

export function planColdBackupRestore(input: {
  userId: unknown;
  key: unknown;
  expectedSha256: unknown;
  actualSha256: unknown;
}) {
  const repo = repoNameForUser(input.userId);
  if (!repo) return { ok: false as const, reason: "invalid_user_id", price: null };
  const m = typeof input.key === "string" ? KEY_RE.exec(input.key) : null;
  if (!m || m[1] !== repo) {
    return { ok: false as const, reason: "foreign_key", price: null };
  }
  if (
    typeof input.expectedSha256 !== "string" ||
    !SHA256_RE.test(input.expectedSha256) ||
    typeof input.actualSha256 !== "string" ||
    !SHA256_RE.test(input.actualSha256)
  ) {
    return { ok: false as const, reason: "invalid_sha256", price: null };
  }
  if (input.expectedSha256 !== input.actualSha256) {
    return { ok: false as const, reason: "hash_mismatch", price: null };
  }
  if (!input.expectedSha256.startsWith(m[3])) {
    return { ok: false as const, reason: "hash_mismatch", price: null };
  }
  return {
    ok: true as const,
    cold_store: "r2",
    bucket: R2_COLD_BUCKET,
    repo,
    key: input.key as string,
    hash_verified: true,
    encrypted: true,
    // Restore lands beside the live repo for inspection first;
    // it never overwrites live data in place.
    restore_target: `${repo}-restore-${m[2].toLowerCase()}`,
    overwrite_live: false,
    real_restore_performed: false,
    awaiting_helmsman_nod: true,
    price: null,
  };
}
