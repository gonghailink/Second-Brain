import { describe, expect, it } from "vitest";
import {
  currentQuotaEntryClaim,
  planCockpitQuotaEntry,
  quotaEntryLayout,
  quotaEntrySummary,
  quotaStoragePct,
  validateQuotaEntryClaim,
} from "../../src/lib/cockpit-quota-entry-core";

const good = () => structuredClone(currentQuotaEntryClaim());
const asRec = (c: unknown) => c as Record<string, unknown>;

describe("cockpit-quota-entry-core strict validation", () => {
  it("current claim passes, usable-only layout, summary, null pct", () => {
    expect(validateQuotaEntryClaim(good()).ok).toBe(true);
    expect(quotaEntryLayout(good())).toEqual([["overview"]]);
    expect(quotaEntrySummary(good())).toContain("free档");
    expect(quotaEntrySummary(good())).toContain("真建仓待点头");
    expect(quotaEntrySummary(good())).toContain("收款未开通");
    // 未建仓总量 0 不冒充 0% 真数
    expect(quotaStoragePct(good())).toBeNull();
  });

  it("boundary columns/badge/tiers/cycles/thresholds pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good();
      c.tier = tier;
      expect(validateQuotaEntryClaim(c).ok).toBe(true);
    }
    for (const cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good();
      c.billing_cycle = cycle;
      expect(validateQuotaEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.columns = 4;
    c.period_days = 366;
    c.days_remaining = 366;
    c.warning_threshold_pct = 50;
    c.critical_threshold_pct = 100;
    c.sections.forEach((s) => { s.available = true; });
    c.sections[0].badge_count = 999;
    expect(validateQuotaEntryClaim(c).ok).toBe(true);
    expect(quotaEntryLayout(c)).toEqual([[
      "overview", "storage", "data", "api",
    ]]);
  });

  it("out-of-range and fake numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN,
      Number.POSITIVE_INFINITY, "2", true]) {
      const c = good();
      asRec(c).columns = bad;
      expect(validateQuotaEntryClaim(c).ok).toBe(false);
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
      expect(validateQuotaEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    asRec(c.sections[0]).badge_count = 1000;
    expect(validateQuotaEntryClaim(c).ok).toBe(false);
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
      expect(validateQuotaEntryClaim(c).defects)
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
      expect(validateQuotaEntryClaim(c).defects).toContain(defect);
    }
    const c = good();
    c.days_remaining = 31;
    expect(validateQuotaEntryClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
  });

  it("warning must be below critical", () => {
    for (const [w, cr] of [[80, 80], [95, 80]] as const) {
      const c = good();
      c.warning_threshold_pct = w;
      c.critical_threshold_pct = cr;
      expect(validateQuotaEntryClaim(c).defects)
        .toContain("warning-not-below-critical");
    }
  });

  it("non-boolean switches and unknown tier/cycle rejected", () => {
    for (const k of ["enabled", "show_quota"]) {
      const c = good();
      asRec(c)[k] = "true";
      expect(validateQuotaEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    asRec(c.sections[1]).available = 1;
    expect(validateQuotaEntryClaim(c).ok).toBe(false);
    for (const bad of ["FREE", "pro", "", 1, null]) {
      const d = good();
      asRec(d).tier = bad;
      expect(validateQuotaEntryClaim(d).defects)
        .toContain("tier-not-whitelisted");
    }
    for (const bad of ["Monthly", "yearly", "", 1, null]) {
      const d = good();
      asRec(d).billing_cycle = bad;
      expect(validateQuotaEntryClaim(d).defects)
        .toContain("billing-cycle-not-whitelisted");
    }
  });

  it("configurable/payment/lifecycle pins enforced", () => {
    for (const [k, defect] of [
      ["configurable", "quota-values-hardcoded"],
      ["membership_in_payment", "membership-outside-payment"],
      ["real_creation_requires_james_nod", "james-nod-gate-denied"],
      ["downgrade_on_expiry", "downgrade-on-expiry-denied"],
    ] as const) {
      const c = good();
      asRec(c)[k] = false;
      expect(validateQuotaEntryClaim(c).defects).toContain(defect);
    }
    const c = good();
    asRec(c).payment_opened = true;
    expect(validateQuotaEntryClaim(c).defects)
      .toContain("payment-opened-claimed");
    const d = good();
    asRec(d).warehouse_created = true;
    expect(validateQuotaEntryClaim(d).defects)
      .toContain("warehouse-created-claimed");
    const e = good();
    asRec(e).delete_on_over_limit = true;
    expect(validateQuotaEntryClaim(e).defects)
      .toContain("delete-on-over-limit-claimed");
    const f = good();
    asRec(f).overage_billing_opened = true;
    expect(validateQuotaEntryClaim(f).defects)
      .toContain("overage-billing-opened-claimed");
    const g = good();
    asRec(g).auto_charge = true;
    expect(validateQuotaEntryClaim(g).defects)
      .toContain("auto-charge-claimed");
    for (const bad of [-1, 91, 1.5, "7", true]) {
      const h = good();
      asRec(h).grace_days = bad;
      expect(validateQuotaEntryClaim(h).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price claimed rejected", () => {
    for (const [k, bad] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 99],
    ] as const) {
      const c = good();
      asRec(c)[k] = bad;
      expect(validateQuotaEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good();
    delete asRec(missing).tier;
    expect(validateQuotaEntryClaim(missing).ok).toBe(false);
    const extra = good();
    asRec(extra).extra_key = 1;
    expect(validateQuotaEntryClaim(extra).ok).toBe(false);
    // 西里尔 т (U+0442) 伪装 t: facade_ready 含 t
    const homo = good();
    const rec = asRec(homo);
    rec["facade_ready".replace("t", "\u0442")] = rec.facade_ready;
    delete rec.facade_ready;
    expect(validateQuotaEntryClaim(homo).ok).toBe(false);
    // 西里尔 ԁ (U+0501) 伪装 d
    const homo2 = good();
    const rec2 = asRec(homo2);
    rec2["enabled".replace("d", "\u0501")] = rec2.enabled;
    delete rec2.enabled;
    expect(validateQuotaEntryClaim(homo2).ok).toBe(false);
    const zw = good();
    const rec3 = asRec(zw);
    rec3["tie\u200br"] = rec3.tier;
    delete rec3.tier;
    expect(validateQuotaEntryClaim(zw).ok).toBe(false);
    const fw = good();
    const rec4 = asRec(fw);
    rec4["ｔier"] = rec4.tier;
    delete rec4.tier;
    expect(validateQuotaEntryClaim(fw).ok).toBe(false);
    const sym = good();
    (sym as unknown as Record<symbol, unknown>)[Symbol("x")] = 1;
    expect(validateQuotaEntryClaim(sym).defects)
      .toContain("symbol-key");
    // 条目级同严
    const entryBad = good();
    asRec(entryBad.sections[0]).extra = 1;
    expect(validateQuotaEntryClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned, overview entry visible", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateQuotaEntryClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[0].label_zh = "配额";
    expect(validateQuotaEntryClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateQuotaEntryClaim(short).defects)
      .toContain("sections-not-four");
    const hidden = good();
    hidden.sections[0].available = false;
    expect(validateQuotaEntryClaim(hidden).defects)
      .toContain("overview-entry-hidden");
  });

  it("non-object fail-closed, disabled/hidden empty layout/summary/pct", () => {
    for (const bad of [null, undefined, 1, "x", [], true]) {
      expect(validateQuotaEntryClaim(bad).ok).toBe(false);
      expect(quotaEntryLayout(bad)).toEqual([]);
      expect(quotaEntrySummary(bad)).toBe("");
      expect(quotaStoragePct(bad)).toBeNull();
    }
    const c = good();
    c.enabled = false;
    expect(validateQuotaEntryClaim(c).ok).toBe(true);
    expect(quotaEntryLayout(c)).toEqual([]);
    expect(quotaEntrySummary(c)).toBe("");
    expect(quotaStoragePct(c)).toBeNull();
    const d = good();
    d.show_quota = false;
    expect(validateQuotaEntryClaim(d).ok).toBe(true);
    expect(quotaEntryLayout(d)).toEqual([]);
  });

  it("plan strict opts, tier/cycle, reducedMotion", () => {
    const p = planCockpitQuotaEntry(
      { tier: "mid", billingCycle: "annual", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.tier).toBe("mid");
      expect(p.claim.billing_cycle).toBe("annual");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
      expect(p.summary_zh).toContain("mid档");
    }
    expect(planCockpitQuotaEntry(
      { tier: "pro" } as never).ok).toBe(false);
    expect(planCockpitQuotaEntry(
      { billingCycle: "yearly" } as never).ok).toBe(false);
    expect(planCockpitQuotaEntry(
      { columns: 5 }).ok).toBe(false);
    expect(planCockpitQuotaEntry(
      { showQuota: "yes" } as never).ok).toBe(false);
    expect(planCockpitQuotaEntry(
      { bogus: 1 } as never).ok).toBe(false);
    // 同形字键仍挡 (西里尔 т)
    expect(planCockpitQuotaEntry(
      { ["\u0442ier"]: "mid" } as never).ok).toBe(false);
    const rm = planCockpitQuotaEntry({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) {
      expect(rm.claim.enabled).toBe(false);
      expect(rm.layout).toEqual([]);
    }
  });
});
