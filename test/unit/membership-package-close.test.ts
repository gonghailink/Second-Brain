import { describe, expect, it } from "vitest";
import { planPackageClose, evaluatePackageClose } from "../../src/lib/package-close-core";
import { planPackageTotalAcceptance } from "../../src/lib/package-total-acceptance-core";
import { planTermAcceptance } from "../../src/lib/term-acceptance-core";
import { planRevenueFinalAcceptance } from "../../src/lib/revenue-final-acceptance-core";
import { planIncomeAllocationAcceptance } from "../../src/lib/income-allocation-acceptance-core";
import { planGenerousDecentCopyAudit } from "../../src/lib/generous-decent-copy-audit-core";
import { planFirstComeCareCopyAudit } from "../../src/lib/first-come-care-copy-audit-core";
import { planRevenueRenewalLedger } from "../../src/lib/revenue-renewal-ledger-core";

const faces = () => [planPackageTotalAcceptance(), planTermAcceptance(), planRevenueFinalAcceptance(), planIncomeAllocationAcceptance(), planGenerousDecentCopyAudit(), planFirstComeCareCopyAudit(), planRevenueRenewalLedger()] as any[];

describe("membership package close 套餐收尾总核", () => {
  it("total+term+revenue-close+allocation+copy faces one verdict, price=null", () => {
    const r = planPackageClose();
    expect(r.ok).toBe(true);
    expect(r.aligned).toBe(true);
    expect(r.checks).toHaveLength(9);
    expect(r.checks.map((c) => c.key)).toContain("revenue_renewal_ledger_monthly");
    expect(r.checks.every((c) => c.pass)).toBe(true);
    expect(r.pending).toEqual(["final_price", "payment_opening", "deployment"]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.cost_exposed).toBe(false);
  });
  it("term drift fails close", () => {
    const f = faces(); f[1].aligned = false;
    const r = evaluatePackageClose(...(f as any));
    expect(r.aligned).toBe(false);
    expect(r.checks.find((c) => c.key === "term_acceptance_aligned")?.pass).toBe(false);
  });
  it("pending drift fails close", () => {
    const f = faces(); f[2].pending = ["final_price"];
    expect(evaluatePackageClose(...(f as any)).aligned).toBe(false);
  });
  it("renewal ledger drift fails close", () => {
    const f = faces(); f[6].accepted = false;
    const r = evaluatePackageClose(...(f as any));
    expect(r.aligned).toBe(false);
    expect(r.checks.find((c) => c.key === "revenue_renewal_ledger_monthly")?.pass).toBe(false);
    const g = faces(); g[6].months = g[6].months.slice(0, 12);
    expect(evaluatePackageClose(...(g as any)).aligned).toBe(false);
  });
  it("renewal per-row identity drift fails close even if accepted claims true", () => {
    const f = faces();
    f[6].months = f[6].months.map((m: any) => ({ ...m }));
    f[6].months[17].cum_recognized_units += 5; // month 18 identity breaks, ends/length untouched
    const r = evaluatePackageClose(...(f as any));
    expect(r.aligned).toBe(false);
    expect(r.checks.find((c) => c.key === "revenue_renewal_ledger_monthly")?.pass).toBe(false);
  });
  it("renewal totals / renewal-cash drift fails close", () => {
    const f = faces();
    f[6].totals = { ...f[6].totals, cash_units: f[6].totals.cash_units + 10 };
    expect(evaluatePackageClose(...(f as any)).aligned).toBe(false);
    const g = faces();
    g[6].months = g[6].months.map((m: any) => ({ ...m }));
    // erase the month-13 renewal cash jump but keep identity by inflating deferred
    for (let i = 12; i < 24; i++) { g[6].months[i].cum_cash_units = g[6].months[11].cum_cash_units; g[6].months[i].deferred_end_units += 70; }
    g[6].months[23].deferred_end_units = 0;
    expect(evaluatePackageClose(...(g as any)).aligned).toBe(false);
  });
  it("renewal month-recognized / refund-step / churn drift fails close", () => {
    const f = faces();
    f[6].months = f[6].months.map((m: any) => ({ ...m }));
    f[6].months[4].recognized_month_units += 3; // cum untouched, identity intact
    expect(evaluatePackageClose(...(f as any)).aligned).toBe(false);
    const g = faces();
    g[6].months = g[6].months.map((m: any) => ({ ...m }));
    // refund arrives early in two steps, identity kept via deferred
    g[6].months[16].cum_refunded_units += 2.5; g[6].months[16].deferred_end_units -= 2.5;
    expect(evaluatePackageClose(...(g as any)).aligned).toBe(false);
    const k = faces();
    k[6].totals = { ...k[6].totals, churned_subscribers: 0 };
    expect(evaluatePackageClose(...(k as any)).aligned).toBe(false);
  });
  it("renewal exact phase recognized/deferred drift fails close", () => {
    // shift 1 unit of recognition month20 -> month21: identity,
    // month-delta, totals, ends all still hold, only the exact
    // per-phase recognised amount (active x pay10/12) breaks
    const f = faces();
    f[6].months = f[6].months.map((m: any) => ({ ...m }));
    f[6].months[19].recognized_month_units += 1;
    f[6].months[19].cum_recognized_units += 1;
    f[6].months[19].deferred_end_units -= 1;
    f[6].months[20].recognized_month_units -= 1;
    const r = evaluatePackageClose(...(f as any));
    expect(r.aligned).toBe(false);
    expect(r.checks.find((c) => c.key === "revenue_renewal_ledger_monthly")?.pass).toBe(false);
    // inflate deferred at month15, recognition dip then catch-up:
    // identity holds, exact unearned-deferred formula breaks
    const g = faces();
    g[6].months = g[6].months.map((m: any) => ({ ...m }));
    g[6].months[14].recognized_month_units -= 2;
    g[6].months[14].cum_recognized_units -= 2;
    g[6].months[14].deferred_end_units += 2;
    g[6].months[15].recognized_month_units += 2;
    expect(evaluatePackageClose(...(g as any)).aligned).toBe(false);
    // refund amount inflated by 1, final recognition cut by 1:
    // identity/totals can be rebalanced, refund must equal the
    // refunders' unearned deferred exactly
    const k = faces();
    k[6].months = k[6].months.map((m: any) => ({ ...m }));
    for (let i = 17; i < 24; i++) k[6].months[i].cum_refunded_units += 1;
    for (let i = 17; i < 23; i++) k[6].months[i].deferred_end_units -= 1;
    k[6].months[23].recognized_month_units -= 1;
    k[6].months[23].cum_recognized_units -= 1;
    k[6].totals = { ...k[6].totals, recognized_units: k[6].totals.recognized_units - 1, refunded_units: k[6].totals.refunded_units + 1 };
    k[6].derived_allocation = { ...k[6].derived_allocation, recognized_units: k[6].derived_allocation.recognized_units - 1, refunded_units: k[6].derived_allocation.refunded_units + 1 };
    expect(evaluatePackageClose(...(k as any)).aligned).toBe(false);
  });
  it("renewal derived allocation buckets exact-pin drift fails close", () => {
    // bucket sum inflated past platform_net: recognised/refunded/
    // cashout untouched, only the bucket detail lies
    const f = faces();
    f[6].derived_allocation = { ...f[6].derived_allocation, owner_living_units: f[6].derived_allocation.owner_living_units + 20 };
    const r = evaluatePackageClose(...(f as any));
    expect(r.aligned).toBe(false);
    expect(r.checks.find((c) => c.key === "revenue_renewal_ledger_monthly")?.pass).toBe(false);
    // agent split pushed outside platform 60-70, sums rebalanced
    const g = faces();
    const da = { ...g[6].derived_allocation };
    const shift = da.platform_from_agent_units * 0.5;
    da.platform_from_agent_units -= shift; da.agent_share_units += shift;
    da.platform_net_units -= shift;
    da.running_cost_units -= shift; // bucket sum still = platform_net
    g[6].derived_allocation = da;
    expect(evaluatePackageClose(...(g as any)).aligned).toBe(false);
    // deferred reserved allocated (future money spent) fails
    const k = faces();
    k[6].derived_allocation = { ...k[6].derived_allocation, deferred_reserved_units: 5 };
    expect(evaluatePackageClose(...(k as any)).aligned).toBe(false);
  });
  it("garbage throws", () => {
    expect(() => evaluatePackageClose(null, null, null, null, null, null, null)).toThrow();
  });
});
