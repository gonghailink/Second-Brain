import { describe, expect, it } from "vitest";
import {
  capacityEntryLayout,
  capacityEntrySummary,
  capacityUsagePct,
  currentCapacityEntryClaim,
  planCockpitCapacityEntry,
  validateCapacityEntryClaim,
} from "../../src/lib/cockpit-capacity-entry-core";

const good = () => structuredClone(currentCapacityEntryClaim());
const asRec = (c: unknown) => c as Record<string, unknown>;

describe("cockpit-capacity-entry-core strict validation", () => {
  it("current claim passes, usable-only layout, summary, null pct", () => {
    expect(validateCapacityEntryClaim(good()).ok).toBe(true);
    expect(capacityEntryLayout(good())).toEqual([["usage"]]);
    expect(capacityEntrySummary(good())).toContain("free档");
    expect(capacityEntrySummary(good())).toContain("真建仓待点头");
    expect(capacityEntrySummary(good())).toContain("超限不删数据");
    // 未建仓总量 0 不冒充 0% 真数
    expect(capacityUsagePct(good())).toBeNull();
  });

  it("boundary columns/badge/tiers/thresholds pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good();
      c.tier = tier;
      expect(validateCapacityEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.columns = 4;
    c.warning_threshold_pct = 50;
    c.critical_threshold_pct = 100;
    c.sections.forEach((s) => { s.available = true; });
    c.sections[0].badge_count = 999;
    expect(validateCapacityEntryClaim(c).ok).toBe(true);
    expect(capacityEntryLayout(c)).toEqual([[
      "usage", "upgrade", "cold-quota", "over-limit",
    ]]);
  });

  it("out-of-range and fake numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN,
      Number.POSITIVE_INFINITY, "2", true]) {
      const c = good();
      asRec(c).columns = bad;
      expect(validateCapacityEntryClaim(c).ok).toBe(false);
    }
    for (const [k, bad] of [
      ["capacity_used_mb", -1], ["capacity_total_mb", 1048577],
      ["cold_used_mb", "3"], ["cold_total_mb", 1.5],
      ["file_count", -1], ["warning_threshold_pct", 49],
      ["critical_threshold_pct", 101],
    ] as const) {
      const c = good();
      asRec(c)[k] = bad;
      expect(validateCapacityEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    asRec(c.sections[0]).badge_count = 1000;
    expect(validateCapacityEntryClaim(c).ok).toBe(false);
  });

  it("counts before creation and used>total rejected", () => {
    for (const k of ["capacity_used_mb", "capacity_total_mb",
      "cold_used_mb", "cold_total_mb", "file_count"]) {
      const c = good();
      asRec(c)[k] = 1;
      expect(validateCapacityEntryClaim(c).defects)
        .toContain("counts-before-creation");
    }
    const c = good();
    c.capacity_used_mb = 10;
    c.capacity_total_mb = 5;
    expect(validateCapacityEntryClaim(c).defects)
      .toContain("capacity-used-exceeds-total");
    const d = good();
    d.cold_used_mb = 10;
    d.cold_total_mb = 5;
    expect(validateCapacityEntryClaim(d).defects)
      .toContain("cold-used-exceeds-total");
    const e = good();
    e.cold_total_mb = 10;
    e.capacity_total_mb = 5;
    expect(validateCapacityEntryClaim(e).defects)
      .toContain("cold-total-exceeds-capacity-total");
  });

  it("warning must be below critical", () => {
    for (const [w, cr] of [[80, 80], [95, 80]] as const) {
      const c = good();
      c.warning_threshold_pct = w;
      c.critical_threshold_pct = cr;
      expect(validateCapacityEntryClaim(c).defects)
        .toContain("warning-not-below-critical");
    }
  });

  it("non-boolean switches and unknown tier rejected", () => {
    for (const k of ["enabled", "show_usage"]) {
      const c = good();
      asRec(c)[k] = "true";
      expect(validateCapacityEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    asRec(c.sections[1]).available = 1;
    expect(validateCapacityEntryClaim(c).ok).toBe(false);
    for (const bad of ["FREE", "pro", "", 1, null]) {
      const d = good();
      asRec(d).tier = bad;
      expect(validateCapacityEntryClaim(d).defects)
        .toContain("tier-not-whitelisted");
    }
  });

  it("configurable/upgrade/lifecycle pins enforced", () => {
    for (const [k, defect] of [
      ["configurable", "capacity-values-hardcoded"],
      ["auto_upgrade_on_payment", "auto-upgrade-on-payment-denied"],
      ["real_creation_requires_james_nod", "james-nod-gate-denied"],
      ["downgrade_on_expiry", "downgrade-on-expiry-denied"],
    ] as const) {
      const c = good();
      asRec(c)[k] = false;
      expect(validateCapacityEntryClaim(c).defects).toContain(defect);
    }
    const c = good();
    asRec(c).warehouse_created = true;
    expect(validateCapacityEntryClaim(c).defects)
      .toContain("warehouse-created-claimed");
    const d = good();
    asRec(d).delete_on_over_limit = true;
    expect(validateCapacityEntryClaim(d).defects)
      .toContain("delete-on-over-limit-claimed");
  });

  it("facade/accepted/purchasable/price claimed rejected", () => {
    for (const [k, bad] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 99],
    ] as const) {
      const c = good();
      asRec(c)[k] = bad;
      expect(validateCapacityEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good();
    delete asRec(missing).tier;
    expect(validateCapacityEntryClaim(missing).ok).toBe(false);
    const extra = good();
    asRec(extra).extra_key = 1;
    expect(validateCapacityEntryClaim(extra).ok).toBe(false);
    // 西里尔 т (U+0442) 伪装 t: facade_ready 含 t
    const homo = good();
    const rec = asRec(homo);
    rec["facade_ready".replace("t", "\u0442")] = rec.facade_ready;
    delete rec.facade_ready;
    expect(validateCapacityEntryClaim(homo).ok).toBe(false);
    // 西里尔 ԁ (U+0501) 伪装 d
    const homo2 = good();
    const rec2 = asRec(homo2);
    rec2["enabled".replace("d", "\u0501")] = rec2.enabled;
    delete rec2.enabled;
    expect(validateCapacityEntryClaim(homo2).ok).toBe(false);
    const zw = good();
    const rec3 = asRec(zw);
    rec3["tie\u200br"] = rec3.tier;
    delete rec3.tier;
    expect(validateCapacityEntryClaim(zw).ok).toBe(false);
    const fw = good();
    const rec4 = asRec(fw);
    rec4["ｔier"] = rec4.tier;
    delete rec4.tier;
    expect(validateCapacityEntryClaim(fw).ok).toBe(false);
    const sym = good();
    (sym as unknown as Record<symbol, unknown>)[Symbol("x")] = 1;
    expect(validateCapacityEntryClaim(sym).defects)
      .toContain("symbol-key");
    // 条目级同严
    const entryBad = good();
    asRec(entryBad.sections[0]).extra = 1;
    expect(validateCapacityEntryClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned, usage entry visible", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateCapacityEntryClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[0].label_zh = "用量";
    expect(validateCapacityEntryClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateCapacityEntryClaim(short).defects)
      .toContain("sections-not-four");
    const hidden = good();
    hidden.sections[0].available = false;
    expect(validateCapacityEntryClaim(hidden).defects)
      .toContain("usage-entry-hidden");
  });

  it("non-object fail-closed, disabled empty layout/summary/pct", () => {
    for (const bad of [null, undefined, 1, "x", [], true]) {
      expect(validateCapacityEntryClaim(bad).ok).toBe(false);
      expect(capacityEntryLayout(bad)).toEqual([]);
      expect(capacityEntrySummary(bad)).toBe("");
      expect(capacityUsagePct(bad)).toBeNull();
    }
    const c = good();
    c.enabled = false;
    expect(validateCapacityEntryClaim(c).ok).toBe(true);
    expect(capacityEntryLayout(c)).toEqual([]);
    expect(capacityEntrySummary(c)).toBe("");
    expect(capacityUsagePct(c)).toBeNull();
  });

  it("plan strict opts, tier, reducedMotion", () => {
    const p = planCockpitCapacityEntry({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.tier).toBe("mid");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
      expect(p.summary_zh).toContain("mid档");
    }
    expect(planCockpitCapacityEntry(
      { tier: "pro" } as never).ok).toBe(false);
    expect(planCockpitCapacityEntry(
      { columns: 5 }).ok).toBe(false);
    expect(planCockpitCapacityEntry(
      { showUsage: "yes" } as never).ok).toBe(false);
    expect(planCockpitCapacityEntry(
      { bogus: 1 } as never).ok).toBe(false);
    // 同形字键仍挡 (西里尔 т)
    expect(planCockpitCapacityEntry(
      { ["\u0442ier"]: "mid" } as never).ok).toBe(false);
    const rm = planCockpitCapacityEntry({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) {
      expect(rm.claim.enabled).toBe(false);
      expect(rm.layout).toEqual([]);
    }
  });
});
