import { describe, expect, it } from "vitest";
import { planDataPackGrant, categoryOfPackKey }
  from "../../src/lib/membership-data-pack-grant-core";

const now = Date.UTC(2026, 11, 28);

describe("data pack category dimension T3", () => {
  it("category-keyed pack derives its class; generic pack needs explicit", () => {
    const derived: any = planDataPackGrant({
      sku: "pack:energy", configuredMonthlyCents: 500, nowMs: now });
    expect(derived.ok).toBe(true);
    expect(derived.category_id).toBe("energy");
    expect(derived.category_feature).toBe("data_category:energy");
    const explicit: any = planDataPackGrant({
      sku: "pack:pro-bundle", configuredMonthlyCents: 500,
      categoryId: "trade", nowMs: now });
    expect(explicit.category_id).toBe("trade");
    const none: any = planDataPackGrant({
      sku: "pack:pro-bundle", configuredMonthlyCents: 500, nowMs: now });
    expect(none.category_id).toBeNull();
    expect(categoryOfPackKey("energy")).toBe("energy");
    expect(categoryOfPackKey("pro-bundle")).toBeNull();
  });

  it("unknown, licence-blocked and mismatched categories refuse named", () => {
    expect(planDataPackGrant({ sku: "pack:x", configuredMonthlyCents: 500,
      categoryId: "nope", nowMs: now }))
      .toEqual({ ok: false, reason: "unknown_data_category" });
    expect(planDataPackGrant({ sku: "pack:military_spending",
      configuredMonthlyCents: 500, nowMs: now }))
      .toEqual({ ok: false, reason: "category_license_blocked_no_grant" });
    expect(planDataPackGrant({ sku: "pack:energy",
      configuredMonthlyCents: 500, categoryId: "trade", nowMs: now }))
      .toEqual({ ok: false, reason: "category_pack_mismatch" });
    // Price gate still holds for a valid category pack.
    expect(planDataPackGrant({ sku: "pack:energy",
      configuredMonthlyCents: null, nowMs: now }))
      .toEqual({ ok: false, reason: "price_pending_no_grant" });
  });

  it("inherited categoryId never impersonates", () => {
    const inherited = Object.create({ categoryId: "energy" });
    Object.assign(inherited, { sku: "pack:pro-bundle",
      configuredMonthlyCents: 500, nowMs: now });
    const plan: any = planDataPackGrant(inherited);
    expect(plan.ok).toBe(true);
    expect(plan.category_id).toBeNull();
  });
});
