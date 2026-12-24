import { describe, expect, it } from "vitest";
import { planCashflowSurvival, evaluateCashflowSurvival } from "../../src/lib/cashflow-survival-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/membership-cashflow-survival.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("cashflow survival line (price=null, relative units)", () => {
  it("plan: survival first, deferred fully reserved, never spend unearned", () => {
    const r = planCashflowSurvival() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.survival_first).toBe(true);
    expect(r.reserve_policy).toBe("deferred_liability_fully_reserved");
    expect(r.spend_unearned_as_earned).toBe(false);
    expect(r.runway_thresholds_months).toEqual({ danger_below: 3, tight_below: 6, stable_below: 12 });
    expect(r.survival_line).toEqual({ coverage_ratio_min: 1, runway_months_min: 6 });
  });

  it("evaluate: spendable = cash - deferred, runway/coverage/status", () => {
    // 100 annual subs at signup: cash 1000, deferred 916.6667,
    // recognised/mo 83.3333, burn 50/mo
    const r = evaluateCashflowSurvival({
      cash_units: 1000, deferred_liability_units: 916.6667,
      monthly_recognised_units: 83.3333, monthly_burn_units: 50,
    }) as any;
    expect(r.spendable_units).toBeCloseTo(83.3333, 3);
    expect(r.runway_months).toBeCloseTo(83.3333 / 50, 3);
    expect(r.coverage_ratio).toBeCloseTo(83.3333 / 50, 3);
    expect(r.status).toBe("danger"); // runway < 3 despite coverage > 1
    expect(r.survival_line_met).toBe(false);
    const secure = evaluateCashflowSurvival({
      cash_units: 2000, deferred_liability_units: 500,
      monthly_recognised_units: 120, monthly_burn_units: 100,
    }) as any;
    expect(secure.runway_months).toBe(15);
    expect(secure.status).toBe("secure");
    expect(secure.survival_line_met).toBe(true);
    const tight = evaluateCashflowSurvival({
      cash_units: 900, deferred_liability_units: 500,
      monthly_recognised_units: 90, monthly_burn_units: 100,
    }) as any;
    expect(tight.status).toBe("tight");
    expect(tight.survival_line_met).toBe(false); // coverage < 1
    expect(tight.monthly_shortfall_units).toBe(10);
  });

  it("garbage throws fail-closed", () => {
    expect(() => evaluateCashflowSurvival(null as any)).toThrow();
    expect(() => evaluateCashflowSurvival({ cash_units: 10, deferred_liability_units: 11, monthly_recognised_units: 1, monthly_burn_units: 1 })).toThrow();
    expect(() => evaluateCashflowSurvival({ cash_units: 10, deferred_liability_units: 1, monthly_recognised_units: 1, monthly_burn_units: 0 })).toThrow();
    expect(() => evaluateCashflowSurvival({ cash_units: -1, deferred_liability_units: 0, monthly_recognised_units: 1, monthly_burn_units: 1 })).toThrow();
    expect(() => evaluateCashflowSurvival({ cash_units: 10, deferred_liability_units: 1, monthly_recognised_units: Number.NaN, monthly_burn_units: 1 })).toThrow();
  });

  it("backend whitelist + frontend bad payload fail-closed + homepage section", async () => {
    expect((UI_WHITELIST as any)["membership-switch"]).toContain("cashflow_survival");
    const backends = buildCockpitBackendsBatch10(fakeEnv()) as any;
    const r = await backends["membership-switch"].cashflow_survival({ session: member });
    expect(r.price).toBeNull();
    expect(client.validateCashflowSurvival(r)).toBe(r);
    expect(client.renderCashflowSurvival(r)).toContain("现金流生存线");
    expect(() => client.validateCashflowSurvival({ ...r, price: 20 })).toThrow();
    expect(() => client.validateCashflowSurvival({ ...r, spend_unearned_as_earned: true })).toThrow();
    expect(() => client.validateCashflowSurvival({ ...r, purchasable: true })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-cashflow-survival"');
    expect(html).toContain("js/membership-cashflow-survival.js");
  });

  it("strict shape: extra/missing/symbol keys, arrays, instances, getters fail closed", () => {
    const good = { cash_units: 100, deferred_liability_units: 10, monthly_recognised_units: 5, monthly_burn_units: 5 };
    expect((evaluateCashflowSurvival(good) as any).ok).toBe(true);
    for (const extra of [{ price: 20 }, { accepted: true }, { purchasable: true }, { note: "x" }]) {
      expect(() => evaluateCashflowSurvival({ ...good, ...extra } as any)).toThrow();
    }
    expect(() => evaluateCashflowSurvival(JSON.parse(
      '{"cash_units":100,"deferred_liability_units":10,"monthly_recognised_units":5,"monthly_burn_units":5,"__proto__":{"x":1}}'))).toThrow();
    expect(() => evaluateCashflowSurvival({ ...good, [Symbol("s")]: 1 } as any)).toThrow();
    const { cash_units: _drop, ...missing } = good;
    expect(() => evaluateCashflowSurvival(missing as any)).toThrow();
    expect(() => evaluateCashflowSurvival([100, 10, 5, 5] as any)).toThrow();
    expect(() => evaluateCashflowSurvival(new (class { cash_units = 100; deferred_liability_units = 10; monthly_recognised_units = 5; monthly_burn_units = 5; })() as any)).toThrow();
    const getter = { ...good };
    Object.defineProperty(getter, "cash_units", { enumerable: true, get: () => 100 });
    expect(() => evaluateCashflowSurvival(getter as any)).toThrow();
    const hidden = { ...good };
    Object.defineProperty(hidden, "cash_units", { enumerable: false, value: 100 });
    expect(() => evaluateCashflowSurvival(hidden as any)).toThrow();
    const nullProto = Object.assign(Object.create(null), good);
    expect((evaluateCashflowSurvival(nullProto) as any).ok).toBe(true);
    expect(() => (evaluateCashflowSurvival as any)(good, {})).toThrow();
    expect(() => (planCashflowSurvival as any)({})).toThrow();
  });

  it("strict numbers: -0, infinities, unsafe magnitude, overflow runway fail closed", () => {
    const good = { cash_units: 100, deferred_liability_units: 10, monthly_recognised_units: 5, monthly_burn_units: 5 };
    for (const field of Object.keys(good)) {
      for (const v of [-0, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, "5", true, null, Number.MAX_SAFE_INTEGER + 1]) {
        expect(() => evaluateCashflowSurvival({ ...good, [field]: v } as any)).toThrow();
      }
    }
    // Tiny burn would overflow runway/coverage to Infinity and
    // fake survival_line_met; must throw instead.
    expect(() => evaluateCashflowSurvival({ cash_units: 1e15, deferred_liability_units: 0, monthly_recognised_units: 1, monthly_burn_units: 1e-300 })).toThrow();
    expect(() => evaluateCashflowSurvival({ cash_units: 100, deferred_liability_units: 0, monthly_recognised_units: 1e15, monthly_burn_units: 1e-300 })).toThrow();
  });

  it("boundaries: status thresholds and survival line exact", () => {
    const at = (spendable: number, recognised: number) => evaluateCashflowSurvival({
      cash_units: spendable, deferred_liability_units: 0,
      monthly_recognised_units: recognised, monthly_burn_units: 10,
    }) as any;
    expect(at(29, 10).status).toBe("danger");
    expect(at(30, 10).status).toBe("tight");
    expect(at(60, 10).status).toBe("stable");
    expect(at(60, 10).survival_line_met).toBe(true); // coverage 1, runway 6 exact
    expect(at(60, 9).survival_line_met).toBe(false);
    expect(at(120, 10).status).toBe("secure");
    expect(at(0, 0).runway_months).toBe(0);
    expect(at(0, 0).survival_line_met).toBe(false);
  });
});
