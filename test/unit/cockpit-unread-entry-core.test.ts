import { describe, expect, it } from "vitest";
import {
  currentUnreadEntryClaim,
  planCockpitUnreadEntry,
  unreadEntryEnabledPct,
  unreadEntryLayout,
  unreadEntrySummary,
  validateUnreadEntryClaim,
} from "../../src/lib/cockpit-unread-entry-core";

const clone = () => structuredClone(currentUnreadEntryClaim()) as any;

describe("cockpit-unread-entry-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentUnreadEntryClaim();
    expect(validateUnreadEntryClaim(c).ok).toBe(true);
    expect(unreadEntryLayout(c)).toEqual([["overview"]]);
    expect(unreadEntryEnabledPct(c)).toBeNull();
    expect(unreadEntrySummary(c)).toContain("暂无未读消息");
    expect(unreadEntrySummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateUnreadEntryClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateUnreadEntryClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateUnreadEntryClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateUnreadEntryClaim(bad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateUnreadEntryClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.unread_message_count = v;
      expect(validateUnreadEntryClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateUnreadEntryClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateUnreadEntryClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateUnreadEntryClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.unread_message_count = 1; c.message_count = 1;
    c.system_unread_count = 1;
    c.sections[0].badge_count = 1;
    expect(validateUnreadEntryClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.unread_active = true;
    expect(validateUnreadEntryClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: unread+read, system+team, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.unread_message_count = 2; c.read_message_count = 1;
    c.message_count = 9; c.system_unread_count = 1;
    c.team_unread_count = 0; c.sections[0].badge_count = 2;
    const v = validateUnreadEntryClaim(c);
    expect(v.defects).toContain("message-counts-mismatch");
    expect(v.defects).toContain("unread-kind-counts-mismatch");
    const d = clone(); d.max_messages = 0;
    expect(validateUnreadEntryClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateUnreadEntryClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateUnreadEntryClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "unread_delivery_opened", "mark_all_read_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateUnreadEntryClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateUnreadEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateUnreadEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateUnreadEntryClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateUnreadEntryClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateUnreadEntryClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateUnreadEntryClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateUnreadEntryClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateUnreadEntryClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateUnreadEntryClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/history grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateUnreadEntryClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateUnreadEntryClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateUnreadEntryClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateUnreadEntryClaim(f).defects)
      .toContain("history-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateUnreadEntryClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateUnreadEntryClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(unreadEntryLayout(c)).toEqual([]);
    expect(unreadEntrySummary(c)).toBe("");
    const d = clone(); d.show_unread = false;
    expect(unreadEntryLayout(d)).toEqual([]);
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitUnreadEntry({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitUnreadEntry({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitUnreadEntry({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitUnreadEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
