import { describe, expect, it } from "vitest";
import {
  buildCockpitBackendsBatch10,
  STORAGE_EXPANDED_QUOTA_BYTES,
  STORAGE_FREE_QUOTA_BYTES,
} from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };

function fakeEnv(entitlements: Record<string, unknown>[] = []) {
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() { return { success: true, meta: { changes: 0 } }; },
        async first() { return null; },
        async all() {
          if (sql.includes("admin_events")) {
            return {
              results: entitlements.map((payload, i) => ({
                id: `ev-${i}`, actor_id: "usr-a", target_user_id: call.binds[0],
                workspace_id: "ws", event: "membership_entitlement_set",
                payload: JSON.stringify(payload), created_at: Date.now() - i,
              })),
            };
          }
          return { results: [] };
        },
      };
    },
  };
  return { DB } as never;
}

describe("membership storage_quota face (free small, upgrade expands)", () => {
  it("whitelist admits storage_quota and package area lists the sku", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("storage_quota");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const area = (await b.package_area({ session: member })) as any;
    const row = area.packages.find((p: any) => p.sku === "storage_expanded");
    expect(row).toMatchObject({ price: null, purchasable: false, owned: false });
  });

  it("free member gets small quota, over-quota flags upgrade", async () => {
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.storage_quota(STORAGE_FREE_QUOTA_BYTES + 1, { session: member })) as any;
    expect(r).toMatchObject({
      ok: true, tier: "free", quota_bytes: STORAGE_FREE_QUOTA_BYTES,
      over_quota: true, remaining_bytes: 0,
      upgrade_available: true, upgrade_sku: "storage_expanded",
      price: null, purchasable: false,
    });
  });

  it("expanded entitlement raises quota; payload quota clamps to repo cap", async () => {
    const env = fakeEnv([{ feature: "storage_expanded", action: "grant", expires_at: null, quota: 10 ** 12 }]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.storage_quota(1024, { session: member })) as any;
    expect(r).toMatchObject({
      ok: true, tier: "expanded", quota_bytes: STORAGE_EXPANDED_QUOTA_BYTES,
      over_quota: false, upgrade_available: false, price: null,
    });
    expect(r.remaining_bytes).toBe(STORAGE_EXPANDED_QUOTA_BYTES - 1024);
  });

  it("admin direct-through unlimited; junk used_bytes rejected", async () => {
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.storage_quota(10 ** 9, { session: admin })) as any;
    expect(r).toMatchObject({ ok: true, tier: "admin", quota_bytes: null, over_quota: false });
    for (const junk of [-1, Number.NaN, "lots", null]) {
      const bad = (await b.storage_quota(junk, { session: member })) as any;
      expect(bad).toMatchObject({ ok: false, reason: "invalid_used_bytes", price: null });
    }
  });
});
