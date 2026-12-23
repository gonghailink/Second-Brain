import { describe, expect, it } from "vitest";
import { planSurvivalCashflowAudit, evaluateSurvivalCashflowAudit } from "../../src/lib/survival-cashflow-audit-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-survival-cashflow-audit.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("survival-first cashflow audit (price=null)", () => {
  it("plan: audit checks named, survival first, price null", () => {
    const r = planSurvivalCashflowAudit() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.survival_first).toBe(true);
    expect(r.checks).toContain("deferred_fully_reserved");
    expect(r.checks).toContain("spendable_excludes_deferred");
    expect(r.checks).toContain("refund_equals_deferred");
    expect(r.checks).toContain("no_auto_renew");
  });

  it("evaluate: prepaid mix feeds survival judgement end-to-end, invariants pass", () => {
    const r = evaluateSurvivalCashflowAudit({ counts: { annual: 100 }, monthly_burn_units: 10 }) as any;
    expect(r.audit_pass).toBe(true);
    expect(r.cash_collected_units).toBe(1000);
    expect(r.deferred_liability_units).toBeCloseTo(916.6667, 3);
    expect(r.spendable_units).toBeCloseTo(83.3333, 3);
    expect(r.survival_line_met).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    for (const c of r.check_results) expect(c.pass).toBe(true);
  });

  it("evaluate: high burn fails survival line but audit invariants still pass; garbage throws", () => {
    const r = evaluateSurvivalCashflowAudit({ counts: { monthly: 10 }, monthly_burn_units: 100 }) as any;
    expect(r.audit_pass).toBe(true);
    expect(r.survival_line_met).toBe(false);
    expect(r.status).toBe("danger");
    expect(() => evaluateSurvivalCashflowAudit({ counts: {}, monthly_burn_units: 1 } as any)).toThrow();
    expect(() => evaluateSurvivalCashflowAudit({ counts: { annual: 1 }, monthly_burn_units: 0 } as any)).toThrow();
    expect(() => evaluateSurvivalCashflowAudit(null as any)).toThrow();
  });

  it("backend whitelist face + frontend bad payload fail-closed + homepage section", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("survival_cashflow_audit");
    const backends = buildCockpitBackendsBatch10(fakeEnv()) as any;
    const r = await backends["membership-switch"].survival_cashflow_audit({ session: member });
    expect(r.price).toBeNull();
    expect(r.survival_first).toBe(true);
    expect(client.validateSurvivalCashflowAudit(r)).toBe(r);
    expect(() => client.validateSurvivalCashflowAudit({ ...r, price: 20 })).toThrow();
    expect(() => client.validateSurvivalCashflowAudit({ ...r, survival_first: false })).toThrow();
    expect(client.renderSurvivalCashflowAudit(r)).toContain("生存第一");
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-survival-cashflow-audit"');
    expect(html).toContain("js/membership-survival-cashflow-audit.js");
  });
});
