// User repo auto-provision skeleton (掌舵人 2026-12-23): registering
// auto-creates a free Artifacts repo, paying auto-upgrades it.
// Plan-only face: no real repo is created here (real creation waits
// for the helmsman's nod and deployment); the plan pins namespace,
// repo name, template shallow-fork and quota tier so wiring later
// is mechanical. Fail-closed on malformed identity.
import { hasLoneSurrogate } from "../text/chunk";
export const REPO_NAMESPACE_CUSTOMERS = "customers";
export const REPO_NAMESPACE_TEMPLATES = "templates";
export const REPO_TEMPLATE_NAME = "user-brain-template";

const USER_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/;

export function repoNameForUser(userId: unknown): string | null {
  if (typeof userId !== "string" || !USER_ID_RE.test(userId)) return null;
  return `user-${userId.toLowerCase().replace(/_/g, "-")}`;
}

export type RepoTier = "free" | "expanded" | "data_expanded" | "admin";

// CF Artifacts single-repo cap (officially verified 2026-12-23).
// Basic paid 1G is a logical pooled quota (掌舵人 2026-12-23:
// users rarely use 1G, bought CF capacity is reusable): plan
// only the initial segment, further 32MiB segments grow on
// demand to at most ceil(quota/cap) repos, nothing reserved.
export const REPO_CAP_BYTES = 32 * 1024 * 1024;

// Sanity bound, not policy: tier quotas are admin-configurable
// (defaults 4M..10G), but the config validator only checks a
// positive safe integer — a corrupt/typo'd 9e15 quota flowed
// straight into the plan (max_repo_count in the hundreds of
// millions) and splitQuotaAcrossRepos(Infinity) looped forever
// allocating segments. 1TiB leaves two orders of magnitude of
// retune headroom while keeping segment counts bounded.
export const REPO_QUOTA_MAX_BYTES = 1024 * 1024 * 1024 * 1024;

const validQuotaBytes = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) &&
  v > 0 && v <= REPO_QUOTA_MAX_BYTES;

export function splitQuotaAcrossRepos(repo: string, quotaBytes: number) {
  if (typeof repo !== "string" || !repo || repo.length > 128 ||
      hasLoneSurrogate(repo) || !validQuotaBytes(quotaBytes))
    return [];
  const repos: { repo: string; quota_bytes: number }[] = [];
  let left = quotaBytes;
  for (let i = 1; left > 0; i++) {
    const part = Math.min(left, REPO_CAP_BYTES);
    repos.push({ repo: i === 1 ? repo : `${repo}-${i}`, quota_bytes: part });
    left -= part;
  }
  return repos;
}

export function planRepoProvision(input: {
  userId: unknown;
  tier: RepoTier;
  existingRepo?: unknown;
  freeQuotaBytes: number;
  expandedQuotaBytes: number;
  dataQuotaBytes?: number;
}) {
  // Exact input shape + closed tier set: an unknown runtime
  // tier (stored/JS caller) used to fall through to the free
  // quota while echoing the raw tier string unbounded, and
  // ghost keys (sellable/price) were silently swallowed.
  const DECLARED_KEYS = ["userId", "tier", "existingRepo",
    "freeQuotaBytes", "expandedQuotaBytes", "dataQuotaBytes"];
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.keys(input).some((k) => !DECLARED_KEYS.includes(k)))
    return { ok: false as const, reason: "unexpected_input_keys" };
  const TIERS: RepoTier[] = ["free", "expanded", "data_expanded", "admin"];
  if (!TIERS.includes(input.tier))
    return { ok: false as const, reason: "invalid_tier" };
  // Every supplied quota must be producer-shaped, not only the
  // selected one: a corrupt free quota beside a valid expanded
  // plan masked broken tier config. JSON null data quota is
  // absence (falls back to expanded), same as other cores.
  if (!validQuotaBytes(input.freeQuotaBytes) ||
      !validQuotaBytes(input.expandedQuotaBytes) ||
      (input.dataQuotaBytes !== undefined && input.dataQuotaBytes !== null &&
        !validQuotaBytes(input.dataQuotaBytes)))
    return { ok: false as const, reason: "invalid_quota" };
  const repo = repoNameForUser(input.userId);
  if (!repo) return { ok: false as const, reason: "invalid_user_id" };
  const quota =
    input.tier === "admin" ? null
    : input.tier === "data_expanded"
      ? (input.dataQuotaBytes ?? input.expandedQuotaBytes)
    : input.tier === "expanded" ? input.expandedQuotaBytes
    : input.freeQuotaBytes;
  const already =
    typeof input.existingRepo === "string" && input.existingRepo === repo;
  return {
    ok: true as const,
    action: already ? "already_provisioned" : "create_free_repo",
    namespace: REPO_NAMESPACE_CUSTOMERS,
    repo,
    template: `${REPO_NAMESPACE_TEMPLATES}/${REPO_TEMPLATE_NAME}`,
    fork: "shallow",
    tier: input.tier,
    quota_bytes: quota,
    logical_quota_bytes: quota,
    allocation: input.tier === "expanded" || input.tier === "data_expanded" ? "pooled_on_demand"
      : input.tier === "admin" ? "admin_unlimited" : "single_repo",
    physical_reserved_bytes: 0,
    segment_growth: input.tier === "expanded" || input.tier === "data_expanded" ? "on_demand" : "none",
    repos: quota === null
      ? [{ repo, quota_bytes: null }]
      : [{ repo, quota_bytes: Math.min(quota, REPO_CAP_BYTES) }],
    repo_count: 1,
    max_repo_count: quota === null ? null : Math.ceil(quota / REPO_CAP_BYTES),
    per_repo_cap_bytes: REPO_CAP_BYTES,
    upgrade_sku: "storage_expanded",
    upgrade_available: input.tier === "free",
    // Honest boundary: skeleton only, nothing created in production.
    real_repo_created: false,
    state: already ? "provisioned" : "pending_creation",
    awaiting_helmsman_nod: !already,
    price: null,
    purchasable: false,
  };
}
