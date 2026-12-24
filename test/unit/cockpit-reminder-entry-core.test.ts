import { describe, expect, it } from "vitest";
import {
  currentReminderEntryClaim,
  reminderSchedulePct,
  reminderEntryLayout,
  reminderEntrySummary,
  planCockpitReminderEntry,
  validateReminderEntryClaim,
} from "../../src/lib/cockpit-reminder-entry-core";

const good = () => structuredClone(currentReminderEntryClaim());
const asRec = (c: unknown) => c as Record<string, unknown>;

describe("cockpit-reminder-entry-core strict validation", () => {
  it("current claim passes, usable-only layout, summary, null pct", () => {
    expect(validateReminderEntryClaim(good()).ok).toBe(true);
    expect(reminderEntryLayout(good())).toEqual([["overview"]]);
    expect(reminderEntrySummary(good())).toContain("free档");
    expect(reminderEntrySummary(good())).toContain("暂无提醒");
    expect(reminderEntrySummary(good())).toContain("提醒间隔7天");
    expect(reminderEntrySummary(good())).toContain("不自动扣费");
    expect(reminderSchedulePct(good())).toBeNull();
  });

  it("boundary columns/badge/tiers/cycles/thresholds pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good();
      c.tier = tier;
      expect(validateReminderEntryClaim(c).ok).toBe(true);
    }
    for (const cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good();
      c.billing_cycle = cycle;
      expect(validateReminderEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.columns = 4;
    c.period_days = 366;
    c.days_remaining = 366;
    c.warning_threshold_pct = 50;
    c.critical_threshold_pct = 100;
    c.reminder_interval_days = 30;
    c.max_reminders = 10;
    c.sections[1].available = true;
    c.sections[2].available = true;
    c.sections[0].badge_count = 999;
    expect(validateReminderEntryClaim(c).ok).toBe(true);
    expect(reminderEntryLayout(c)).toEqual([[
      "overview", "schedule", "channels",
    ]]);
  });

  it("out-of-range and fake numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN,
      Number.POSITIVE_INFINITY, "2", true]) {
      const c = good();
      asRec(c).columns = bad;
      expect(validateReminderEntryClaim(c).ok).toBe(false);
    }
    for (const [k, bad] of [
      ["pending_reminder_count", 10000],
      ["sent_reminder_count", -1],
      ["reminder_interval_days", 31], ["scheduled_reminder_count", -1],
      ["days_until_next_reminder", 1.5],
      ["reminder_count", "1"], ["max_reminders", 0],
      ["max_reminders", 11],
      ["period_days", 0], ["days_remaining", -1],
      ["warning_threshold_pct", 49],
      ["critical_threshold_pct", 101],
    ] as const) {
      const c = good();
      asRec(c)[k] = bad;
      expect(validateReminderEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    asRec(c.sections[0]).badge_count = 1000;
    expect(validateReminderEntryClaim(c).ok).toBe(false);
  });

  it("counts before creation rejected", () => {
    for (const k of [
      "pending_reminder_count", "sent_reminder_count",
    ] as const) {
      const c = good();
      c[k] = 1;
      expect(validateReminderEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    c.reminders_active = true;
    c.pending_reminder_count = 1;
    c.scheduled_reminder_count = 2;
    c.days_until_next_reminder = 5;
    expect(validateReminderEntryClaim(c).ok).toBe(false);
  });

  it("active reminder count arithmetic enforced", () => {
    const c = good();
    asRec(c).warehouse_created = true;
    // warehouse_created itself is pinned false, so active
    // arithmetic is checked via defects presence instead:
    c.reminders_active = true;
    c.sent_reminder_count = 1;
    c.pending_reminder_count = 2;
    c.scheduled_reminder_count = 3;
    c.days_until_next_reminder = 4;
    c.reminder_count = 1;
    const v = validateReminderEntryClaim(c);
    expect(v.defects).toContain("warehouse-created-claimed");
    expect(v.defects).not.toContain("reminder-counts-mismatch");
    expect(v.defects).not.toContain("active-without-pending");
    const bad = good();
    bad.reminders_active = true;
    bad.pending_reminder_count = 0;
    bad.scheduled_reminder_count = 3;
    bad.days_until_next_reminder = 3;
    const bv = validateReminderEntryClaim(bad);
    expect(bv.defects).toContain("reminder-counts-mismatch");
    expect(bv.defects).toContain("active-without-pending");
    const rem = good();
    rem.reminder_count = 4;
    expect(validateReminderEntryClaim(rem).defects)
      .toContain("reminders-exceed-max");
    const stray = good();
    stray.days_until_next_reminder = 2;
    expect(validateReminderEntryClaim(stray).defects)
      .toContain("reminder-counts-without-active");
  });

  it("period/threshold mismatches rejected", () => {
    const c = good();
    c.days_remaining = 31;
    expect(validateReminderEntryClaim(c).ok).toBe(false);
    const d = good();
    d.warning_threshold_pct = 95;
    expect(validateReminderEntryClaim(d).ok).toBe(false);
  });

  it("non-boolean and unknown tier/cycle rejected", () => {
    for (const k of ["enabled", "show_reminders", "reminders_active"]) {
      const c = good();
      asRec(c)[k] = "true";
      expect(validateReminderEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    c.tier = "FREE";
    expect(validateReminderEntryClaim(c).ok).toBe(false);
    const d = good();
    d.billing_cycle = "weekly";
    expect(validateReminderEntryClaim(d).ok).toBe(false);
  });

  it("pinned lifecycle/billing flags enforced", () => {
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod",
      "downgrade_after_grace", "data_retained_in_grace",
    ]) {
      const c = good();
      asRec(c)[k] = false;
      expect(validateReminderEntryClaim(c).ok).toBe(false);
    }
    for (const k of [
      "payment_opened", "warehouse_created",
      "immediate_downgrade", "delete_on_over_limit",
      "overage_billing_opened", "auto_charge",
      "external_reminder_sent",
    ]) {
      const c = good();
      asRec(c)[k] = true;
      expect(validateReminderEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price claims rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = good();
      asRec(c)[k] = true;
      expect(validateReminderEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    asRec(c).price = 0;
    expect(validateReminderEntryClaim(c).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = good();
    delete asRec(missing).reminder_interval_days;
    expect(validateReminderEntryClaim(missing).ok).toBe(false);
    const extra = good();
    asRec(extra).extra_key = 1;
    expect(validateReminderEntryClaim(extra).ok).toBe(false);
    for (const badKey of [
      "accep\u0442ed", "accep\u0501ted",
      "accept\u200bed", "\uff41ccepted",
    ]) {
      const c = good();
      asRec(c)[badKey] = false;
      expect(validateReminderEntryClaim(c).ok).toBe(false);
    }
    const sym = good();
    (sym as unknown as Record<symbol, unknown>)[Symbol("x")] = 1;
    expect(validateReminderEntryClaim(sym).ok).toBe(false);
    const entryBad = good();
    asRec(entryBad.sections[0])["bad\u200bge_count"] = 0;
    expect(validateReminderEntryClaim(entryBad).ok).toBe(false);
  });

  it("sections order/labels/overview/history pinned", () => {
    const swapped = good();
    [swapped.sections[1], swapped.sections[2]] =
      [swapped.sections[2], swapped.sections[1]];
    expect(validateReminderEntryClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[0].label_zh = "总览";
    expect(validateReminderEntryClaim(relabel).ok).toBe(false);
    const hidden = good();
    hidden.sections[0].available = false;
    expect(validateReminderEntryClaim(hidden).ok).toBe(false);
    const opened = good();
    opened.sections[3].available = true;
    expect(validateReminderEntryClaim(opened).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateReminderEntryClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled/hidden empty, plan strict", () => {
    for (const bad of [null, 42, "x", []]) {
      expect(validateReminderEntryClaim(bad).ok).toBe(false);
    }
    const off = good();
    off.enabled = false;
    expect(reminderEntryLayout(off)).toEqual([]);
    expect(reminderEntrySummary(off)).toBe("");
    const hid = good();
    hid.show_reminders = false;
    expect(reminderEntryLayout(hid)).toEqual([]);
    expect(planCockpitReminderEntry({ tier: "mid", columns: 2 }).ok)
      .toBe(true);
    expect(planCockpitReminderEntry({ reducedMotion: true }).ok)
      .toBe(true);
    expect(planCockpitReminderEntry(
      { tier: "gold" } as never).ok).toBe(false);
    expect(planCockpitReminderEntry(
      { showReminders: "yes" } as never).ok).toBe(false);
    expect(planCockpitReminderEntry(
      { ["\u0442ier"]: "mid" } as never).ok).toBe(false);
    expect(planCockpitReminderEntry(null as never).ok).toBe(false);
  });
});
