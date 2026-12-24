import { describe, expect, it } from "vitest";
import {
  currentInboxEntryClaim,
  inboxEntryEnabledPct,
  inboxEntryLayout,
  inboxEntrySummary,
  planCockpitInboxEntry,
  validateInboxEntryClaim,
} from "../../src/lib/cockpit-inbox-entry-core";

const good = () => structuredClone(currentInboxEntryClaim());
const asRec = (c: unknown) => c as Record<string, unknown>;

describe("cockpit-inbox-entry-core strict validation", () => {
  it("current claim passes, usable-only layout, summary, null pct", () => {
    expect(validateInboxEntryClaim(good()).ok).toBe(true);
    expect(inboxEntryLayout(good())).toEqual([["overview"]]);
    expect(inboxEntrySummary(good())).toContain("free档");
    expect(inboxEntrySummary(good())).toContain("暂无消息");
    expect(inboxEntrySummary(good())).toContain("保留期90天");
    expect(inboxEntrySummary(good())).toContain("外部发送未开通");
    expect(inboxEntryEnabledPct(good())).toBeNull();
  });

  it("boundary columns/badge/tiers/cycles/thresholds pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.tier = tier;
      expect(validateInboxEntryClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateInboxEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.columns = 4; c.period_days = 366; c.days_remaining = 366;
    c.warning_threshold_pct = 50; c.critical_threshold_pct = 100;
    c.retention_days = 365; c.max_messages = 9999;
    c.sections[1].available = true; c.sections[2].available = true; c.sections[0].badge_count = 999;
    expect(validateInboxEntryClaim(c).ok).toBe(true);
    expect(inboxEntryLayout(c)).toEqual([["overview", "all", "unread"]]);
  });

  it("out-of-range and fake numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN,
      Number.POSITIVE_INFINITY, "2", true]) {
      const c = good(); asRec(c).columns = bad;
      expect(validateInboxEntryClaim(c).ok).toBe(false);
    }
    for (const [k, bad] of [
      ["read_message_count", 10000], ["unread_message_count", -1],
      ["retention_days", 366], ["message_count", -1],
      ["system_message_count", 1.5], ["team_message_count", "1"],
      ["max_messages", 0], ["max_messages", 10000],
      ["period_days", 0], ["days_remaining", -1],
      ["warning_threshold_pct", 49], ["critical_threshold_pct", 101],
    ] as const) {
      const c = good(); asRec(c)[k] = bad;
      expect(validateInboxEntryClaim(c).ok).toBe(false);
    }
    const c = good(); asRec(c.sections[0]).badge_count = 1000;
    expect(validateInboxEntryClaim(c).ok).toBe(false);
  });

  it("counts before creation and inbox active rejected", () => {
    for (const k of ["read_message_count", "unread_message_count",
      "message_count", "system_message_count",
      "team_message_count"] as const) {
      const c = good(); c[k] = 1;
      expect(validateInboxEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    c.inbox_active = true; c.unread_message_count = 1;
    c.message_count = 1; c.system_message_count = 1;
    expect(validateInboxEntryClaim(c).ok).toBe(false);
  });

  it("message count arithmetic enforced", () => {
    const bad = good();
    bad.inbox_active = true; bad.unread_message_count = 0;
    bad.read_message_count = 1; bad.message_count = 3;
    bad.system_message_count = 1; bad.team_message_count = 1;
    const v = validateInboxEntryClaim(bad);
    expect(v.defects).toContain("message-counts-mismatch");
    expect(v.defects).toContain("message-kind-counts-mismatch");
    const over = good();
    over.max_messages = 3; over.message_count = 4; over.read_message_count = 4;
    over.system_message_count = 4;
    expect(validateInboxEntryClaim(over).defects)
      .toContain("messages-exceed-max");
    const en = good();
    en.unread_message_count = 2; en.message_count = 1;
    en.system_message_count = 1; en.team_message_count = 1;
    expect(validateInboxEntryClaim(en).defects)
      .toContain("unread-exceeds-messages");
  });

  it("period/threshold/inactive arithmetic enforced", () => {
    const c = good(); c.days_remaining = 31;
    expect(validateInboxEntryClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const w = good(); w.warning_threshold_pct = 95;
    expect(validateInboxEntryClaim(w).defects)
      .toContain("warning-not-below-critical");
    const i = good(); i.read_message_count = 1;
    expect(validateInboxEntryClaim(i).defects)
      .toContain("message-counts-without-active");
  });

  it("non-boolean and unknown tier/cycle rejected", () => {
    for (const k of ["enabled", "show_inbox", "inbox_active"]) {
      const c = good(); asRec(c)[k] = "true";
      expect(validateInboxEntryClaim(c).ok).toBe(false);
    }
    const t = good(); t.tier = "FREE";
    expect(validateInboxEntryClaim(t).ok).toBe(false);
    const y = good(); y.billing_cycle = "yearly";
    expect(validateInboxEntryClaim(y).ok).toBe(false);
  });

  it("pinned lifecycle and delivery flags enforced", () => {
    for (const k of ["configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace"] as const) {
      const c = good(); asRec(c)[k] = false;
      expect(validateInboxEntryClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "warehouse_created",
      "immediate_downgrade", "delete_on_over_limit",
      "overage_billing_opened", "auto_charge",
      "inbox_delivery_opened", "email_sending_opened",
      "sms_sending_opened", "push_sending_opened"] as const) {
      const c = good(); asRec(c)[k] = true;
      expect(validateInboxEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = good(); asRec(c)[k] = true;
      expect(validateInboxEntryClaim(c).ok).toBe(false);
    }
    const c = good(); asRec(c).price = 1;
    expect(validateInboxEntryClaim(c).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const miss = good(); delete asRec(miss).tier;
    expect(validateInboxEntryClaim(miss).ok).toBe(false);
    const extra = good(); asRec(extra).extra_key = 1;
    expect(validateInboxEntryClaim(extra).ok).toBe(false);
    // Cyrillic т in accepted, ԁ in enabled, zero-width, fullwidth
    for (const k of ["accep\u0442ed", "enable\u0501",
      "ena\u200bbled", "\uFF45nabled"]) {
      const c = good(); asRec(c)[k] = false;
      expect(validateInboxEntryClaim(c).ok).toBe(false);
    }
    const sym = good();
    (sym as unknown as Record<symbol, unknown>)[Symbol("x")] = 1;
    expect(validateInboxEntryClaim(sym).ok).toBe(false);
    const entry = good();
    asRec(entry.sections[0])["available\u200b"] = true;
    expect(validateInboxEntryClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview/unread/history pinned", () => {
    const swap = good();
    [swap.sections[0], swap.sections[1]] =
      [swap.sections[1], swap.sections[0]];
    expect(validateInboxEntryClaim(swap).ok).toBe(false);
    const label = good(); label.sections[1].label_zh = "站内横幅";
    expect(validateInboxEntryClaim(label).ok).toBe(false);
    const hidden = good(); hidden.sections[0].available = false;
    expect(validateInboxEntryClaim(hidden).defects)
      .toContain("overview-entry-hidden");
    const unread = good(); unread.sections[2].available = true;
    expect(validateInboxEntryClaim(unread).ok).toBe(true);
    const hist = good(); hist.sections[3].available = true;
    expect(validateInboxEntryClaim(hist).defects)
      .toContain("history-entry-opened-claimed");
    const few = good(); few.sections = few.sections.slice(0, 3);
    expect(validateInboxEntryClaim(few).ok).toBe(false);
  });

  it("non-object fail-closed, disabled/hidden empty, plan strict", () => {
    for (const bad of [null, 1, "x", []]) {
      expect(validateInboxEntryClaim(bad).ok).toBe(false);
      expect(inboxEntryLayout(bad)).toEqual([]);
      expect(inboxEntrySummary(bad)).toBe("");
      expect(inboxEntryEnabledPct(bad)).toBeNull();
    }
    const off = good(); off.enabled = false;
    expect(inboxEntryLayout(off)).toEqual([]);
    expect(inboxEntrySummary(off)).toBe("");
    const hid = good(); hid.show_inbox = false;
    expect(inboxEntryLayout(hid)).toEqual([]);
    const plan = planCockpitInboxEntry(
      { tier: "entry", billingCycle: "annual", columns: 2 });
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.price).toBeNull();
      expect(plan.summary_zh).toContain("entry档");
    }
    expect(planCockpitInboxEntry(
      { tier: "bogus" } as never).ok).toBe(false);
    expect(planCockpitInboxEntry(
      { showInbox: "yes" } as never).ok).toBe(false);
    expect(planCockpitInboxEntry(
      { "showInap\u0440": true } as never).ok).toBe(false);
    const rm = planCockpitInboxEntry({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
