import { describe, expect, it } from "vitest";
import {
  currentAckRecoveryClaim,
  planCockpitAckRecovery,
  ackRecoveryEnabledPct,
  ackRecoveryLayout,
  ackRecoverySummary,
  validateAckRecoveryClaim,
} from "../../src/lib/cockpit-ack-recovery-core";

const clone = () => structuredClone(currentAckRecoveryClaim()) as any;

describe("cockpit-ack-recovery-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckRecoveryClaim();
    expect(validateAckRecoveryClaim(c).ok).toBe(true);
    expect(ackRecoveryLayout(c)).toEqual([["overview"]]);
    expect(ackRecoveryEnabledPct(c)).toBeNull();
    expect(ackRecoverySummary(c)).toContain("暂无恢复记录");
    expect(ackRecoverySummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckRecoveryClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckRecoveryClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckRecoveryClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckRecoveryClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckRecoveryClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckRecoveryClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckRecoveryClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.recovered_count = v;
      expect(validateAckRecoveryClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckRecoveryClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckRecoveryClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckRecoveryClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.recovered_count = 1; c.recovery_count = 1;
    c.system_recovery_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckRecoveryClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.recovery_active = true;
    expect(validateAckRecoveryClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.recovered_count = 2; c.pending_count = 1;
    c.recovery_count = 9; c.system_recovery_count = 0;
    c.team_recovery_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckRecoveryClaim(c);
    expect(v.defects).toContain("recovery-counts-mismatch");
    expect(v.defects).toContain("recovery-kind-counts-mismatch");
    const m = clone(); m.archived_recovery_count = 1;
    expect(validateAckRecoveryClaim(m).defects)
      .toContain("archived-recovery-exceeds-recovery");
    const d = clone(); d.max_recovery = 0;
    expect(validateAckRecoveryClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckRecoveryClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckRecoveryClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_recovery_opened", "export_recovery_opened", "delete_recovery_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "recovery_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckRecoveryClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "recovery_trail_required", "recovery_immutable", "commander_notification_required", "commander_ack_required", "recovery_reference_required", "recovery_required", "remind_before_escalation_required", "recovery_duration_recorded_required", "recovery_stop_knocking_required", "recovery_clear_stall_required", "recovery_merged_into_routine_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckRecoveryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckRecoveryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckRecoveryClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckRecoveryClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckRecoveryClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckRecoveryClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckRecoveryClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckRecoveryClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckRecoveryClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckRecoveryClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckRecoveryClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckRecoveryClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckRecoveryClaim(f).defects)
      .toContain("recovery-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckRecoveryClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckRecoveryClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackRecoveryLayout(c)).toEqual([]);
    expect(ackRecoverySummary(c)).toBe("");
    const d = clone(); d.show_recovery = false;
    expect(ackRecoveryLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckRecoveryClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckRecoveryClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckRecoveryClaim(e).ok).toBe(false);
    expect(ackRecoverySummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackRecoverySummary(c)).toContain("恢复后停敲不再连敲");
    expect(ackRecoverySummary(c)).toContain("恢复合并下一封例行信");
    const f = clone(); f.recovery_duration_recorded_required = false;
    expect(validateAckRecoveryClaim(f).defects)
      .toContain("recovery-duration-recorded-required-denied");
    const g = clone(); g.recovery_stop_knocking_required = false;
    expect(validateAckRecoveryClaim(g).defects)
      .toContain("recovery-stop-knocking-required-denied");
    const h = clone(); h.recovery_clear_stall_required = false;
    expect(validateAckRecoveryClaim(h).defects)
      .toContain("recovery-clear-stall-required-denied");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckRecovery({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckRecovery({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckRecovery({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckRecovery({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
