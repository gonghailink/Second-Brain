import { describe, expect, it } from "vitest";
import { planPriceFeel } from "../../src/lib/price-feel-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/membership-price-feel.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("price-feel scheme (annual discount + anchor, price=null)", () => {
  it("annual pays 10 months for 12, anchor is 12 monthly units, cheapest per capacity", () => {
    const r = planPriceFeel() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.state).toBe("price_pending");
    expect(r.annual).toEqual({ months_paid: 10, months_granted: 12, anchor_months: 12, saving_months: 2 });
    expect(r.anchor_first).toBe(true);
    const basic = r.plans.find((p: any) => p.plan === "basic");
    expect(basic.capacity_bytes).toBe(1024 * 1024 * 1024);
    expect(basic.best_value).toBe(true);
    expect(basic.monthly_relative_units).toBe(1);
    expect(basic.annual_relative_units).toBe(10);
    expect(basic.anchor_annual_relative_units).toBe(12);
    for (const p of r.plans) { expect(p.price).toBeNull(); expect(p.purchasable).toBe(false); }
  });

  it("free 4MiB hook, data-plus raises capacity, per-GB relative cost steps down", () => {
    const r = planPriceFeel() as any;
    expect(r.plans.map((p: any) => p.plan)).toEqual(["free", "basic", "data_plus"]);
    expect(r.plans[0].capacity_bytes).toBe(4 * 1024 * 1024);
    expect(r.plans[2].capacity_bytes).toBeGreaterThan(r.plans[1].capacity_bytes);
    // capacity-equal feeling: bigger plan cheaper per GB than basic monthly
    expect(r.plans[2].annual_units_per_gb).toBeLessThan(r.plans[1].monthly_units_per_gb);
    expect(r.plans[1].annual_units_per_gb).toBeLessThan(r.plans[1].monthly_units_per_gb);
    expect(r.feel).toContain("cheapest_same_capacity");
  });

  it("backend face whitelisted, price null", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("price_feel");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.price_feel({ session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
  });

  it("frontend validates fail-closed and renders 年付 anchor", () => {
    const r = planPriceFeel() as any;
    const html = client.renderPriceFeel(r);
    expect(html).toContain("年付");
    expect(html).toContain("价格待定");
    expect(html).toContain("1 GB");
    for (const bad of [
      { ...r, price: 9 },
      { ...r, purchasable: true },
      { ...r, annual: { ...r.annual, months_paid: 12 } },
      { ...r, plans: r.plans.slice(0, 2) },
      null,
    ]) expect(() => client.validatePriceFeel(bad)).toThrow("bad_price_feel_response");
    const page = readFileSync("public/index.html", "utf8");
    expect(page).toContain('id="cockpit-membership-price-feel"');
    expect(page).toContain('<script src="js/membership-price-feel.js" defer></script>');
  });
});

describe("price-feel capacity label exact (storage rule, no rounding)", () => {
  it("capZh never rounds admin-set capacity away; malformed rejected", () => {
    const MB = 1024 * 1024, GB = 1024 * MB;
    expect((client as any).capZh(1025 * MB)).toBe("1025 MB"); // not "1G"
    expect((client as any).capZh(300 * MB + 12345)).toBe(`${300 * MB + 12345} 字节`);
    expect((client as any).capZh(1.5 * GB)).toBe("1.5 GB"); // not "2G"
    expect((client as any).capZh(4 * MB)).toBe("4 MB");
    expect((client as any).capZh(1536 * 1024)).toBe("1536 KB");
    const r = planPriceFeel() as any;
    const html = client.renderPriceFeel(r);
    expect(html).toContain("4 MB");
    expect(html).toContain("1 GB");
    expect(html).toContain("10 GB");
    for (const badCap of [1.5, -1, 0, "1073741824", Number.MAX_SAFE_INTEGER + 1]) {
      const bad = { ...r, plans: r.plans.map((p: any, i: number) => i === 1 ? { ...p, capacity_bytes: badCap } : p) };
      expect(() => client.validatePriceFeel(bad)).toThrow("bad_price_feel_response");
    }
  });
});
