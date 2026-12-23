import { describe, expect, it } from "vitest";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };
function harness() {
  let stored: any = defaultTierConfig();
  const deps = {
    loadConfig: async () => stored,
    saveConfig: async (c: any) => { stored = c; },
    now: () => "2026-12-23T17:59:00+08:00",
  };
  return { deps };
}
const req = (method: string, body?: unknown) =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const setPrice = (h: any, field: string, value: number) =>
  handleTierConfigAdminRoute(req("POST", { field, value, reason: "定价" }), admin, h.deps);

describe("tier-config admin face price summary", () => {
  it("summary follows priced state, never claims 价格未定 once priced", async () => {
    const h = harness();
    let b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, h.deps)).json();
    expect(b.summary_zh).toContain("价格未定不开售");
    expect(b.priced_paid_tier_count).toBe(0);

    await setPrice(h, "entry:monthly_cents", 1200);
    b = await (await handleTierConfigAdminRoute(req("GET"), admin, h.deps)).json();
    expect(b.priced_paid_tier_count).toBe(1);
    expect(b.summary_zh).toContain("月价已设定1/3档");
    expect(b.summary_zh).not.toContain("价格未定不开售");

    await setPrice(h, "medium:monthly_cents", 2500);
    await setPrice(h, "advanced:monthly_cents", 5500);
    b = await (await handleTierConfigAdminRoute(req("GET"), admin, h.deps)).json();
    expect(b.priced_paid_tier_count).toBe(3);
    expect(b.plan.all_paid_tiers_priced).toBe(true);
    expect(b.summary_zh).toContain("月价已设定3/3档");
    expect(b.summary_zh).toContain("仍未开售");
    expect(b.summary_zh).not.toContain("价格未定");
    // Setting values alone never opens sale.
    expect(b.price).toBeNull();
    expect(b.purchasable).toBe(false);
    expect(b.sellable).toBe(0);
  });
});
