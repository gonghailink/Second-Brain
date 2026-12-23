import { describe, expect, it } from "vitest";
import { planSellFunctionDataSecret } from "../../src/lib/sell-function-data-secret-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/membership-sell-function-data-secret.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("sell functions, data only to advanced (price=null)", () => {
  it("features sold to all tiers; our data sold only to advanced, middle brings own", () => {
    const r = planSellFunctionDataSecret({}) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.model).toBe("sell_functions_data_advanced_only");
    const by = Object.fromEntries(r.tiers.map((t: any) => [t.tier, t]));
    // ordinary: functions only, no data at all
    expect(by.ordinary.sells_functions).toBe(true);
    expect(by.ordinary.our_data_access).toBe(false);
    expect(by.ordinary.data_source).toBe("none");
    // middle: functions + bring-your-own data sources, never ours
    expect(by.middle.sells_functions).toBe(true);
    expect(by.middle.our_data_access).toBe(false);
    expect(by.middle.data_source).toBe("bring_your_own");
    // advanced: functions + our world data
    expect(by.advanced.sells_functions).toBe(true);
    expect(by.advanced.our_data_access).toBe(true);
    expect(by.advanced.data_source).toBe("ours_plus_own");
    for (const t of r.tiers) { expect(t.price).toBeNull(); expect(t.purchasable).toBe(false); }
  });

  it("data stays secret: catalogue/sources not public, bus data plane advanced-only", () => {
    const r = planSellFunctionDataSecret({}) as any;
    expect(r.data_secret.our_data_is_world_data).toBe(true);
    expect(r.data_secret.catalogue_public).toBe(false);
    expect(r.data_secret.source_list_public).toBe(false);
    expect(r.data_secret.sold_to_tiers).toEqual(["advanced"]);
    // bus relief: non-data users never touch the bus data plane
    expect(r.bus_data_plane.allowed_tiers).toEqual(["advanced"]);
    expect(r.bus_data_plane.non_data_users_filtered).toBe(true);
  });

  it("current user: our data only with data_interface entitlement or admin; junk fails closed", () => {
    expect((planSellFunctionDataSecret({}) as any).current.can_access_our_data).toBe(false);
    expect((planSellFunctionDataSecret({ entitlements: { data_interface: true } }) as any).current.can_access_our_data).toBe(true);
    expect((planSellFunctionDataSecret({ admin: true }) as any).current.can_access_our_data).toBe(true);
    expect(() => planSellFunctionDataSecret({ entitlements: { data_interface: "yes" as never } })).toThrow();
  });

  it("backend face whitelisted, member without entitlement gets no our-data", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("sell_function_data_secret");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.sell_function_data_secret({ session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.current.can_access_our_data).toBe(false);
  });

  it("frontend validates fail-closed and index wires section+script", () => {
    const good = planSellFunctionDataSecret({}) as any;
    expect(() => (client as any).validateSellFunctionDataSecret(good)).not.toThrow();
    const leak = structuredClone(good);
    leak.tiers[1].our_data_access = true; // middle leaking our data
    expect(() => (client as any).validateSellFunctionDataSecret(leak)).toThrow();
    const pub = structuredClone(good);
    pub.data_secret.catalogue_public = true;
    expect(() => (client as any).validateSellFunctionDataSecret(pub)).toThrow();
    const priced = structuredClone(good);
    priced.price = 55;
    expect(() => (client as any).validateSellFunctionDataSecret(priced)).toThrow();
    const html = (client as any).renderSellFunctionDataSecret(good);
    expect(html).toContain("卖功能");
    expect(html).toContain("高级");
    const index = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
    expect(index).toContain('id="cockpit-membership-sell-function-data-secret"');
    expect(index).toContain('id="cockpit-membership-sell-function-data-secret-msg" role="status" aria-live="polite"');
    expect(index).toContain('<script src="js/membership-sell-function-data-secret.js" defer></script>');
  });
});
