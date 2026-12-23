import { describe, expect, it } from "vitest";
import { planAnnualTerm, evaluateAnnualTerm, renewalEndIso } from "../../src/lib/annual-term-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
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
