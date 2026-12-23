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
const AT = "2026-12-23T19:20:00+08:00";

function harness(stored: FlexiblePricingConfig | null) {
  const deps: FlexiblePricingAdminDeps = {
    loadConfig: async () => stored,
    saveConfig: async () => {},
    now: () => AT,
  };
  return deps;
}
const get = () =>
  new Request(`https://mother.example${FLEXIBLE_PRICING_ADMIN_PATH}`);

describe("灵活定价后台最近改动中文单源 (price=null未开售)", () => {
  it("默认面: 审计0条, 最近改动诚实null不编", async () => {
    const r = await handleFlexiblePricingAdminRoute(get(), admin, harness(null));
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.audit_count).toBe(0);
    expect(b.audit_latest).toBeNull();
    expect(b.price).toBeNull();
    expect(b.purchasable).toBe(false);
    expect(b.sellable).toBe(0);
  });

  it("改价后: 最近改动具名字段中文+旧新值+理由, 与审计链末条同源", async () => {
    const r0 = adminSetPrices(defaultFlexiblePricing(), {
      actor_is_admin: true, actor: "owner", at: AT, reason: "首定价",
      changes: [
        { field: "tier:medium", price_cents: 2500 },
        { field: "region:low", price_cents: 0.25 },
      ],
    });
    if (!r0.ok) throw new Error(r0.reason);
    const r = await handleFlexiblePricingAdminRoute(get(), admin, harness(r0.config));
    const b: any = await r.json();
    expect(b.audit_count).toBe(2);
    expect(b.audit_latest.seq).toBe(2);
    expect(b.audit_latest.field).toBe("region:low");
    expect(b.audit_latest.actor).toBe("owner");
    expect(b.audit_latest.summary_zh).toContain("低收入");
    expect(b.audit_latest.summary_zh).toContain("0.2");
    expect(b.audit_latest.summary_zh).toContain("0.25");
    expect(b.audit_latest.summary_zh).toContain("首定价");
  });

  it("改回待定: 最近改动新值读待定, 不读作零价", async () => {
    const r0 = adminSetPrices(defaultFlexiblePricing(), {
      actor_is_admin: true, actor: "owner", at: AT, reason: "首定价",
      changes: [{ field: "pack:trade", price_cents: 500 }],
    });
    if (!r0.ok) throw new Error(r0.reason);
    const r1 = adminSetPrices(r0.config, {
      actor_is_admin: true, actor: "owner", at: AT, reason: "贸易包改回待定",
      changes: [{ field: "pack:trade", price_cents: null }],
    });
    if (!r1.ok) throw new Error(r1.reason);
    const r = await handleFlexiblePricingAdminRoute(get(), admin, harness(r1.config));
    const b: any = await r.json();
    expect(b.audit_count).toBe(2);
    expect(b.audit_latest.new_value).toBeNull();
    expect(b.audit_latest.summary_zh).toContain("数据包trade");
    expect(b.audit_latest.summary_zh).toContain("500");
    expect(b.audit_latest.summary_zh).toContain("待定");
    expect(b.audit_latest.summary_zh).not.toContain("改为 0");
  });
});
