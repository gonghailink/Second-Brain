// User repo auto-provision skeleton (掌舵人 2026-12-23): registering
// auto-creates a free Artifacts repo, paying auto-upgrades it.
// Plan-only face: no real repo is created here (real creation waits
// for the helmsman's nod and deployment); the plan pins namespace,
// repo name, template shallow-fork and quota tier so wiring later
// is mechanical. Fail-closed on malformed identity.
export const REPO_NAMESPACE_CUSTOMERS = "customers";
export const REPO_NAMESPACE_TEMPLATES = "templates";
export const REPO_TEMPLATE_NAME = "user-brain-template";

const USER_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/;

export function repoNameForUser(userId: unknown): string | null {
  if (typeof userId !== "string" || !USER_ID_RE.test(userId)) return null;
  return `user-${userId.toLowerCase().replace(/_/g, "-")}`;
}

export type RepoTier = "free" | "expanded" | "admin";

export function planRepoProvision(input: {
  userId: unknown;
  tier: RepoTier;
  existingRepo?: unknown;
  freeQuotaBytes: number;
  expandedQuotaBytes: number;
}) {
  const repo = repoNameForUser(input.userId);
  if (!repo) return { ok: false as const, reason: "invalid_user_id" };
  const quota =
    input.tier === "admin" ? null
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
