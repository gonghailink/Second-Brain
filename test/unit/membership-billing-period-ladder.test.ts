import { describe, expect, it } from "vitest";
import { planBillingPeriodLadder, validateBillingPeriodLadder, BILLING_PERIODS } from "../../src/lib/billing-period-ladder-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/membership-billing-period-ladder.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("billing period ladder: 月/季/半年/年 discount steps (price=null)", () => {
  it("four periods 1/3/6/12, longer cheaper per month, annual pay10use12 anchor", () => {
    const r = planBillingPeriodLadder() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.periods.map((p: any) => p.period)).toEqual(["monthly", "quarterly", "semiannual", "annual"]);
    expect(r.periods.map((p: any) => p.months_granted)).toEqual([1, 3, 6, 12]);
    const eff = r.periods.map((p: any) => p.effective_monthly_factor);
    for (let i = 1; i < eff.length; i++) expect(eff[i]).toBeLessThan(eff[i - 1]);
    const annual = r.periods[3];
    expect(annual.months_paid).toBe(10);
    expect(annual.saving_months).toBe(2);
    expect(annual.recommended).toBe(true);
    expect(r.periods[0].discount_rate).toBe(0);
    expect(r.discount_rates_final).toBe(false);
    expect(r.prepaid_future_money).toBe(true);
    expect(r.auto_renew).toBe(false);
    for (const p of r.periods) { expect(p.price).toBeNull(); expect(p.purchasable).toBe(false); }
    expect(BILLING_PERIODS.length).toBe(4);
  });

  it("backend whitelist face returns ladder; client rejects drifted payloads", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("billing_period_ladder");
    const backends = buildCockpitBackendsBatch10(fakeEnv()) as any;
    const r = await backends["membership-switch"].billing_period_ladder({ session: member });
    expect(r.periods.length).toBe(4);
    expect(client.validateBillingPeriodLadder(r)).toBe(r);
    expect(client.renderBillingPeriodLadder(r)).toContain("年付");
    expect(() => client.validateBillingPeriodLadder({ ...r, price: 20 })).toThrow();
    const drift = JSON.parse(JSON.stringify(r)); drift.periods[3].months_paid = 12;
    expect(() => client.validateBillingPeriodLadder(drift)).toThrow();
    const flat = JSON.parse(JSON.stringify(r)); flat.periods[1].effective_monthly_factor = 1;
    expect(() => client.validateBillingPeriodLadder(flat)).toThrow();
  });

  it("strict validator: canonical plan passes, any drift throws (price恒null)", () => {
    const r = planBillingPeriodLadder();
    expect(validateBillingPeriodLadder(r)).toBe(r);
    expect(validateBillingPeriodLadder(JSON.parse(JSON.stringify(r)))).toEqual(r);
    const clone = () => JSON.parse(JSON.stringify(r));
    // price must stay null: number/0/false/string/undefined all rejected, top and per-period
    for (const v of [20, 0, false, "null", undefined]) {
      const a = clone(); a.price = v;
      expect(() => validateBillingPeriodLadder(a)).toThrow();
      const b = clone(); b.periods[3].price = v;
      expect(() => validateBillingPeriodLadder(b)).toThrow();
    }
    // purchasable / flags strict, no coercion
    for (const [k, v] of [["purchasable", true], ["purchasable", 0], ["auto_renew", true],
      ["discount_rates_final", true], ["prepaid_future_money", 1], ["ok", 1],
      ["state", "live"], ["cash_collected_upfront", false]] as const) {
      const a = clone(); a[k] = v;
      expect(() => validateBillingPeriodLadder(a)).toThrow();
    }
    // extra / missing keys, top and period
    const extra = clone(); extra.discount = 0.5;
    expect(() => validateBillingPeriodLadder(extra)).toThrow();
    const missing = clone(); delete missing.price;
    expect(() => validateBillingPeriodLadder(missing)).toThrow();
    const pExtra = clone(); pExtra.periods[0].amount = 9;
    expect(() => validateBillingPeriodLadder(pExtra)).toThrow();
    const pMissing = clone(); delete pMissing.periods[0].price;
    expect(() => validateBillingPeriodLadder(pMissing)).toThrow();
    // period order / count / derived fields recomputed, annual anchor pinned
    const swapped = clone(); [swapped.periods[0], swapped.periods[1]] = [swapped.periods[1], swapped.periods[0]];
    expect(() => validateBillingPeriodLadder(swapped)).toThrow();
    const short = clone(); short.periods.pop();
    expect(() => validateBillingPeriodLadder(short)).toThrow();
    for (const [i, k, v] of [[3, "months_paid", 12], [1, "discount_rate", 0.5],
      [2, "effective_monthly_factor", 1], [0, "saving_months", 1],
      [0, "recommended", true], [3, "recommended", false],
      [1, "months_granted", "3"], [1, "purchasable", true]] as const) {
      const a = clone(); a.periods[i][k] = v;
      expect(() => validateBillingPeriodLadder(a)).toThrow();
    }
    // non-object inputs
    for (const v of [null, undefined, [], "ladder", 42, true]) {
      expect(() => validateBillingPeriodLadder(v)).toThrow();
    }
  });

  it("homepage wires section, nav anchor and defer script", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-billing-period-ladder-head"');
    expect(html).toContain('href="#cockpit-membership-billing-period-ladder-head"');
    expect(html).toContain("js/membership-billing-period-ladder.js");
  });
});
