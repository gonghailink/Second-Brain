import { describe, expect, it } from "vitest";
import {
  buildCockpitBackendsBatch10,
  STORAGE_DATA_PAID_QUOTA_BYTES,
  STORAGE_EXPANDED_QUOTA_BYTES,
} from "../../src/lib/cockpit-ui-backends-batch10";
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
const grant = (feature: string) => ({ feature, action: "grant", expires_at: null });

describe("data paid stacks capacity tier (掌舵人 2026-12-23 混加数据付费再升容量)", () => {
  it("constants: data-paid tier advanced generous logical 10GiB", () => {
    expect(STORAGE_EXPANDED_QUOTA_BYTES).toBe(GiB);
    expect(STORAGE_DATA_PAID_QUOTA_BYTES).toBe(10 * GiB);
  });

  it("storage_quota: basic paid + data paid = data_expanded 10G pooled", async () => {
    const b = buildCockpitBackendsBatch10(fakeEnv([grant("storage_expanded"), grant("data_sale")]))["membership-switch"]!;
    const r = (await b.storage_quota(0, { session: member })) as any;
    expect(r).toMatchObject({
      ok: true, tier: "data_expanded", quota_bytes: 10 * GiB,
      logical_quota_bytes: 10 * GiB, allocation: "pooled_logical",
      physical_reserved_bytes: 0, repo_count: 1, max_repo_count: 320,
      data_paid: true, data_upgrade_available: false,
      price: null, purchasable: false,
    });
    expect(storageClient.renderQuota(storageClient.validateQuota(r))).toContain("10 GB");
    // Quota values are admin-settable config (数值不写死): a
    // retuned quota renders; broken relations still fail closed.
    expect(storageClient.validateQuota({ ...r, quota_bytes: GiB, logical_quota_bytes: GiB, max_repo_count: 32 }).quota_bytes).toBe(GiB);
    expect(() => storageClient.validateQuota({ ...r, logical_quota_bytes: GiB }))
      .toThrow("bad_storage_quota_response");
  });

  it("basic paid alone stays 1G and shows data-stack upgrade; data alone stays free", async () => {
    const b1 = buildCockpitBackendsBatch10(fakeEnv([grant("storage_expanded")]))["membership-switch"]!;
    const r1 = (await b1.storage_quota(0, { session: member })) as any;
    expect(r1).toMatchObject({
      tier: "expanded", quota_bytes: GiB, data_paid: false,
      data_upgrade_available: true, data_upgrade_sku: "data_sale",
      next_tier_quota_bytes: 10 * GiB, price: null,
    });
    const b2 = buildCockpitBackendsBatch10(fakeEnv([grant("data_sale")]))["membership-switch"]!;
    const r2 = (await b2.storage_quota(0, { session: member })) as any;
    expect(r2).toMatchObject({ tier: "free", quota_bytes: 4 * 1024 * 1024, data_paid: true, data_upgrade_available: false });
  });

  it("repo_provision: data tier plans initial segment, grows on demand to 320 max", async () => {
    const b = buildCockpitBackendsBatch10(fakeEnv([grant("storage_expanded"), grant("data_sale")]))["membership-switch"]!;
    const r = (await b.repo_provision({ session: member })) as any;
    expect(r).toMatchObject({
      tier: "data_expanded", quota_bytes: 10 * GiB, logical_quota_bytes: 10 * GiB,
      allocation: "pooled_on_demand", physical_reserved_bytes: 0,
      segment_growth: "on_demand", repo_count: 1, max_repo_count: 320,
      real_repo_created: false, price: null, purchasable: false,
    });
    expect(provisionClient.validateProvision(r)).toBe(r);
    expect(() => provisionClient.validateProvision({ ...r, max_repo_count: 32 }))
      .toThrow("bad_repo_provision_response");
  });
});
