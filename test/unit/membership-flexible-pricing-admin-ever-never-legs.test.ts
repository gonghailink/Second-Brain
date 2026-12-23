import { describe, expect, it } from "vitest";
import {
  FLEXIBLE_PRICING_ADMIN_PATH,
  handleFlexiblePricingAdminRoute,
  type FlexiblePricingAdminDeps,
} from "../../src/lib/membership-flexible-pricing-admin-core";
import {
  adminSetPrices,
  defaultFlexiblePricing,
  type FlexiblePricingConfig,
} from "../../src/lib/flexible-pricing-core";

const admin = { userId: "owner", role: "admin", exp: 9999999999 } as never;
const AT = "2026-12-23T19:45:00+08:00";

function harness(stored: FlexiblePricingConfig | null): FlexiblePricingAdminDeps {
  return {
    loadConfig: async () => stored,
    saveConfig: async () => {},
    now: () => AT,
  };
}
const get = () =>
  new Request(`https://mother.example${FLEXIBLE_PRICING_ADMIN_PATH}`);

describe("灵活定价后台曾改/从未改腿名单单源 (price=null未开售)", () => {
  it("默认面: 曾改为空, 从未改含全部腿含地区系数", async () => {
    const r = await handleFlexiblePricingAdminRoute(get(), admin, harness(null));
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.ever_changed_legs).toEqual([]);
    expect(b.ever_changed_leg_count).toBe(0);
    expect(b.ever_changed_zh).toBe("");
    expect(b.never_changed_legs).toEqual([
      "tier:entry", "tier:medium", "tier:advanced",
      "term:monthly", "term:quarterly", "term:semiannual", "term:annual",
      "addon:virtual_shop", "addon:virtual_ads",
      "region:developed", "region:upper_middle",
      "region:lower_middle", "region:low",
    ]);
    expect(b.never_changed_leg_count).toBe(b.never_changed_legs.length);
    expect(b.never_changed_zh).toContain("入门档月价从未改");
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });

  it("定价后改回待定仍属曾改, 与从未改对账互补", async () => {
    const r0 = adminSetPrices(defaultFlexiblePricing(), {
      actor_is_admin: true, actor: "owner", at: AT, reason: "首定价",
      changes: [
        { field: "tier:entry", price_cents: 1000 },
        { field: "term:quarterly_months_paid", price_cents: 2.85 },
        { field: "pack:trade", price_cents: 500 },
        { field: "region:low", price_cents: 0.25 },
      ],
    });
    if (!r0.ok) throw new Error(r0.reason);
    const r1 = adminSetPrices(r0.config, {
      actor_is_admin: true, actor: "owner", at: AT, reason: "入门改回待定",
      changes: [{ field: "tier:entry", price_cents: null }],
    });
    if (!r1.ok) throw new Error(r1.reason);
    const r = await handleFlexiblePricingAdminRoute(get(), admin, harness(r1.config));
    const b: any = await r.json();
    // 改回待定: 当前待定, 但曾改过, 不得与从未改混同
    expect(b.pending_legs).toContain("tier:entry");
    expect(b.ever_changed_legs).toEqual([
      "tier:entry", "term:quarterly", "pack:trade", "region:low",
    ]);
    expect(b.ever_changed_leg_count).toBe(4);
    expect(b.ever_changed_zh).toContain("入门档月价曾改");
    expect(b.never_changed_legs).not.toContain("tier:entry");
    expect(b.never_changed_legs).toContain("tier:medium");
    expect(b.ever_changed_leg_count + b.never_changed_leg_count)
      .toBe(b.ever_changed_legs.length + b.never_changed_legs.length);
  });

  it("预览面同带曾改名单: 试算腿入曾改, 未保存", async () => {
    const req = new Request(
      `https://mother.example${FLEXIBLE_PRICING_ADMIN_PATH}`,
      {
        method: "POST",
        body: JSON.stringify({
          field: "tier:advanced", value: 6000, reason: "预览高级价",
          preview: true,
        }),
      },
    );
    const r = await handleFlexiblePricingAdminRoute(req, admin, harness(null));
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.preview).toBe(true);
    expect(b.saved).toBe(false);
    expect(b.ever_changed_legs).toEqual(["tier:advanced"]);
    expect(b.never_changed_legs).not.toContain("tier:advanced");
  });
});
