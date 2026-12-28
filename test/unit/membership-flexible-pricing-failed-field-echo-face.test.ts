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
    saveConfig: async (config) => { row = config; },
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

// Batch repricing failed_field echoed the raw field name: an
// unbounded or lone-surrogate ("tier:\ud800") name came back
// whole in the admin response, and UTF-8 encoding rewrites the
// half-character to U+FFFD. Only a bounded clean name may echo.
describe("灵活定价批量失败字段回显面 (sellable=0)", () => {
  it("畸形字段名整批拒绝且不回显, 界内未知名字段照常具名", async () => {
    const h = harness(priced());
    for (const field of [
      "tier:\ud800",
      "tier:\udc00x",
      `pack:${"a".repeat(200)}`,
      "x".repeat(5000),
    ]) {
      const r = await handleFlexiblePricingAdminRoute(req({
        changes: [{ field, value: 1500 }],
        reason: "调价", expected_version: 3,
      }), admin, h.deps);
      expect(r.status).toBe(400);
      const text = await r.text();
      const b: any = JSON.parse(text);
      expect(b.reason).toBe("unknown_field");
      expect(b.failed_field).toBeUndefined();
      expect(text).not.toContain("\\ud800");
      expect(text).not.toContain("\\udc00");
      expect(b.sellable).toBe(0);
      expect(b.purchasable).toBe(false);
    }
    // Duplicate malformed name: same no-echo refusal.
    const dup = await handleFlexiblePricingAdminRoute(req({
      changes: [
        { field: "tier:\ud800", value: 1500 },
        { field: "tier:\ud800", value: 1600 },
      ],
      reason: "调价", expected_version: 3,
    }), admin, h.deps);
    expect(dup.status).toBe(400);
    const dupBody: any = await dup.json();
    expect(dupBody.reason).toBe("duplicate_field");
    expect(dupBody.failed_field).toBeUndefined();
    // In-bound unknown names still named for diagnosis, astral kept.
    for (const field of ["tier:platinum", "tier:😀"]) {
      const r = await handleFlexiblePricingAdminRoute(req({
        changes: [{ field, value: 1500 }],
        reason: "调价", expected_version: 3,
      }), admin, h.deps);
      expect(r.status).toBe(400);
      const b: any = await r.json();
      expect(b.reason).toBe("unknown_field");
      expect(b.failed_field).toBe(field);
    }
    // Nothing ever landed.
    expect(h.row?.version).toBe(3);
    expect(h.row?.tier_monthly_cents.entry).toBe(1000);
  });
});
