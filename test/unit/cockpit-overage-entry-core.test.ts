import { describe, expect, it } from "vitest";
import {
  currentOverageEntryClaim,
  overageEntryLayout,
  overageEntrySummary,
  overageResolvedPct,
  planCockpitOverageEntry,
  validateOverageEntryClaim,
} from "../../src/lib/cockpit-overage-entry-core";

const good = () => structuredClone(currentOverageEntryClaim());
const asRec = (c: unknown) => c as Record<string, unknown>;

describe("cockpit-overage-entry-core strict validation", () => {
  it("current claim passes, usable-only layout, summary, null pct", () => {
    expect(validateOverageEntryClaim(good()).ok).toBe(true);
    expect(overageEntryLayout(good())).toEqual([["overview"]]);
    expect(overageEntrySummary(good())).toContain("free档");
    expect(overageEntrySummary(good())).toContain("暂无超额");
    expect(overageEntrySummary(good())).toContain("超额计费未开通");
    expect(overageEntrySummary(good())).toContain("不自动扣费");
    expect(overageResolvedPct(good())).toBeNull();
  });

  it("boundary columns/badge/tiers/cycles/thresholds pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good();
      c.tier = tier;
      expect(validateOverageEntryClaim(c).ok).toBe(true);
    }
    for (const cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good();
      c.billing_cycle = cycle;
      expect(validateOverageEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.columns = 4;
    c.period_days = 366;
    c.days_remaining = 366;
    c.warning_threshold_pct = 50;
    c.critical_threshold_pct = 100;
    c.grace_days = 90;
    c.sections[1].available = true;
    c.sections[2].available = true;
    c.sections[0].badge_count = 999;
    expect(validateOverageEntryClaim(c).ok).toBe(true);
    expect(overageEntryLayout(c)).toEqual([[
      "overview", "detail", "grace",
    ]]);
  });

  it("out-of-range and fake numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN,
      Number.POSITIVE_INFINITY, "2", true]) {
      const c = good();
      asRec(c).columns = bad;
      expect(validateOverageEntryClaim(c).ok).toBe(false);
    }
    for (const [k, bad] of [
      ["storage_over_mb", -1], ["data_over_units", "3"],
      ["api_over_calls", 10000000], ["device_over_count", 1000],
      ["overage_event_count", 10000],
      ["resolved_event_count", -1], ["pending_event_count", 1.5],
      ["period_days", 0], ["days_remaining", -1],
      ["warning_threshold_pct", 49],
      ["critical_threshold_pct", 101],
      ["grace_days", 91], ["grace_remaining_days", -1],
    ] as const) {
      const c = good();
      asRec(c)[k] = bad;
      expect(validateOverageEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    asRec(c.sections[0]).badge_count = 1000;
    expect(validateOverageEntryClaim(c).ok).toBe(false);
  });

  it("counts before creation and event mismatch rejected", () => {
    for (const k of [
      "storage_over_mb", "data_over_units", "api_over_calls",
      "device_over_count",
    ]) {
      const c = good();
      asRec(c)[k] = 1;
      expect(validateOverageEntryClaim(c).defects)
        .toContain("counts-before-creation");
    }
    const c = good();
    c.overage_event_count = 3;
    c.resolved_event_count = 1;
    c.pending_event_count = 1;
    expect(validateOverageEntryClaim(c).defects)
      .toContain("event-counts-mismatch");
    const d = good();
    d.days_remaining = 31;
    expect(validateOverageEntryClaim(d).defects)
      .toContain("days-remaining-exceeds-period");
    const e = good();
    e.warning_threshold_pct = 95;
    expect(validateOverageEntryClaim(e).defects)
      .toContain("warning-not-below-critical");
  });

  it("grace state must match pending and remaining", () => {
    const a = good();
    a.in_grace = true;
    expect(validateOverageEntryClaim(a).defects)
      .toContain("in-grace-without-pending");
    expect(validateOverageEntryClaim(a).defects)
      .toContain("in-grace-before-creation");
    const b = good();
    b.grace_remaining_days = 3;
    expect(validateOverageEntryClaim(b).defects)
      .toContain("grace-remaining-without-grace");
    const c = good();
    c.grace_remaining_days = 8;
    expect(validateOverageEntryClaim(c).defects)
      .toContain("grace-remaining-exceeds-grace");
  });

  it("non-boolean switches and unknown tier/cycle rejected", () => {
    for (const k of ["enabled", "show_overage", "in_grace"]) {
      const c = good();
      asRec(c)[k] = "true";
      expect(validateOverageEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    asRec(c.sections[1]).available = 1;
    expect(validateOverageEntryClaim(c).ok).toBe(false);
    for (const bad of ["FREE", "pro", "", 1, null]) {
      const d = good();
      asRec(d).tier = bad;
      expect(validateOverageEntryClaim(d).defects)
        .toContain("tier-not-whitelisted");
    }
    for (const bad of ["Monthly", "yearly", "", 1, null]) {
      const d = good();
      asRec(d).billing_cycle = bad;
      expect(validateOverageEntryClaim(d).defects)
        .toContain("billing-cycle-not-whitelisted");
    }
  });

  it("configurable/payment/lifecycle/billing pins enforced", () => {
    for (const [k, defect] of [
      ["configurable", "overage-values-hardcoded"],
      ["membership_in_payment", "membership-outside-payment"],
      ["real_creation_requires_james_nod", "james-nod-gate-denied"],
      ["downgrade_on_expiry", "downgrade-on-expiry-denied"],
      ["data_retained_on_overage",
        "data-retained-on-overage-denied"],
    ] as const) {
      const c = good();
      asRec(c)[k] = false;
      expect(validateOverageEntryClaim(c).defects).toContain(defect);
    }
    for (const [k, defect] of [
      ["payment_opened", "payment-opened-claimed"],
      ["warehouse_created", "warehouse-created-claimed"],
      ["delete_on_over_limit", "delete-on-over-limit-claimed"],
      ["overage_billing_opened", "overage-billing-opened-claimed"],
      ["auto_charge", "auto-charge-claimed"],
      ["overage_invoice_issued", "overage-invoice-issued-claimed"],
    ] as const) {
      const c = good();
      asRec(c)[k] = true;
      expect(validateOverageEntryClaim(c).defects).toContain(defect);
    }
  });

  it("facade/accepted/purchasable/price claimed rejected", () => {
    for (const [k, bad] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 99],
    ] as const) {
      const c = good();
      asRec(c)[k] = bad;
      expect(validateOverageEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good();
    delete asRec(missing).tier;
    expect(validateOverageEntryClaim(missing).ok).toBe(false);
    const extra = good();
    asRec(extra).extra_key = 1;
    expect(validateOverageEntryClaim(extra).ok).toBe(false);
    const homo = good();
    const rec = asRec(homo);
    rec["facade_ready".replace("t", "\u0442")] = rec.facade_ready;
    delete rec.facade_ready;
    expect(validateOverageEntryClaim(homo).ok).toBe(false);
    const homo2 = good();
    const rec2 = asRec(homo2);
    rec2["enabled".replace("d", "\u0501")] = rec2.enabled;
    delete rec2.enabled;
    expect(validateOverageEntryClaim(homo2).ok).toBe(false);
    const zw = good();
    const rec3 = asRec(zw);
    rec3["tie\u200br"] = rec3.tier;
    delete rec3.tier;
    expect(validateOverageEntryClaim(zw).ok).toBe(false);
    const fw = good();
    const rec4 = asRec(fw);
    rec4["ｔier"] = rec4.tier;
    delete rec4.tier;
    expect(validateOverageEntryClaim(fw).ok).toBe(false);
    const sym = good();
    (sym as unknown as Record<symbol, unknown>)[Symbol("x")] = 1;
    expect(validateOverageEntryClaim(sym).defects)
      .toContain("symbol-key");
    const entryBad = good();
    asRec(entryBad.sections[0]).extra = 1;
    expect(validateOverageEntryClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned, overview visible, billing locked", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateOverageEntryClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[0].label_zh = "超额";
    expect(validateOverageEntryClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateOverageEntryClaim(short).defects)
      .toContain("sections-not-four");
    const hidden = good();
    hidden.sections[0].available = false;
    expect(validateOverageEntryClaim(hidden).defects)
      .toContain("overview-entry-hidden");
    const billing = good();
    billing.sections[3].available = true;
    expect(validateOverageEntryClaim(billing).defects)
      .toContain("billing-entry-opened-claimed");
  });

  it("non-object fail-closed, disabled/hidden empty layout/summary/pct", () => {
    for (const bad of [null, undefined, 1, "x", [], true]) {
      expect(validateOverageEntryClaim(bad).ok).toBe(false);
      expect(overageEntryLayout(bad)).toEqual([]);
      expect(overageEntrySummary(bad)).toBe("");
      expect(overageResolvedPct(bad)).toBeNull();
    }
    const c = good();
    c.enabled = false;
    expect(validateOverageEntryClaim(c).ok).toBe(true);
    expect(overageEntryLayout(c)).toEqual([]);
    expect(overageEntrySummary(c)).toBe("");
    const d = good();
    d.show_overage = false;
    expect(validateOverageEntryClaim(d).ok).toBe(true);
    expect(overageEntryLayout(d)).toEqual([]);
  });

  it("plan strict opts, tier/cycle, reducedMotion", () => {
    const p = planCockpitOverageEntry(
      { tier: "mid", billingCycle: "annual", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.tier).toBe("mid");
      expect(p.claim.billing_cycle).toBe("annual");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
      expect(p.summary_zh).toContain("mid档");
    }
    expect(planCockpitOverageEntry(
      { tier: "pro" } as never).ok).toBe(false);
    expect(planCockpitOverageEntry(
      { billingCycle: "yearly" } as never).ok).toBe(false);
    expect(planCockpitOverageEntry(
      { columns: 5 }).ok).toBe(false);
    expect(planCockpitOverageEntry(
      { showOverage: "yes" } as never).ok).toBe(false);
    expect(planCockpitOverageEntry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitOverageEntry(
      { ["\u0442ier"]: "mid" } as never).ok).toBe(false);
    const rm = planCockpitOverageEntry({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) {
      expect(rm.claim.enabled).toBe(false);
      expect(rm.layout).toEqual([]);
    }
  });
});
