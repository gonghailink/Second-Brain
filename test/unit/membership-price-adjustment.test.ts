import { describe, expect, it } from "vitest";
import { planPriceAdjustment, evaluatePriceAdjustment } from "../../src/lib/price-adjustment-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-price-adjustment.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("competitive adjustable price, raise only after users rooted (price=null)", () => {
  it("launch price competitive vs big factories, adjustable not hardcoded", () => {
    const r = planPriceAdjustment() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.adjustable).toBe(true);
    expect(r.hardcoded_price).toBe(false);
    expect(r.competitive_basis).toContain("big_factory_reference");
    expect(r.competitive_basis).toContain("region_consumption_level");
    expect(r.region_basis).toBe("billing_country");
    expect(r.phases.map((p: any) => p.phase)).toEqual(["launch_competitive", "rooted", "raise"]);
    expect(r.auto_raise).toBe(false);
    expect(r.raise_requires_rooted).toBe(true);
  });

  it("raise eligible only when users rooted and scale reached, never auto", () => {
    expect((evaluatePriceAdjustment({ rooted: false, scale_reached: true }) as any).raise_eligible).toBe(false);
    expect((evaluatePriceAdjustment({ rooted: true, scale_reached: false }) as any).raise_eligible).toBe(false);
    const r = evaluatePriceAdjustment({ rooted: true, scale_reached: true }) as any;
    expect(r.raise_eligible).toBe(true);
    expect(r.auto_raise).toBe(false);
    expect(r.requires_approval).toBe(true);
    expect(r.price).toBeNull();
    expect(() => evaluatePriceAdjustment({ rooted: "yes" as never, scale_reached: true })).toThrow();
  });

  it("backend face whitelisted, price null", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("price_adjustment");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.price_adjustment({ session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.adjustable).toBe(true);
  });

  it("frontend validates fail-closed and renders competitive adjustable", () => {
    const r = planPriceAdjustment() as any;
    const html = client.renderPriceAdjustment(r);
    expect(html).toContain("竞争力");
    expect(html).toContain("可调");
    expect(html).toContain("价格待定");
    for (const bad of [
      { ...r, price: 25 },
      { ...r, purchasable: true },
      { ...r, adjustable: false },
      { ...r, auto_raise: true },
      { ...r, raise_requires_rooted: false },
      { ...r, phases: r.phases.slice(0, 2) },
      null,
    ]) expect(() => client.validatePriceAdjustment(bad)).toThrow("bad_price_adjustment_response");
    const page = readFileSync("public/index.html", "utf8");
    expect(page).toContain('id="cockpit-membership-price-adjustment"');
    expect(page).toContain('<script src="js/membership-price-adjustment.js" defer></script>');
  });
});
