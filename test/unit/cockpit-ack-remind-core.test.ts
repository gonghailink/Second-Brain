import { describe, expect, it } from "vitest";
import {
  currentAckRemindClaim,
  planCockpitAckRemind,
  ackRemindEnabledPct,
  ackRemindLayout,
  ackRemindSummary,
  validateAckRemindClaim,
} from "../../src/lib/cockpit-ack-remind-core";

const clone = () => structuredClone(currentAckRemindClaim()) as any;

describe("cockpit-ack-remind-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckRemindClaim();
    expect(validateAckRemindClaim(c).ok).toBe(true);
    expect(ackRemindLayout(c)).toEqual([["overview"]]);
    expect(ackRemindEnabledPct(c)).toBeNull();
    expect(ackRemindSummary(c)).toContain("暂无提醒记录");
    expect(ackRemindSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckRemindClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckRemindClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckRemindClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckRemindClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckRemindClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckRemindClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckRemindClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.reminded_count = v;
      expect(validateAckRemindClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckRemindClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckRemindClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckRemindClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.reminded_count = 1; c.remind_count = 1;
    c.system_remind_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckRemindClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.remind_active = true;
    expect(validateAckRemindClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.reminded_count = 2; c.pending_count = 1;
    c.remind_count = 9; c.system_remind_count = 0;
    c.team_remind_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckRemindClaim(c);
    expect(v.defects).toContain("remind-counts-mismatch");
    expect(v.defects).toContain("remind-kind-counts-mismatch");
    const m = clone(); m.archived_remind_count = 1;
    expect(validateAckRemindClaim(m).defects)
      .toContain("archived-remind-exceeds-remind");
    const d = clone(); d.max_remind = 0;
    expect(validateAckRemindClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckRemindClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckRemindClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_remind_opened", "export_remind_opened", "delete_remind_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "remind_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckRemindClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "remind_trail_required", "remind_immutable", "commander_notification_required", "commander_ack_required", "remind_reference_required", "remind_escalation_required", "remind_before_escalation_required", "remind_once_per_stall_required", "recovery_merged_into_routine_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckRemindClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckRemindClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckRemindClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckRemindClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckRemindClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckRemindClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckRemindClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckRemindClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckRemindClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckRemindClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckRemindClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckRemindClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckRemindClaim(f).defects)
      .toContain("remind-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckRemindClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckRemindClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackRemindLayout(c)).toEqual([]);
    expect(ackRemindSummary(c)).toBe("");
    const d = clone(); d.show_remind = false;
    expect(ackRemindLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckRemindClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckRemindClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckRemindClaim(e).ok).toBe(false);
    expect(ackRemindSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackRemindSummary(c)).toContain("同一停摆只提醒一次不连敲");
    expect(ackRemindSummary(c)).toContain("恢复合并下一封例行信");
    const f = clone(); f.remind_once_per_stall_required = false;
    expect(validateAckRemindClaim(f).defects)
      .toContain("remind-once-per-stall-required-denied");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckRemind({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckRemind({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckRemind({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckRemind({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
