import { describe, expect, it } from "vitest";
import {
  currentAckEscalateClaim,
  planCockpitAckEscalate,
  ackEscalateEnabledPct,
  ackEscalateLayout,
  ackEscalateSummary,
  validateAckEscalateClaim,
} from "../../src/lib/cockpit-ack-escalate-core";

const clone = () => structuredClone(currentAckEscalateClaim()) as any;

describe("cockpit-ack-escalate-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckEscalateClaim();
    expect(validateAckEscalateClaim(c).ok).toBe(true);
    expect(ackEscalateLayout(c)).toEqual([["overview"]]);
    expect(ackEscalateEnabledPct(c)).toBeNull();
    expect(ackEscalateSummary(c)).toContain("暂无升级记录");
    expect(ackEscalateSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckEscalateClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckEscalateClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckEscalateClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckEscalateClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckEscalateClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckEscalateClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckEscalateClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.escalated_count = v;
      expect(validateAckEscalateClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckEscalateClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckEscalateClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckEscalateClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.escalated_count = 1; c.escalate_count = 1;
    c.system_escalate_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckEscalateClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.escalate_active = true;
    expect(validateAckEscalateClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.escalated_count = 2; c.pending_count = 1;
    c.escalate_count = 9; c.system_escalate_count = 0;
    c.team_escalate_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckEscalateClaim(c);
    expect(v.defects).toContain("escalate-counts-mismatch");
    expect(v.defects).toContain("escalate-kind-counts-mismatch");
    const m = clone(); m.archived_escalate_count = 1;
    expect(validateAckEscalateClaim(m).defects)
      .toContain("archived-escalate-exceeds-escalate");
    const d = clone(); d.max_escalate = 0;
    expect(validateAckEscalateClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckEscalateClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckEscalateClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_escalate_opened", "export_escalate_opened", "delete_escalate_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "escalate_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckEscalateClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "escalate_trail_required", "escalate_immutable", "commander_notification_required", "commander_ack_required", "escalate_reference_required", "escalation_required", "remind_before_escalation_required", "escalate_once_per_stall_required", "escalate_cap_two_letters_required", "escalate_report_commander_side_required", "recovery_merged_into_routine_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckEscalateClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckEscalateClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckEscalateClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckEscalateClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckEscalateClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckEscalateClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckEscalateClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckEscalateClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckEscalateClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckEscalateClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckEscalateClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckEscalateClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckEscalateClaim(f).defects)
      .toContain("escalate-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckEscalateClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckEscalateClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackEscalateLayout(c)).toEqual([]);
    expect(ackEscalateSummary(c)).toBe("");
    const d = clone(); d.show_escalate = false;
    expect(ackEscalateLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckEscalateClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckEscalateClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckEscalateClaim(e).ok).toBe(false);
    expect(ackEscalateSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackEscalateSummary(c)).toContain("同一停摆只升级一次封顶不连敲");
    expect(ackEscalateSummary(c)).toContain("恢复合并下一封例行信");
    const f = clone(); f.escalate_once_per_stall_required = false;
    expect(validateAckEscalateClaim(f).defects)
      .toContain("escalate-once-per-stall-required-denied");
    const g = clone(); g.escalate_cap_two_letters_required = false;
    expect(validateAckEscalateClaim(g).defects)
      .toContain("escalate-cap-two-letters-required-denied");
    const h = clone(); h.escalate_report_commander_side_required = false;
    expect(validateAckEscalateClaim(h).defects)
      .toContain("escalate-report-commander-side-required-denied");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckEscalate({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckEscalate({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckEscalate({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckEscalate({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
