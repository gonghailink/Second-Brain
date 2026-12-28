import { describe, expect, it } from "vitest";
import { evaluatePackageClose } from "../../src/lib/package-close-core";
import { planPackageTotalAcceptance } from "../../src/lib/package-total-acceptance-core";
import { planTermAcceptance } from "../../src/lib/term-acceptance-core";
import { planRevenueFinalAcceptance } from "../../src/lib/revenue-final-acceptance-core";
import { planIncomeAllocationAcceptance } from "../../src/lib/income-allocation-acceptance-core";
import { planGenerousDecentCopyAudit } from "../../src/lib/generous-decent-copy-audit-core";
import { planFirstComeCareCopyAudit } from "../../src/lib/first-come-care-copy-audit-core";
import { planRevenueRenewalLedger } from "../../src/lib/revenue-renewal-ledger-core";

const faces = () => [planPackageTotalAcceptance(), planTermAcceptance(), planRevenueFinalAcceptance(), planIncomeAllocationAcceptance(), planGenerousDecentCopyAudit(), planFirstComeCareCopyAudit(), planRevenueRenewalLedger()] as [any, any, any, any, any, any, any];
const check = (r: any, key: string) => r.checks.find((c: any) => c.key === key)?.pass;

describe("membership package close own face", () => {
  it("inherited aligned/price/pass/sellable do not impersonate; inherited stray sellable ignored", () => {
    const f = faces();
    const total = { ...f[0] };
    delete total.aligned;
    f[0] = Object.assign(Object.create({ aligned: true }), total);
    let r = evaluatePackageClose(...f);
    expect(check(r, "package_total_aligned")).toBe(false);
    expect(r.aligned).toBe(false);

    const g = faces();
    const term = { ...g[1] };
    delete term.price;
    g[1] = Object.assign(Object.create({ price: null }), term);
    r = evaluatePackageClose(...g);
    expect(check(r, "price_null_cost_hidden")).toBe(false);

    const k = faces();
    k[1] = { ...k[1], checks: k[1].checks.map((c: any) => Object.assign(Object.create({ pass: true }), { key: c.key })) };
    r = evaluatePackageClose(...k);
    expect(check(r, "term_acceptance_aligned")).toBe(false);

    const m = faces();
    const renewal = { ...m[6] };
    delete renewal.sellable;
    m[6] = Object.assign(Object.create({ sellable: 0 }), renewal);
    r = evaluatePackageClose(...m);
    expect(check(r, "revenue_renewal_ledger_monthly")).toBe(false);

    const n = faces();
    n[0] = Object.assign(Object.create({ sellable: 0 }), { ...n[0] });
    r = evaluatePackageClose(...n);
    expect(r.aligned).toBe(true);
    expect(r.sellable).toBe(0);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });

  it("ghost sellable, holey/symbol arrays, null/array faces, throwing getter and over-cap checks throw by name; hidden aligned and lone-surrogate pending fail closed", () => {
    const f = faces();
    f[0] = { ...f[0], sellable: 1 };
    expect(() => evaluatePackageClose(...f)).toThrow("bad_package_close_input");
    // Undeclared face: even sellable=0 is a ghost there.
    const u = faces();
    u[4] = { ...u[4], sellable: 0 };
    expect(() => evaluatePackageClose(...u)).toThrow("bad_package_close_input");
    // Declared sellable as accessor throws unread, getter never called.
    const acc = faces();
    let sellableReads = 0;
    const termAcc = { ...acc[1] };
    Object.defineProperty(termAcc, "sellable", {
      enumerable: true, get() { sellableReads++; return 0; },
    });
    acc[1] = termAcc;
    expect(() => evaluatePackageClose(...acc)).toThrow("bad_package_close_input");
    expect(sellableReads).toBe(0);

    const g = faces();
    const holey: any[] = [];
    holey.length = 3;
    holey[0] = "final_price";
    holey[2] = "deployment";
    g[0] = { ...g[0], pending: holey };
    expect(() => evaluatePackageClose(...g)).toThrow("bad_package_close_input");

    const k = faces();
    const symPending: any = [...k[0].pending];
    symPending[Symbol("ghost")] = "x";
    k[0] = { ...k[0], pending: symPending };
    expect(() => evaluatePackageClose(...k)).toThrow("bad_package_close_input");

    const nf = faces(); nf[0] = null;
    expect(() => evaluatePackageClose(...nf)).toThrow("bad_package_close_input");
    const arr = faces();
    arr[1] = [];
    expect(() => evaluatePackageClose(...arr)).toThrow("bad_package_close_input");

    const t = faces();
    const throwing = { ...t[0] };
    Object.defineProperty(throwing, "aligned", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    t[0] = throwing;
    expect(() => evaluatePackageClose(...t)).toThrow("bad_package_close_input");

    const over = faces();
    over[1] = { ...over[1], checks: Array.from({ length: 1001 }, () => ({ pass: true })) };
    expect(() => evaluatePackageClose(...over)).toThrow("bad_package_close_input");

    const hidden = faces();
    const hiddenTotal = { ...hidden[0] };
    Object.defineProperty(hiddenTotal, "aligned", { enumerable: false, value: true });
    hidden[0] = hiddenTotal;
    expect(check(evaluatePackageClose(...hidden), "package_total_aligned")).toBe(false);

    const lone = faces();
    lone[0] = { ...lone[0], pending: ["final_price", "payment_opening", "deploy\uD800ment"] };
    const r = evaluatePackageClose(...lone);
    expect(check(r, "pending_consistent_reserved")).toBe(false);
    expect(r.pending).toEqual([]);
    expect(JSON.stringify(r)).not.toContain("\uFFFD");
  });

  it("flipping pending/month/totals/derived getters are read exactly once and judged on one snapshot", () => {
    const f = faces();
    let pendingReads = 0;
    const total = { ...f[0] };
    const cleanPending = [...f[0].pending];
    Object.defineProperty(total, "pending", {
      enumerable: true,
      get() { pendingReads++; return pendingReads === 1 ? cleanPending : ["drift"]; },
    });
    f[0] = total;

    let monthReads = 0;
    const months = f[6].months.map((m: any) => ({ ...m }));
    const cleanCash = months[0].cum_cash_units;
    Object.defineProperty(months[0], "cum_cash_units", {
      enumerable: true,
      get() { monthReads++; return monthReads === 1 ? cleanCash : cleanCash + 999; },
    });

    let totalsReads = 0;
    const totals = { ...f[6].totals };
    const cleanTotalsCash = totals.cash_units;
    Object.defineProperty(totals, "cash_units", {
      enumerable: true,
      get() { totalsReads++; return totalsReads === 1 ? cleanTotalsCash : cleanTotalsCash + 999; },
    });

    let derivedReads = 0;
    const derived = { ...f[6].derived_allocation };
    const cleanNet = derived.platform_net_units;
    Object.defineProperty(derived, "platform_net_units", {
      enumerable: true,
      get() { derivedReads++; return derivedReads === 1 ? cleanNet : cleanNet + 999; },
    });

    f[6] = { ...f[6], months, totals, derived_allocation: derived };
    const r = evaluatePackageClose(...f);
    expect(r.aligned).toBe(true);
    expect(r.pending).toEqual(cleanPending);
    expect(pendingReads).toBe(1);
    expect(monthReads).toBe(1);
    expect(totalsReads).toBe(1);
    expect(derivedReads).toBe(1);
  });

  it("clean producer faces align; huge units and inherited month/totals fields fail the renewal verdict", () => {
    expect(evaluatePackageClose(...faces()).aligned).toBe(true);

    const f = faces();
    f[6] = { ...f[6], months: f[6].months.map((m: any, i: number) => i === 0 ? { ...m, cum_cash_units: 1e308 } : { ...m }) };
    expect(check(evaluatePackageClose(...f), "revenue_renewal_ledger_monthly")).toBe(false);

    const g = faces();
    const months = g[6].months.map((m: any) => ({ ...m }));
    const row = { ...months[0] };
    const cash = row.cum_cash_units;
    delete row.cum_cash_units;
    months[0] = Object.assign(Object.create({ cum_cash_units: cash }), row);
    g[6] = { ...g[6], months };
    expect(check(evaluatePackageClose(...g), "revenue_renewal_ledger_monthly")).toBe(false);

    const k = faces();
    const totals = { ...k[6].totals };
    const churned = totals.churned_subscribers;
    delete totals.churned_subscribers;
    k[6] = { ...k[6], totals: Object.assign(Object.create({ churned_subscribers: churned }), totals) };
    expect(check(evaluatePackageClose(...k), "revenue_renewal_ledger_monthly")).toBe(false);
  });
});
