import { describe, expect, it } from "vitest";
import { planAnnualTerm, evaluateAnnualTerm, renewalEndIso } from "../../src/lib/annual-term-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/membership-annual-term.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("annual term: pay a year upfront, collect future money (price=null)", () => {
  it("plan: pay 10 use 12, prepaid upfront, deferred monthly, price locked in term", () => {
    const r = planAnnualTerm() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.months_paid).toBe(10);
    expect(r.months_granted).toBe(12);
    expect(r.prepaid_future_money).toBe(true);
    expect(r.cash_collected_upfront).toBe(true);
    expect(r.revenue_recognition).toBe("deferred_monthly");
    expect(r.price_locked_during_term).toBe(true);
    expect(r.raise_only_at_renewal).toBe(true);
    expect(r.auto_renew).toBe(false);
    expect(r.renewal_stacks_from_current_end).toBe(true);
    expect(r.expiry_action).toBe("downgrade_readonly_export");
    expect(r.data_deleted_on_expiry).toBe(false);
  });

  it("evaluate: term end +12mo, remaining, grace then expired; garbage throws", () => {
    const a = evaluateAnnualTerm({ start_iso: "2026-01-15T00:00:00Z", now_iso: "2026-07-15T00:00:00Z" }) as any;
    expect(a.end_iso).toBe("2027-01-15T00:00:00.000Z");
    expect(a.state).toBe("active");
    expect(a.months_elapsed).toBe(6);
    expect(a.months_remaining).toBe(6);
    expect(a.deferred_fraction_remaining).toBe(0.5);
    const g = evaluateAnnualTerm({ start_iso: "2026-01-15T00:00:00Z", now_iso: "2027-01-20T00:00:00Z" }) as any;
    expect(g.state).toBe("grace");
    const e = evaluateAnnualTerm({ start_iso: "2026-01-15T00:00:00Z", now_iso: "2027-03-01T00:00:00Z" }) as any;
    expect(e.state).toBe("expired");
    expect(e.months_remaining).toBe(0);
    // month-end clamp: Jan 31 + 12mo = Jan 31 next year; Aug 31 start fine
    expect((evaluateAnnualTerm({ start_iso: "2026-08-31T00:00:00Z", now_iso: "2026-09-01T00:00:00Z" }) as any).end_iso)
      .toBe("2027-08-31T00:00:00.000Z");
    expect(() => evaluateAnnualTerm({ start_iso: "junk", now_iso: "2026-01-01T00:00:00Z" } as any)).toThrow();
    expect(() => evaluateAnnualTerm({ start_iso: "2026-02-01T00:00:00Z", now_iso: "2026-01-01T00:00:00Z" })).toThrow();
  });

  it("renewal stacks: renew before expiry extends from old end, after from pay date", () => {
    expect(renewalEndIso("2027-01-15T00:00:00Z", "2026-12-01T00:00:00Z")).toBe("2028-01-15T00:00:00.000Z");
    expect(renewalEndIso("2027-01-15T00:00:00Z", "2027-02-01T00:00:00Z")).toBe("2028-02-01T00:00:00.000Z");
    expect(() => renewalEndIso("junk", "2027-02-01T00:00:00Z")).toThrow();
  });

  it("backend whitelist face + frontend bad payload fail-closed + homepage section", async () => {
    expect((UI_WHITELIST as any)["membership-switch"]).toContain("annual_term");
    const backends = buildCockpitBackendsBatch10(fakeEnv()) as any;
    const r = await backends["membership-switch"].annual_term({ session: member });
    expect(r.months_paid).toBe(10);
    expect(r.price).toBeNull();
    expect(client.renderAnnualTerm(r)).toContain("年付");
    expect(() => client.validateAnnualTerm({ ...r, price: 200 })).toThrow();
    expect(() => client.validateAnnualTerm({ ...r, months_paid: 12 })).toThrow();
    expect(() => client.validateAnnualTerm({ ...r, auto_renew: true })).toThrow();
    expect(() => client.validateAnnualTerm({ ...r, price_locked_during_term: false })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-annual-term-head"');
    expect(html).toContain("js/membership-annual-term.js");
  });
});

import { TERM_CYCLES, planTermCycles, validateTermCycle, termEndIso } from "../../src/lib/annual-term-core";

describe("term cycles: monthly/quarterly/semiannual/annual strict, price=null", () => {
  it("four cycles exact months, price null, not purchasable", () => {
    expect(Object.keys(TERM_CYCLES)).toEqual(["monthly", "quarterly", "semiannual", "annual"]);
    for (const [cycle, months] of [["monthly", 1], ["quarterly", 3], ["semiannual", 6], ["annual", 12]] as const) {
      const r = validateTermCycle({ cycle }) as any;
      expect(r.months_granted).toBe(months);
      expect(r.price).toBeNull();
      expect(r.purchasable).toBe(false);
      expect((validateTermCycle({ cycle, months_granted: months, price: null }) as any).cycle).toBe(cycle);
    }
    const plan = planTermCycles() as any;
    expect(plan.cycles.map((c: any) => c.months_granted)).toEqual([1, 3, 6, 12]);
    expect(plan.price).toBeNull();
  });

  it("hardcoded price rejected in every shape", () => {
    for (const price of [0, 1, 9.9, false, true, "null", "0", undefined, NaN]) {
      expect(() => validateTermCycle({ cycle: "monthly", price })).toThrow();
    }
  });

  it("aliases, case, mismatch, extra keys, non-objects rejected", () => {
    for (const cycle of ["month", "1m", "quarter", "half", "year", "Monthly", " monthly", "monthly ", "", 1, 12, null]) {
      expect(() => validateTermCycle({ cycle })).toThrow();
    }
    expect(() => validateTermCycle({ cycle: "quarterly", months_granted: 1 })).toThrow();
    expect(() => validateTermCycle({ cycle: "annual", months_granted: "12" })).toThrow();
    expect(() => validateTermCycle({ cycle: "annual", months_granted: 12.0, discount: 2 })).toThrow();
    expect(() => validateTermCycle(null)).toThrow();
    expect(() => validateTermCycle(["monthly"])).toThrow();
    expect(() => validateTermCycle({})).toThrow();
  });

  it("termEndIso per cycle with month-end clamp; bad cycle throws", () => {
    expect(termEndIso("2026-01-15T00:00:00Z", "monthly")).toBe("2026-02-15T00:00:00.000Z");
    expect(termEndIso("2026-01-15T00:00:00Z", "quarterly")).toBe("2026-04-15T00:00:00.000Z");
    expect(termEndIso("2026-01-31T00:00:00Z", "semiannual")).toBe("2026-07-31T00:00:00.000Z");
    expect(termEndIso("2026-08-31T00:00:00Z", "annual")).toBe("2027-08-31T00:00:00.000Z");
    expect(() => termEndIso("2026-01-15T00:00:00Z", "year" as any)).toThrow();
    expect(() => termEndIso("junk", "monthly")).toThrow();
  });
});
