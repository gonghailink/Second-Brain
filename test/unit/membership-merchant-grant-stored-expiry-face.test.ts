// Merchant grant stored-expiry face: planMerchantGrant mirrors
// the data-pack grant road, but its existingExpiresAt had no
// producer horizon — a polluted year-9999 entitlement row was
// extended into a near-permanent shop/ads switch. Far-future
// existing expiry is now ignored (fresh term from now), live
// producer expiry still extends, extreme now refuses named.
import { describe, expect, it } from "vitest";
import { planMerchantGrant } from "../../src/lib/virtual-shop-ads-core";

const NOW = Date.UTC(2026, 11, 28);
const base = { sku: "virtual_shop", configuredMonthlyCents: 2000, termMonths: 12, nowMs: NOW };

describe("merchant grant stored expiry face", () => {
  it("polluted far-future existing expiry never extends", () => {
    for (const bad of [
      Date.UTC(9999, 0, 1),
      NOW + 11 * 366 * 86_400_000,
      Number.MAX_SAFE_INTEGER,
      "2999-01-01",
      Number.POSITIVE_INFINITY,
      Number.NaN,
      -1,
      null,
    ]) {
      const g: any = planMerchantGrant({ ...base, existingExpiresAt: bad });
      expect(g.ok).toBe(true);
      expect(g.extends_existing).toBe(false);
      expect(g.starts_at).toBe(NOW);
      expect(g.expires_at).toBe(Date.UTC(2027, 11, 28));
    }
  });

  it("live producer expiry still extends, horizon edge inclusive", () => {
    const live = Date.UTC(2027, 5, 15);
    const g: any = planMerchantGrant({ ...base, existingExpiresAt: live });
    expect(g.ok).toBe(true);
    expect(g.extends_existing).toBe(true);
    expect(g.starts_at).toBe(live);
    expect(g.expires_at).toBe(Date.UTC(2028, 5, 15));

    const edge = NOW + 10 * 366 * 86_400_000;
    const e: any = planMerchantGrant({ ...base, termMonths: 1, existingExpiresAt: edge });
    expect(e.ok).toBe(true);
    expect(e.extends_existing).toBe(true);
    expect(e.starts_at).toBe(edge);
  });

  it("extreme now refuses named, price gate unchanged", () => {
    for (const badNow of [Number.MAX_SAFE_INTEGER, Date.UTC(9999, 11, 31), 0, -5, Number.NaN]) {
      expect(planMerchantGrant({ ...base, nowMs: badNow }))
        .toEqual({ ok: false, reason: "now_invalid" });
    }
    expect(planMerchantGrant({ sku: "virtual_ads", configuredMonthlyCents: null, nowMs: NOW }))
      .toEqual({ ok: false, reason: "price_pending_no_grant" });
  });
});
