import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { exactNames, UPSTREAM_ORDERS_ALL_DEV_REVENUE } from "../../src/lib/upstream-check-order-core";
import { evaluateAllDevelopmentAcceptance } from "../../src/lib/all-development-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("all-development direct-only revenue books exact check names (price=null)", () => {
  it("direct-only gate pins truth/same/renewal check names exact, not accepted only", () => {
    const src = readFileSync(new URL("../../src/lib/all-development-acceptance-core.ts", import.meta.url), "utf8");
    const gate = src.slice(src.indexOf("function allocationBucketsDirectOnly"), src.indexOf("export function evaluateAllDevelopmentAcceptance"));
    expect(gate).toContain("exactChecks(truth.check_results, \"name\", UPSTREAM_ORDERS_ALL_DEV_REVENUE.revenue_true_close)");
    expect(gate).toContain("exactChecks(same.check_results, \"name\", UPSTREAM_ORDERS_ALL_DEV_REVENUE.revenue_same_ledger)");
    expect(gate).toContain("exactChecks(renewal.check_results, \"name\", UPSTREAM_ORDERS_ALL_DEV_REVENUE.revenue_renewal_ledger)");
    for (const order of [UPSTREAM_ORDERS_ALL_DEV_REVENUE.revenue_true_close, UPSTREAM_ORDERS_ALL_DEV_REVENUE.revenue_same_ledger, UPSTREAM_ORDERS_ALL_DEV_REVENUE.revenue_renewal_ledger]) {
      const filler = [...order]; filler[0] = "filler_check";
      expect(exactNames(filler, order)).toBe(false);
    }
  });
  it("integration all-development passes honest faces, price null undeployed", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateAllDevelopmentAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.acceptance_pass).toBe(true);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
  });
});
