import { describe, expect, it } from "vitest";
import {
  buildCockpitBackendsBatch10,
  STORAGE_EXPANDED_QUOTA_BYTES,
  STORAGE_FREE_QUOTA_BYTES,
  STORAGE_REPO_CAP_BYTES,
} from "../../src/lib/cockpit-ui-backends-batch10";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
// @ts-expect-error plain JS clients, CommonJS export
import storageClient from "../../public/js/membership-storage.js";
// @ts-expect-error plain JS clients, CommonJS export
import provisionClient from "../../public/js/membership-repo-provision.js";

const GiB = 1024 * 1024 * 1024;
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

describe("basic paid 1G pooled reuse (掌舵人 2026-12-23)", () => {
  it("constants: free 4MiB, basic paid logical 1GiB, repo cap 32MiB", () => {
    expect(STORAGE_FREE_QUOTA_BYTES).toBe(4 * 1024 * 1024);
    expect(STORAGE_EXPANDED_QUOTA_BYTES).toBe(GiB);
    expect(STORAGE_REPO_CAP_BYTES).toBe(32 * 1024 * 1024);
  });

  it("storage_quota: 1G is logical pooled, nothing physically reserved", async () => {
    const b = buildCockpitBackendsBatch10(paid())["membership-switch"]!;
    const r = (await b.storage_quota(40 * 1024 * 1024, { session: member })) as any;
    expect(r).toMatchObject({
      ok: true, tier: "expanded", quota_bytes: GiB, logical_quota_bytes: GiB,
      allocation: "pooled_logical", physical_reserved_bytes: 0,
      repo_count: 1, max_repo_count: 32, per_repo_cap_bytes: 32 * 1024 * 1024,
      over_quota: false, remaining_bytes: GiB - 40 * 1024 * 1024,
      price: null, purchasable: false,
    });
    expect(storageClient.renderQuota(storageClient.validateQuota(r))).toContain("1 GB");
    expect(() => storageClient.validateQuota({ ...r, physical_reserved_bytes: GiB }))
      .toThrow("bad_storage_quota_response");
  });

  it("repo_provision: initial segment only, segments grow on demand to 32 max", async () => {
    const b = buildCockpitBackendsBatch10(paid())["membership-switch"]!;
    const r = (await b.repo_provision({ session: member })) as any;
    expect(r).toMatchObject({
      tier: "expanded", quota_bytes: GiB, logical_quota_bytes: GiB,
      allocation: "pooled_on_demand", physical_reserved_bytes: 0,
      segment_growth: "on_demand", repo_count: 1, max_repo_count: 32,
      real_repo_created: false, price: null, purchasable: false,
    });
    expect(r.repos).toEqual([{ repo: "user-usr-m1", quota_bytes: 32 * 1024 * 1024 }]);
    expect(provisionClient.renderProvision(provisionClient.validateProvision(r)))
      .toContain("扩容档 · 1 GB · 按需扩仓");
    expect(() => provisionClient.validateProvision({ ...r, repo_count: 32 }))
      .toThrow("bad_repo_provision_response");
  });

  it("capacity pool: many 1G logical quotas reuse one physical pool", () => {
    const r = meterCapacityPool({
      repos: [
        { tier: "expanded", usedBytes: 10 * 1024 * 1024 },
        { tier: "expanded", usedBytes: 5 * 1024 * 1024 },
      ],
      opsUsedToday: 0,
      logicalQuotas: [GiB, GiB, GiB],
    } as any) as any;
    expect(r).toMatchObject({
      ok: true, allocation: "pooled_logical_reuse",
      logical_committed_bytes: 3 * GiB,
      physical_used_bytes: 15 * 1024 * 1024,
      physical_reserved_bytes: 0, admission_new_free_repo: true, price: null,
    });
    expect(r.oversubscription_ratio).toBeGreaterThan(100);
    expect(meterCapacityPool({ repos: [], opsUsedToday: 0, logicalQuotas: [-1] } as any))
      .toMatchObject({ ok: false });
  });
});
