import { describe, expect, it } from "vitest";
import { planPrepaidCashflow, evaluatePrepaidCashflow, aggregatePrepaidCashflow } from "../../src/lib/prepaid-cashflow-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-prepaid-cashflow.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("prepaid future-money cashflow (price=null, relative units)", () => {
  it("plan: four periods, cash upfront, deferred monthly, refund liability = deferred", () => {
    const r = planPrepaidCashflow() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.unit).toBe("monthly_price_units");
    expect(r.cash_collected_upfront).toBe(true);
    expect(r.revenue_recognition).toBe("deferred_monthly");
    expect(r.refund_liability_basis).toBe("deferred_unearned_human_approved");
    expect(r.auto_renew).toBe(false);
    expect(r.periods.map((p: any) => p.period)).toEqual(["monthly", "quarterly", "semiannual", "annual"]);
    const annual = r.periods[3];
    expect(annual.cash_collected_units).toBe(10);
    expect(annual.months_granted).toBe(12);
    expect(annual.recognised_per_month_units).toBeCloseTo(10 / 12, 4);
    expect(annual.future_money_units).toBeCloseTo(10 - 10 / 12, 4);
    expect(r.periods[0].future_money_units).toBe(0);
  });

  it("evaluate: annual at month 6 half recognised half deferred; garbage throws", () => {
    const a = evaluatePrepaidCashflow({ period: "annual", months_elapsed: 6 }) as any;
    expect(a.cash_collected_units).toBe(10);
    expect(a.recognised_units).toBe(5);
    expect(a.deferred_liability_units).toBe(5);
    expect(a.refund_liability_units).toBe(5);
    const done = evaluatePrepaidCashflow({ period: "annual", months_elapsed: 12 }) as any;
    expect(done.deferred_liability_units).toBe(0);
    const m = evaluatePrepaidCashflow({ period: "monthly", months_elapsed: 0 }) as any;
    expect(m.deferred_liability_units).toBe(1);
    expect(() => evaluatePrepaidCashflow({ period: "annual", months_elapsed: 13 } as any)).toThrow();
    expect(() => evaluatePrepaidCashflow({ period: "bogus", months_elapsed: 1 } as any)).toThrow();
    expect(() => evaluatePrepaidCashflow({ period: "annual", months_elapsed: -1 } as any)).toThrow();
    expect(() => evaluatePrepaidCashflow(null as any)).toThrow();
  });

  it("aggregate mix: cash now vs monthly recognition, future-money share", () => {
    const r = aggregatePrepaidCashflow({ monthly: 10, quarterly: 0, semiannual: 0, annual: 10 }) as any;
    expect(r.subscribers).toBe(20);
    expect(r.cash_collected_units).toBe(110);
    expect(r.recognised_per_month_units).toBeCloseTo(10 + 100 / 12, 4);
    expect(r.deferred_liability_units).toBeCloseTo(110 - (10 + 100 / 12), 4);
    expect(r.future_money_share).toBeGreaterThan(0.8);
    expect(r.price).toBeNull();
    expect(() => aggregatePrepaidCashflow({ monthly: -1 } as any)).toThrow();
    expect(() => aggregatePrepaidCashflow({ annual: 1.5 } as any)).toThrow();
    expect(() => aggregatePrepaidCashflow({} as any)).toThrow();
  });

  it("backend whitelist face + frontend bad payload fail-closed + homepage section", async () => {
    expect((UI_WHITELIST as any)["membership-switch"]).toContain("prepaid_cashflow");
    const backends = buildCockpitBackendsBatch10(fakeEnv()) as any;
    const r = await backends["membership-switch"].prepaid_cashflow({ session: member });
    expect(r.price).toBeNull();
    expect(client.renderPrepaidCashflow(r)).toContain("先收未来钱");
    expect(() => client.validatePrepaidCashflow({ ...r, price: 200 })).toThrow();
    expect(() => client.validatePrepaidCashflow({ ...r, purchasable: true })).toThrow();
    expect(() => client.validatePrepaidCashflow({ ...r, cash_collected_upfront: false })).toThrow();
    const bad = JSON.parse(JSON.stringify(r));
    bad.periods[3].cash_collected_units = 12;
    expect(() => client.validatePrepaidCashflow(bad)).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-prepaid-cashflow-head"');
    expect(html).toContain("js/membership-prepaid-cashflow.js");
  });
});
