import { describe, expect, it } from "vitest";
import {
  currentGraceEntryClaim,
  graceElapsedPct,
  graceEntryLayout,
  graceEntrySummary,
  planCockpitGraceEntry,
  validateGraceEntryClaim,
} from "../../src/lib/cockpit-grace-entry-core";

const good = () => structuredClone(currentGraceEntryClaim());
const asRec = (c: unknown) => c as Record<string, unknown>;

describe("cockpit-grace-entry-core strict validation", () => {
  it("current claim passes, usable-only layout, summary, null pct", () => {
    expect(validateGraceEntryClaim(good()).ok).toBe(true);
    expect(graceEntryLayout(good())).toEqual([["overview"]]);
    expect(graceEntrySummary(good())).toContain("free档");
    expect(graceEntrySummary(good())).toContain("暂无宽限");
    expect(graceEntrySummary(good())).toContain("宽限期7天");
    expect(graceEntrySummary(good())).toContain("不自动扣费");
    expect(graceElapsedPct(good())).toBeNull();
  });

  it("boundary columns/badge/tiers/cycles/thresholds pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good();
      c.tier = tier;
      expect(validateGraceEntryClaim(c).ok).toBe(true);
    }
    for (const cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good();
      c.billing_cycle = cycle;
      expect(validateGraceEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.columns = 4;
    c.period_days = 366;
    c.days_remaining = 366;
    c.warning_threshold_pct = 50;
    c.critical_threshold_pct = 100;
    c.grace_days = 90;
    c.max_reminders = 10;
    c.sections[1].available = true;
    c.sections[2].available = true;
    c.sections[0].badge_count = 999;
    expect(validateGraceEntryClaim(c).ok).toBe(true);
    expect(graceEntryLayout(c)).toEqual([[
      "overview", "deadline", "handling",
    ]]);
  });

  it("out-of-range and fake numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN,
      Number.POSITIVE_INFINITY, "2", true]) {
      const c = good();
      asRec(c).columns = bad;
      expect(validateGraceEntryClaim(c).ok).toBe(false);
    }
    for (const [k, bad] of [
      ["pending_event_count", 10000],
      ["resolved_event_count", -1],
      ["grace_days", 91], ["grace_elapsed_days", -1],
      ["grace_remaining_days", 1.5],
      ["reminder_count", "1"], ["max_reminders", 0],
      ["max_reminders", 11],
      ["period_days", 0], ["days_remaining", -1],
      ["warning_threshold_pct", 49],
      ["critical_threshold_pct", 101],
    ] as const) {
      const c = good();
      asRec(c)[k] = bad;
      expect(validateGraceEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    asRec(c.sections[0]).badge_count = 1000;
    expect(validateGraceEntryClaim(c).ok).toBe(false);
  });

  it("counts before creation rejected", () => {
    for (const k of [
      "pending_event_count", "resolved_event_count",
    ] as const) {
      const c = good();
      c[k] = 1;
      expect(validateGraceEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    c.in_grace = true;
    c.pending_event_count = 1;
    c.grace_elapsed_days = 2;
    c.grace_remaining_days = 5;
    expect(validateGraceEntryClaim(c).ok).toBe(false);
  });

  it("in-grace day arithmetic and reminders enforced", () => {
    const c = good();
    asRec(c).warehouse_created = true;
    // warehouse_created itself is pinned false, so in-grace
    // arithmetic is checked via defects presence instead:
    c.in_grace = true;
    c.pending_event_count = 2;
    c.grace_elapsed_days = 3;
    c.grace_remaining_days = 4;
    c.reminder_count = 1;
    const v = validateGraceEntryClaim(c);
    expect(v.defects).toContain("warehouse-created-claimed");
    expect(v.defects).not.toContain("grace-days-mismatch");
    expect(v.defects).not.toContain("in-grace-without-pending");
    const bad = good();
    bad.in_grace = true;
    bad.pending_event_count = 0;
    bad.grace_elapsed_days = 3;
    bad.grace_remaining_days = 3;
    const bv = validateGraceEntryClaim(bad);
    expect(bv.defects).toContain("grace-days-mismatch");
    expect(bv.defects).toContain("in-grace-without-pending");
    const rem = good();
    rem.reminder_count = 4;
    expect(validateGraceEntryClaim(rem).defects)
      .toContain("reminders-exceed-max");
    const stray = good();
    stray.grace_remaining_days = 2;
    expect(validateGraceEntryClaim(stray).defects)
      .toContain("grace-counts-without-grace");
  });

  it("period/threshold mismatches rejected", () => {
    const c = good();
    c.days_remaining = 31;
    expect(validateGraceEntryClaim(c).ok).toBe(false);
    const d = good();
    d.warning_threshold_pct = 95;
    expect(validateGraceEntryClaim(d).ok).toBe(false);
  });

  it("non-boolean and unknown tier/cycle rejected", () => {
    for (const k of ["enabled", "show_grace", "in_grace"]) {
      const c = good();
      asRec(c)[k] = "true";
      expect(validateGraceEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    c.tier = "FREE";
    expect(validateGraceEntryClaim(c).ok).toBe(false);
    const d = good();
    d.billing_cycle = "weekly";
    expect(validateGraceEntryClaim(d).ok).toBe(false);
  });

  it("pinned lifecycle/billing flags enforced", () => {
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod",
      "downgrade_after_grace", "data_retained_in_grace",
    ]) {
      const c = good();
      asRec(c)[k] = false;
      expect(validateGraceEntryClaim(c).ok).toBe(false);
    }
    for (const k of [
      "payment_opened", "warehouse_created",
      "immediate_downgrade", "delete_on_over_limit",
      "overage_billing_opened", "auto_charge",
      "grace_receipt_issued",
    ]) {
      const c = good();
      asRec(c)[k] = true;
      expect(validateGraceEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price claims rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = good();
      asRec(c)[k] = true;
      expect(validateGraceEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    asRec(c).price = 0;
    expect(validateGraceEntryClaim(c).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = good();
    delete asRec(missing).grace_days;
    expect(validateGraceEntryClaim(missing).ok).toBe(false);
    const extra = good();
    asRec(extra).extra_key = 1;
    expect(validateGraceEntryClaim(extra).ok).toBe(false);
    for (const badKey of [
      "accep\u0442ed", "accep\u0501ted",
      "accept\u200bed", "\uff41ccepted",
    ]) {
      const c = good();
      asRec(c)[badKey] = false;
      expect(validateGraceEntryClaim(c).ok).toBe(false);
    }
    const sym = good();
    (sym as unknown as Record<symbol, unknown>)[Symbol("x")] = 1;
    expect(validateGraceEntryClaim(sym).ok).toBe(false);
    const entryBad = good();
    asRec(entryBad.sections[0])["bad\u200bge_count"] = 0;
    expect(validateGraceEntryClaim(entryBad).ok).toBe(false);
  });

  it("sections order/labels/overview/receipt pinned", () => {
    const swapped = good();
    [swapped.sections[1], swapped.sections[2]] =
      [swapped.sections[2], swapped.sections[1]];
    expect(validateGraceEntryClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[0].label_zh = "总览";
    expect(validateGraceEntryClaim(relabel).ok).toBe(false);
    const hidden = good();
    hidden.sections[0].available = false;
    expect(validateGraceEntryClaim(hidden).ok).toBe(false);
    const opened = good();
    opened.sections[3].available = true;
    expect(validateGraceEntryClaim(opened).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateGraceEntryClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled/hidden empty, plan strict", () => {
    for (const bad of [null, 42, "x", []]) {
      expect(validateGraceEntryClaim(bad).ok).toBe(false);
    }
    const off = good();
    off.enabled = false;
    expect(graceEntryLayout(off)).toEqual([]);
    expect(graceEntrySummary(off)).toBe("");
    const hid = good();
    hid.show_grace = false;
    expect(graceEntryLayout(hid)).toEqual([]);
    expect(planCockpitGraceEntry({ tier: "mid", columns: 2 }).ok)
      .toBe(true);
    expect(planCockpitGraceEntry({ reducedMotion: true }).ok)
      .toBe(true);
    expect(planCockpitGraceEntry(
      { tier: "gold" } as never).ok).toBe(false);
    expect(planCockpitGraceEntry(
      { showGrace: "yes" } as never).ok).toBe(false);
    expect(planCockpitGraceEntry(
      { ["\u0442ier"]: "mid" } as never).ok).toBe(false);
    expect(planCockpitGraceEntry(null as never).ok).toBe(false);
  });
});
