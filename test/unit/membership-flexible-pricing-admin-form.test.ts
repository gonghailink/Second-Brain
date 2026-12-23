import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  FLEXIBLE_PRICING_ADMIN_PATH,
  handleFlexiblePricingAdminRoute,
} from "../../src/lib/membership-flexible-pricing-admin-core";
import { defaultFlexiblePricing } from "../../src/lib/flexible-pricing-core";

// @ts-ignore frontend client is plain JS
import client from "../../public/js/membership-flexible-pricing-admin-form.js";

const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };

function harness() {
  let stored: any = null;
  const deps = {
    loadConfig: async () => stored,
    saveConfig: async (c: any, expected?: number) => {
      if ((stored?.version ?? 0) !== expected) throw new Error("flexible_pricing_version_race");
      stored = c;
    },
    now: () => "2026-12-23T20:05:00+08:00",
  };
  const fetchFn = async (url: string, opts: any = {}) => {
    expect(url).toBe(FLEXIBLE_PRICING_ADMIN_PATH);
    return handleFlexiblePricingAdminRoute(
      new Request(`https://mother.example${url}`, {
        method: opts.method || "GET",
        headers: opts.headers || {},
        body: opts.body,
      }),
      admin, deps);
  };
  return { deps, fetchFn, get stored() { return stored; } };
}

describe("flexible-pricing admin form face", () => {
  it("renders tier/term/pack/region inputs, fixed legs disabled", async () => {
    const h = harness();
    const face: any = await (await h.fetchFn(FLEXIBLE_PRICING_ADMIN_PATH)).json();
    expect(client.validateAdminFace(face)).toBe(true);
    const html = client.renderAdminForm(face);
    for (const f of ["tier:entry", "tier:medium", "tier:advanced",
      "term:quarterly_months_paid", "term:semiannual_months_paid",
      "term:annual_months_paid", "region:developed", "region:upper_middle",
      "region:lower_middle", "region:low"]) {
      expect(html).toContain(`data-pricing-field="${f}"`);
    }
    expect(html).toMatch(/data-pricing-field="tier:free"[^>]*disabled/);
    expect(html).toMatch(/data-pricing-field="term:monthly_months_paid"[^>]*disabled/);
    expect(html).toContain("改数值不发版");
    expect(html).toContain("未开售");
  });

  it("saves a whole repricing batch with version lock, price stays null", async () => {
    const h = harness();
    const face: any = await (await h.fetchFn(FLEXIBLE_PRICING_ADMIN_PATH)).json();
    const values: Record<string, string> = client.currentValues(face);
    values["tier:entry"] = "1000";
    values["tier:medium"] = "2000";
    values["tier:advanced"] = "5000";
    values["term:quarterly_months_paid"] = "2.85";
    values["term:semiannual_months_paid"] = "5.4";
    values["region:low"] = "0.25";
    const out = await client.saveAdminForm(face, values, "首定价", h.fetchFn);
    expect(out.ok).toBe(true);
    expect(out.face.price).toBeNull();
    expect(out.face.purchasable).toBe(false);
    expect(out.face.sellable).toBe(0);
    expect(h.stored.tier_monthly_cents).toMatchObject({ entry: 1000, medium: 2000, advanced: 5000 });
    expect(h.stored.term_months_paid).toMatchObject({ quarterly: 2.85, semiannual: 5.4, annual: 10 });
    expect(h.stored.region_coefficient.low).toBe(0.25);
    // Stale form (old version) conflicts instead of overwriting.
    const stale = await client.saveAdminForm(face, { ...values, "tier:entry": "1100" }, "再改", h.fetchFn);
    expect(stale.ok).toBe(false);
    expect(stale.reason).toBe("version_conflict");
    expect(h.stored.tier_monthly_cents.entry).toBe(1000);
  });

  it("refuses garbage, fixed-leg tamper and reasonless saves whole", async () => {
    const h = harness();
    const face: any = await (await h.fetchFn(FLEXIBLE_PRICING_ADMIN_PATH)).json();
    const values: Record<string, string> = client.currentValues(face);
    expect(client.collectChanges(face, { ...values, "tier:entry": "10.5" }).ok).toBe(false);
    expect(client.collectChanges(face, { ...values, "tier:free": "100" }).ok).toBe(false);
    expect(client.collectChanges(face, { ...values, "region:low": "0.123" }).ok).toBe(false);
    expect(client.collectChanges(face, { ...values, "region:low": "" }).ok).toBe(false);
    const noReason = await client.saveAdminForm(face, { ...values, "tier:entry": "1000" }, " ", h.fetchFn);
    expect(noReason.ok).toBe(false);
    expect(h.stored).toBeNull();
    // Tampered face (sellable flipped) never renders.
    expect(client.validateAdminFace({ ...face, sellable: 1 })).toBe(false);
    expect(client.renderAdminForm({ ...face, price: 100 })).toBe("");
  });

  it("is mounted in the cockpit page", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-flexible-pricing-admin-form"');
    expect(html).toContain('src="js/membership-flexible-pricing-admin-form.js"');
    expect(defaultFlexiblePricing().tier_monthly_cents.entry).toBeNull();
  });
});
