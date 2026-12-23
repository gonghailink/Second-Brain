import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import pkgClient from "../../public/js/membership-package-area.js";
const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
function fakeEnv(grants: string[] = []) {
  const events = grants.map((feature, i) => ({ id: `ev-${i}`, actor_id: "usr-a", target_user_id: "usr-m", workspace_id: "", event: "membership_entitlement_set", payload: JSON.stringify({ feature, action: "grant", expires_at: null }), created_at: Date.now() }));
  const DB = { prepare(sql: string) { const call = { binds: [] as unknown[] }; return { bind(...b: unknown[]) { call.binds = b; return this; }, async run() { return { success: true }; }, async first() { return null; }, async all() { if (sql.includes("event = 'membership_entitlement_set'")) return { results: events.filter((e) => e.target_user_id === call.binds[0]) }; return { results: [] }; } }; } };
  return { DB } as never;
}
describe("membership bundle rows", () => {
  it("bundle row renders sellable=0 price=null not purchasable, owned only when all members owned", async () => {
    const b = buildCockpitBackendsBatch10(fakeEnv(["data_sale"]))["membership-switch"]!;
    const r = (await b.package_area({ session: member })) as any;
    const bundle = r.packages.find((p: any) => p.kind === "bundle");
    expect(bundle).toBeTruthy();
    expect(bundle.sellable).toBe(0); expect(bundle.price).toBeNull(); expect(bundle.purchasable).toBe(false);
    expect(bundle.members.length).toBeGreaterThan(1); expect(bundle.owned).toBe(false);
    expect(bundle.order_block_code).toBe("ORDER_NOT_SELLABLE");
    const b2 = buildCockpitBackendsBatch10(fakeEnv(bundle.members))["membership-switch"]!;
    const r2 = (await b2.package_area({ session: member })) as any;
    expect(r2.packages.find((p: any) => p.kind === "bundle").owned).toBe(true);
    const html = pkgClient.renderPackages(r.packages);
    expect(html).toContain("套餐"); expect(html).toContain("暂未开放");
  });
  it("admin bundle owned direct-through; place_order known bundle not sellable, unknown bundle unknown", async () => {
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.package_area({ session: admin })) as any;
    const bundle = r.packages.find((p: any) => p.kind === "bundle");
    expect(bundle.owned).toBe(true);
    const rej = (await b.place_order(bundle.sku, { session: member })) as any;
    expect(rej.code).toBe("ORDER_NOT_SELLABLE"); expect(rej.price).toBeNull(); expect(rej.order_id).toBeNull();
    const unk = (await b.place_order("bundle_nope", { session: member })) as any;
    expect(unk.code).toBe("ORDER_UNKNOWN_SKU");
  });
});
