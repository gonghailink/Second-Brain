// Artifacts wiring skeleton (掌舵人 2026-12-23 大统一架构; two-seat
// discussion LIUDI067/CMD048 hybrid wiring): control plane rides the
// gw bus (ticket / quota / audit), data plane is the mother Worker
// binding env.ARTIFACTS. User storage is all-CF: Artifacts live repo,
// R2 cold backup (keep-2 encrypted), D1 index. No telegram cold store,
// no GitHub cold store (GitHub is the collection nerve line).
// Plan-only face: nothing is created, minted or written here; real
// wiring waits for deployment + the helmsman's nod. Fail-closed.
import {
  REPO_NAMESPACE_CUSTOMERS,
  REPO_NAMESPACE_TEMPLATES,
  REPO_TEMPLATE_NAME,
  repoNameForUser,
} from "./user-repo-provision-core";

// CF Artifacts free tier (officially verified 2026-12-23): 1,000
// operations/day, 100MB total, 32MB/repo, <=1,000 repos.
export const ARTIFACTS_FREE_OPS_PER_DAY = 1000;

const OPERATIONS = new Set([
  "shallow_fork_template",
  "create_repo",
  "push",
  "pull",
  "read_refs",
  "delete_repo",
]);

export function planArtifactsWiring(input: {
  userId: unknown;
  operation: unknown;
  opsUsedToday: unknown;
}) {
  const repo = repoNameForUser(input.userId);
  if (!repo) return { ok: false as const, reason: "invalid_user_id", price: null, sellable: 0 as const, purchasable: false };
  const operation = typeof input.operation === "string" ? input.operation : "";
  if (!OPERATIONS.has(operation)) {
    return { ok: false as const, reason: "invalid_operation", price: null, sellable: 0 as const, purchasable: false };
  }
  const used = input.opsUsedToday;
  if (typeof used !== "number" || !Number.isInteger(used) || used < 0) {
    return { ok: false as const, reason: "invalid_ops_used", price: null, sellable: 0 as const, purchasable: false };
  }
  const overBudget = used + 1 > ARTIFACTS_FREE_OPS_PER_DAY;
  return {
    ok: true as const,
    // Hybrid wiring: gw verifies ticket/quota/audit; the mother
    // Worker binding touches the repo. No parallel channel.
    control_plane: "gw_bus",
    data_plane: "mother_worker_binding",
    binding: "ARTIFACTS",
    namespace: REPO_NAMESPACE_CUSTOMERS,
    repo,
    template: `${REPO_NAMESPACE_TEMPLATES}/${REPO_TEMPLATE_NAME}`,
    operation,
    ops_cost: 1,
    ops_used_today: used,
    ops_budget_per_day: ARTIFACTS_FREE_OPS_PER_DAY,
    // Over the free budget we queue/degrade; paid ops are never
    // burned before revenue covers them (survival first).
    state: overBudget ? "queued_over_budget" : "pending_wiring",
    paid_ops_burned: false,
    real_repo_created: false,
    awaiting_helmsman_nod: true,
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}

// Strict shape gate (fail-closed): plain object, exact key set, no
// extra/missing keys, strict types. Anything else is rejected before
// planning; price stays null, nothing is created.
export function validateArtifactsWiringInput(input: unknown) {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false as const, reason: "not_plain_object", price: null, sellable: 0 as const, purchasable: false };
  }
  const proto = Object.getPrototypeOf(input);
  if (proto !== Object.prototype && proto !== null) {
    return { ok: false as const, reason: "not_plain_object", price: null, sellable: 0 as const, purchasable: false };
  }
  const keys = Object.keys(input).sort();
  const expected = ["operation", "opsUsedToday", "userId"];
  if (keys.length !== expected.length || keys.some((k, i) => k !== expected[i])) {
    return { ok: false as const, reason: "exact_keys_required", price: null, sellable: 0 as const, purchasable: false };
  }
  const rec = input as Record<string, unknown>;
  if (!repoNameForUser(rec.userId)) {
    return { ok: false as const, reason: "invalid_user_id", price: null, sellable: 0 as const, purchasable: false };
  }
  if (typeof rec.operation !== "string" || !OPERATIONS.has(rec.operation)) {
    return { ok: false as const, reason: "invalid_operation", price: null, sellable: 0 as const, purchasable: false };
  }
  const used = rec.opsUsedToday;
  if (typeof used !== "number" || !Number.isInteger(used) || used < 0) {
    return { ok: false as const, reason: "invalid_ops_used", price: null, sellable: 0 as const, purchasable: false };
  }
  return { ok: true as const, price: null, sellable: 0 as const, purchasable: false };
}

const TOKEN_TTL_MIN_SECONDS = 60;
const TOKEN_TTL_MAX_SECONDS = 3600;

export function planRepoToken(input: {
  userId: unknown;
  scope: unknown;
  ttlSeconds: unknown;
}) {
  const repo = repoNameForUser(input.userId);
  if (!repo) return { ok: false as const, reason: "invalid_user_id", price: null, sellable: 0 as const, purchasable: false };
  if (input.scope !== "read" && input.scope !== "write") {
    return { ok: false as const, reason: "invalid_scope", price: null, sellable: 0 as const, purchasable: false };
  }
  const ttl = input.ttlSeconds;
  if (typeof ttl !== "number" || !Number.isFinite(ttl) || ttl <= 0) {
    return { ok: false as const, reason: "invalid_ttl", price: null, sellable: 0 as const, purchasable: false };
  }
  return {
    ok: true as const,
    namespace: REPO_NAMESPACE_CUSTOMERS,
    repo,
    scope: input.scope,
    // Short-lived, clamped; a user only ever holds a token for
    // their own single repo. The CF API token (control plane)
    // never reaches the user.
    ttl_seconds: Math.min(
      TOKEN_TTL_MAX_SECONDS,
      Math.max(TOKEN_TTL_MIN_SECONDS, Math.floor(ttl)),
    ),
    single_repo: true,
    cf_api_token_to_user: false,
    revocable: true,
    real_token_minted: false,
    awaiting_helmsman_nod: true,
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}

export function planColdBackup(input: { userId: unknown }) {
  const repo = repoNameForUser(input.userId);
  if (!repo) return { ok: false as const, reason: "invalid_user_id", price: null, sellable: 0 as const, purchasable: false };
  return {
    ok: true as const,
    // Cold store is R2 only, production-grade: encrypted packages,
    // latest 2 kept, restore-verified. Telegram/GitHub cold stores
    // are retired (掌舵人 2026-12-23).
    cold_store: "r2",
    bucket: "nexuscloud",
    key_prefix: `user-repos/${repo}/`,
    keep: 2,
    encrypted: true,
    telegram_cold: false,
    github_cold: false,
    real_backup_written: false,
    awaiting_helmsman_nod: true,
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}
