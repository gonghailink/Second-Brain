import { describe, expect, it } from "vitest";
import {
  buildCockpitBackendsBatch10,
  STORAGE_EXPANDED_QUOTA_BYTES,
  STORAGE_FREE_QUOTA_BYTES,
  STORAGE_REPO_CAP_BYTES,
} from "../../src/lib/cockpit-ui-backends-batch10";
// @ts-expect-error plain JS clients, CommonJS export
import storageClient from "../../public/js/membership-storage.js";
// @ts-expect-error plain JS clients, CommonJS export
import provisionClient from "../../public/js/membership-repo-provision.js";

const member = { userId: "usr-m1", role: "member" as const, exp: 1_900_000_000 };
function fakeEnv(ent: Record<string, unknown>[] = []) {
  const DB = { prepare(sql: string) { const c = { binds: [] as unknown[] }; return {
    bind(...b: unknown[]) { c.binds = b; return this; },
    async run() { return { success: true, meta: { changes: 0 } }; },
    async first() { return null; },
    async all() { return { results: sql.includes("admin_events") ? ent.map((payload, i) => ({ id: `ev-${i}`, actor_id: "usr-a1", target_user_id: c.binds[0], workspace_id: "ws", event: "membership_entitlement_set", payload: JSON.stringify(payload), created_at: Date.now() - i })) : [] }; },
  }; } };
  return { DB } as never;
}
const paid = () => fakeEnv([{ feature: "storage_expanded", action: "grant", expires_at: null, quota: 10 ** 12 }]);

describe("paid 50MiB multi-repo tier (掌舵人 2026-12-23)", () => {
  it("constants: free 4MiB single repo, paid 50MiB over repos capped 32MiB each", () => {
    expect(STORAGE_FREE_QUOTA_BYTES).toBe(4 * 1024 * 1024);
    expect(STORAGE_EXPANDED_QUOTA_BYTES).toBe(50 * 1024 * 1024);
    expect(STORAGE_REPO_CAP_BYTES).toBe(32 * 1024 * 1024);
  });

  it("storage_quota: paid quota clamps to 50MiB across 2 repos, visible to user", async () => {
    const b = buildCockpitBackendsBatch10(paid())["membership-switch"]!;
    const r = (await b.storage_quota(40 * 1024 * 1024, { session: member })) as any;
    expect(r).toMatchObject({
      ok: true, tier: "expanded", quota_bytes: 50 * 1024 * 1024,
      repo_count: 2, per_repo_cap_bytes: 32 * 1024 * 1024,
      over_quota: false, remaining_bytes: 10 * 1024 * 1024,
      price: null, purchasable: false,
    });
    const free = (await buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!
      .storage_quota(0, { session: member })) as any;
    expect(free).toMatchObject({ tier: "free", quota_bytes: 4 * 1024 * 1024, repo_count: 1 });
  });

  it("repo_provision: paid plan splits 50MiB as 32+18 over two repos", async () => {
    const b = buildCockpitBackendsBatch10(paid())["membership-switch"]!;
    const r = (await b.repo_provision({ session: member })) as any;
    expect(r).toMatchObject({
      tier: "expanded", quota_bytes: 50 * 1024 * 1024, repo_count: 2,
      real_repo_created: false, price: null, purchasable: false,
    });
    expect(r.repos).toEqual([
      { repo: "user-usr-m1", quota_bytes: 32 * 1024 * 1024 },
      { repo: "user-usr-m1-2", quota_bytes: 18 * 1024 * 1024 },
    ]);
    expect(r.repos.reduce((s: number, x: any) => s + x.quota_bytes, 0)).toBe(r.quota_bytes);
    const free = (await buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!
      .repo_provision({ session: member })) as any;
    expect(free.repos).toEqual([{ repo: "user-usr-m1", quota_bytes: 4 * 1024 * 1024 }]);
  });

  it("frontends render 50 MB · 2仓 and refuse single-repo-50 / sum mismatch", async () => {
    const b = buildCockpitBackendsBatch10(paid())["membership-switch"]!;
    const q = await b.storage_quota(0, { session: member });
    expect(storageClient.renderQuota(storageClient.validateQuota(q))).toContain("50 MB · 2仓");
    expect(() => storageClient.validateQuota({ ...(q as any), repo_count: 1 }))
      .toThrow("bad_storage_quota_response");
    const p = await b.repo_provision({ session: member });
    expect(provisionClient.renderProvision(provisionClient.validateProvision(p))).toContain("扩容档 · 50 MB · 2仓");
    expect(() => provisionClient.validateProvision({
      ...(p as any), repos: [{ repo: "user-usr-m1", quota_bytes: 50 * 1024 * 1024 }],
    })).toThrow("bad_repo_provision_response");
    expect(() => provisionClient.validateProvision({
      ...(p as any),
      repos: [
        { repo: "user-usr-m1", quota_bytes: 32 * 1024 * 1024 },
        { repo: "user-usr-m1-2", quota_bytes: 17 * 1024 * 1024 },
      ],
    })).toThrow("bad_repo_provision_response");
  });
});
