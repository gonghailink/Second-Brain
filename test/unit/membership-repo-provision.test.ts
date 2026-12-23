import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10, STORAGE_EXPANDED_QUOTA_BYTES, STORAGE_FREE_QUOTA_BYTES } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { planRepoProvision, repoNameForUser } from "../../src/lib/user-repo-provision-core";

const member = { userId: "usr-m1", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a1", role: "admin" as const, exp: 1_900_000_000 };
function fakeEnv(ent: Record<string, unknown>[] = []) {
  const DB = { prepare(sql: string) { const c = { binds: [] as unknown[] }; return {
    bind(...b: unknown[]) { c.binds = b; return this; },
    async run() { return { success: true, meta: { changes: 0 } }; },
    async first() { return null; },
    async all() { return { results: sql.includes("admin_events") ? ent.map((payload, i) => ({ id: `ev-${i}`, actor_id: "usr-a1", target_user_id: c.binds[0], workspace_id: "ws", event: "membership_entitlement_set", payload: JSON.stringify(payload), created_at: Date.now() - i })) : [] }; },
  }; } };
  return { DB } as never;
}

describe("registration auto-provision skeleton", () => {
  it("whitelist admits repo_provision; free member gets pending free-repo plan", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("repo_provision");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.repo_provision({ session: member })) as any;
    expect(r).toMatchObject({ ok: true, action: "create_free_repo", namespace: "customers", repo: "user-usr-m1", fork: "shallow", tier: "free", quota_bytes: STORAGE_FREE_QUOTA_BYTES, real_repo_created: false, state: "pending_creation", awaiting_helmsman_nod: true, price: null });
  });
  it("paid entitlement auto-upgrades tier; existing repo is idempotent", async () => {
    const env = fakeEnv([{ feature: "storage_expanded", action: "grant", expires_at: null }]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.repo_provision("user-usr-m1", { session: member })) as any;
    expect(r).toMatchObject({ action: "already_provisioned", tier: "expanded", quota_bytes: STORAGE_EXPANDED_QUOTA_BYTES, upgrade_available: false, state: "provisioned" });
  });
  it("admin unlimited; malformed user id fail-closed", async () => {
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.repo_provision({ session: admin })) as any;
    expect(r).toMatchObject({ tier: "admin", quota_bytes: null });
    expect(repoNameForUser("../etc")).toBeNull();
    expect(planRepoProvision({ userId: "x", tier: "free", freeQuotaBytes: 1, expandedQuotaBytes: 2 })).toMatchObject({ ok: false, reason: "invalid_user_id" });
  });
});
