import { describe, expect, it } from "vitest";
import {
  currentUsageEntryClaim,
  planCockpitUsageEntry,
  usageEntryLayout,
  usageEntrySummary,
  usageStoragePct,
  validateUsageEntryClaim,
} from "../../src/lib/cockpit-usage-entry-core";

const good = () => structuredClone(currentUsageEntryClaim());
const asRec = (c: unknown) => c as Record<string, unknown>;

describe("cockpit-usage-entry-core strict validation", () => {
  it("current claim passes, usable-only layout, summary, null pct", () => {
    expect(validateUsageEntryClaim(good()).ok).toBe(true);
    expect(usageEntryLayout(good())).toEqual([["overview"]]);
    expect(usageEntrySummary(good())).toContain("free档");
    expect(usageEntrySummary(good())).toContain("真建仓待点头");
    expect(usageEntrySummary(good())).toContain("收款未开通");
    // 未建仓总量 0 不冒充 0% 真数
    expect(usageStoragePct(good())).toBeNull();
  });

  it("boundary columns/badge/tiers/cycles/thresholds pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good();
      c.tier = tier;
      expect(validateUsageEntryClaim(c).ok).toBe(true);
    }
    for (const cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good();
      c.billing_cycle = cycle;
      expect(validateUsageEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.columns = 4;
    c.period_days = 366;
    c.days_remaining = 366;
    c.warning_threshold_pct = 50;
    c.critical_threshold_pct = 100;
    c.sections.forEach((s) => { s.available = true; });
    c.sections[0].badge_count = 999;
    expect(validateUsageEntryClaim(c).ok).toBe(true);
    expect(usageEntryLayout(c)).toEqual([[
      "overview", "storage", "data", "api",
    ]]);
  });

  it("out-of-range and fake numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN,
      Number.POSITIVE_INFINITY, "2", true]) {
      const c = good();
      asRec(c).columns = bad;
      expect(validateUsageEntryClaim(c).ok).toBe(false);
    }
    for (const [k, bad] of [
      ["storage_used_mb", -1], ["storage_total_mb", 1048577],
      ["data_used_units", "3"], ["data_total_units", 1.5],
      ["api_used_calls", -1], ["api_total_calls", 10000000],
      ["device_used_count", -1], ["device_total_count", 1000],
      ["period_days", 0], ["period_days", 367],
      ["days_remaining", -1], ["warning_threshold_pct", 49],
      ["critical_threshold_pct", 101],
    ] as const) {
      const c = good();
      asRec(c)[k] = bad;
      expect(validateUsageEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    asRec(c.sections[0]).badge_count = 1000;
    expect(validateUsageEntryClaim(c).ok).toBe(false);
  });

  it("counts before creation and used>total rejected", () => {
    for (const k of [
      "storage_used_mb", "storage_total_mb",
      "data_used_units", "data_total_units",
      "api_used_calls", "api_total_calls",
      "device_used_count", "device_total_count",
    ]) {
      const c = good();
      asRec(c)[k] = 1;
      expect(validateUsageEntryClaim(c).defects)
        .toContain("counts-before-creation");
    }
    for (const [used, total, defect] of [
      ["storage_used_mb", "storage_total_mb",
        "storage-used-exceeds-total"],
      ["data_used_units", "data_total_units",
        "data-used-exceeds-total"],
      ["api_used_calls", "api_total_calls",
        "api-used-exceeds-total"],
      ["device_used_count", "device_total_count",
        "device-used-exceeds-total"],
    ] as const) {
      const c = good();
      asRec(c)[used] = 10;
      asRec(c)[total] = 5;
      expect(validateUsageEntryClaim(c).defects).toContain(defect);
    }
    const c = good();
    c.days_remaining = 31;
    expect(validateUsageEntryClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
  });

  it("warning must be below critical", () => {
    for (const [w, cr] of [[80, 80], [95, 80]] as const) {
      const c = good();
      c.warning_threshold_pct = w;
      c.critical_threshold_pct = cr;
      expect(validateUsageEntryClaim(c).defects)
        .toContain("warning-not-below-critical");
    }
  });

  it("non-boolean switches and unknown tier/cycle rejected", () => {
    for (const k of ["enabled", "show_usage"]) {
      const c = good();
      asRec(c)[k] = "true";
      expect(validateUsageEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    asRec(c.sections[1]).available = 1;
    expect(validateUsageEntryClaim(c).ok).toBe(false);
    for (const bad of ["FREE", "pro", "", 1, null]) {
      const d = good();
      asRec(d).tier = bad;
      expect(validateUsageEntryClaim(d).defects)
        .toContain("tier-not-whitelisted");
    }
    for (const bad of ["Monthly", "yearly", "", 1, null]) {
      const d = good();
      asRec(d).billing_cycle = bad;
      expect(validateUsageEntryClaim(d).defects)
        .toContain("billing-cycle-not-whitelisted");
    }
  });

  it("configurable/payment/lifecycle pins enforced", () => {
    for (const [k, defect] of [
      ["configurable", "usage-values-hardcoded"],
      ["membership_in_payment", "membership-outside-payment"],
      ["real_creation_requires_james_nod", "james-nod-gate-denied"],
      ["downgrade_on_expiry", "downgrade-on-expiry-denied"],
    ] as const) {
      const c = good();
      asRec(c)[k] = false;
      expect(validateUsageEntryClaim(c).defects).toContain(defect);
    }
    const c = good();
    asRec(c).payment_opened = true;
    expect(validateUsageEntryClaim(c).defects)
      .toContain("payment-opened-claimed");
    const d = good();
    asRec(d).warehouse_created = true;
    expect(validateUsageEntryClaim(d).defects)
      .toContain("warehouse-created-claimed");
    const e = good();
    asRec(e).delete_on_over_limit = true;
    expect(validateUsageEntryClaim(e).defects)
      .toContain("delete-on-over-limit-claimed");
  });

  it("facade/accepted/purchasable/price claimed rejected", () => {
    for (const [k, bad] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 99],
    ] as const) {
      const c = good();
      asRec(c)[k] = bad;
      expect(validateUsageEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good();
    delete asRec(missing).tier;
    expect(validateUsageEntryClaim(missing).ok).toBe(false);
    const extra = good();
    asRec(extra).extra_key = 1;
    expect(validateUsageEntryClaim(extra).ok).toBe(false);
    // 西里尔 т (U+0442) 伪装 t: facade_ready 含 t
    const homo = good();
    const rec = asRec(homo);
    rec["facade_ready".replace("t", "\u0442")] = rec.facade_ready;
    delete rec.facade_ready;
    expect(validateUsageEntryClaim(homo).ok).toBe(false);
    // 西里尔 ԁ (U+0501) 伪装 d
    const homo2 = good();
    const rec2 = asRec(homo2);
    rec2["enabled".replace("d", "\u0501")] = rec2.enabled;
    delete rec2.enabled;
    expect(validateUsageEntryClaim(homo2).ok).toBe(false);
    const zw = good();
    const rec3 = asRec(zw);
    rec3["tie\u200br"] = rec3.tier;
    delete rec3.tier;
    expect(validateUsageEntryClaim(zw).ok).toBe(false);
    const fw = good();
    const rec4 = asRec(fw);
    rec4["ｔier"] = rec4.tier;
    delete rec4.tier;
    expect(validateUsageEntryClaim(fw).ok).toBe(false);
    const sym = good();
    (sym as unknown as Record<symbol, unknown>)[Symbol("x")] = 1;
    expect(validateUsageEntryClaim(sym).defects)
      .toContain("symbol-key");
    // 条目级同严
    const entryBad = good();
    asRec(entryBad.sections[0]).extra = 1;
    expect(validateUsageEntryClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned, overview entry visible", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateUsageEntryClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[0].label_zh = "用量";
    expect(validateUsageEntryClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateUsageEntryClaim(short).defects)
      .toContain("sections-not-four");
    const hidden = good();
    hidden.sections[0].available = false;
    expect(validateUsageEntryClaim(hidden).defects)
      .toContain("overview-entry-hidden");
  });

  it("non-object fail-closed, disabled/hidden empty layout/summary/pct", () => {
    for (const bad of [null, undefined, 1, "x", [], true]) {
      expect(validateUsageEntryClaim(bad).ok).toBe(false);
      expect(usageEntryLayout(bad)).toEqual([]);
      expect(usageEntrySummary(bad)).toBe("");
      expect(usageStoragePct(bad)).toBeNull();
    }
    const c = good();
    c.enabled = false;
    expect(validateUsageEntryClaim(c).ok).toBe(true);
    expect(usageEntryLayout(c)).toEqual([]);
    expect(usageEntrySummary(c)).toBe("");
    expect(usageStoragePct(c)).toBeNull();
    const d = good();
    d.show_usage = false;
    expect(validateUsageEntryClaim(d).ok).toBe(true);
    expect(usageEntryLayout(d)).toEqual([]);
  });

  it("plan strict opts, tier/cycle, reducedMotion", () => {
    const p = planCockpitUsageEntry(
      { tier: "mid", billingCycle: "annual", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.tier).toBe("mid");
      expect(p.claim.billing_cycle).toBe("annual");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
      expect(p.summary_zh).toContain("mid档");
    }
    expect(planCockpitUsageEntry(
      { tier: "pro" } as never).ok).toBe(false);
    expect(planCockpitUsageEntry(
      { billingCycle: "yearly" } as never).ok).toBe(false);
    expect(planCockpitUsageEntry(
      { columns: 5 }).ok).toBe(false);
    expect(planCockpitUsageEntry(
      { showUsage: "yes" } as never).ok).toBe(false);
    expect(planCockpitUsageEntry(
      { bogus: 1 } as never).ok).toBe(false);
    // 同形字键仍挡 (西里尔 т)
    expect(planCockpitUsageEntry(
      { ["\u0442ier"]: "mid" } as never).ok).toBe(false);
    const rm = planCockpitUsageEntry({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) {
      expect(rm.claim.enabled).toBe(false);
      expect(rm.layout).toEqual([]);
    }
  });
});
