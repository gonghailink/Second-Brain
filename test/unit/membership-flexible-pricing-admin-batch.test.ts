import { describe, expect, it } from "vitest";
import {
  FLEXIBLE_PRICING_ADMIN_PATH,
  handleFlexiblePricingAdminRoute,
  type FlexiblePricingAdminDeps,
} from "../../src/lib/membership-flexible-pricing-admin-core";
import { adminSetPrice, defaultFlexiblePricing, type FlexiblePricingConfig } from "../../src/lib/flexible-pricing-core";

const admin = { userId: "owner", role: "admin", exp: 9999999999 } as never;
const AT = "2026-12-23T19:12:00+08:00";

function priced(): FlexiblePricingConfig {
  let c = defaultFlexiblePricing();
  for (const [field, v] of [["tier:entry", 1000], ["tier:medium", 2000], ["tier:advanced", 3000]] as const) {
    const r = adminSetPrice(c, { actor_is_admin: true, actor: "owner", field, price_cents: v, at: AT, reason: "首定价" });
    if (!r.ok) throw new Error(r.reason);
    c = r.config;
  }
  return c;
}
function harness(stored: FlexiblePricingConfig | null) {
  let row = stored;
  const deps: FlexiblePricingAdminDeps = {
    loadConfig: async () => row,
    saveConfig: async (config, expectedVersion) => {
      if ((row?.version ?? 0) !== expectedVersion) throw new Error("flexible_pricing_version_race");
      row = config;
    },
    now: () => AT,
  };
  return { deps, get row() { return row; } };
}
const req = (body: unknown) =>
  new Request(`https://mother.example${FLEXIBLE_PRICING_ADMIN_PATH}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("灵活定价后台批量原子改价 (price=null未开售)", () => {
  it("整套调价一次落盘: 中间态倒挂不卡, 审计逐项, 版本逐项涨", async () => {
    const h = harness(priced());
    // entry 1000->2500 alone inverts vs medium 2000; batch final
    // 2500/2600/2700 is monotonic, must land atomically.
    const r = await handleFlexiblePricingAdminRoute(req({
      changes: [
        { field: "tier:entry", value: 2500 },
        { field: "tier:medium", value: 2600 },
        { field: "tier:advanced", value: 2700 },
      ],
      reason: "整套调价", expected_version: 3,
    }), admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.config.version).toBe(6);
    expect(b.config.tier_monthly_cents).toMatchObject({ entry: 2500, medium: 2600, advanced: 2700 });
    expect(b.config.audit).toHaveLength(6);
    expect(b.config.audit.slice(3).map((a: any) => a.field))
      .toEqual(["tier:entry", "tier:medium", "tier:advanced"]);
    expect(b.purchasable).toBe(false);
    expect(b.sellable).toBe(0);
    expect(h.row?.version).toBe(6);
  });

  it("批中一项不合法整批不落盘, 具名失败字段", async () => {
    const h = harness(priced());
    const r = await handleFlexiblePricingAdminRoute(req({
      changes: [
        { field: "tier:entry", value: 1500 },
        { field: "tier:free", value: 100 },
      ],
      reason: "整套调价", expected_version: 3,
    }), admin, h.deps);
    expect(r.status).toBe(400);
    const b: any = await r.json();
    expect(b.reason).toBe("free_tier_fixed_zero");
    expect(b.failed_field).toBe("tier:free");
    expect(h.row?.version).toBe(3);
    expect(h.row?.tier_monthly_cents.entry).toBe(1000);
  });

  it("最终态倒挂整批拒绝不落盘; 重复字段/空批/幽灵键整拒", async () => {
    const h = harness(priced());
    const inverted = await handleFlexiblePricingAdminRoute(req({
      changes: [{ field: "tier:entry", value: 2500 }],
      reason: "调价", expected_version: 3,
    }), admin, h.deps);
    expect(inverted.status).toBe(400);
    expect((await inverted.json() as any).reason).toBe("tier_price_monotonicity_broken");
    const dup = await handleFlexiblePricingAdminRoute(req({
      changes: [
        { field: "tier:entry", value: 1500 },
        { field: "tier:entry", value: 1600 },
      ],
      reason: "调价", expected_version: 3,
    }), admin, h.deps);
    expect(dup.status).toBe(400);
    expect((await dup.json() as any).reason).toBe("duplicate_field");
    const empty = await handleFlexiblePricingAdminRoute(req({
      changes: [], reason: "调价", expected_version: 3,
    }), admin, h.deps);
    expect(empty.status).toBe(400);
    const ghost = await handleFlexiblePricingAdminRoute(req({
      changes: [{ field: "tier:entry", value: 1500, sellable: 1 }],
      reason: "调价", expected_version: 3,
    }), admin, h.deps);
    expect(ghost.status).toBe(400);
    expect(h.row?.version).toBe(3);
  });
});
