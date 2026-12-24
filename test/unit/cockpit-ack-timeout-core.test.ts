import { describe, expect, it } from "vitest";
import {
  currentAckTimeoutClaim,
  planCockpitAckTimeout,
  ackTimeoutEnabledPct,
  ackTimeoutLayout,
  ackTimeoutSummary,
  validateAckTimeoutClaim,
} from "../../src/lib/cockpit-ack-timeout-core";

const clone = () => structuredClone(currentAckTimeoutClaim()) as any;

describe("cockpit-ack-timeout-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckTimeoutClaim();
    expect(validateAckTimeoutClaim(c).ok).toBe(true);
    expect(ackTimeoutLayout(c)).toEqual([["overview"]]);
    expect(ackTimeoutEnabledPct(c)).toBeNull();
    expect(ackTimeoutSummary(c)).toContain("暂无超时记录");
    expect(ackTimeoutSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckTimeoutClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckTimeoutClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckTimeoutClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckTimeoutClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckTimeoutClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckTimeoutClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckTimeoutClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.timed_out_count = v;
      expect(validateAckTimeoutClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckTimeoutClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckTimeoutClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckTimeoutClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.timed_out_count = 1; c.timeout_count = 1;
    c.system_timeout_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckTimeoutClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.timeout_active = true;
    expect(validateAckTimeoutClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.timed_out_count = 2; c.pending_count = 1;
    c.timeout_count = 9; c.system_timeout_count = 0;
    c.team_timeout_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckTimeoutClaim(c);
    expect(v.defects).toContain("timeout-counts-mismatch");
    expect(v.defects).toContain("timeout-kind-counts-mismatch");
    const m = clone(); m.archived_timeout_count = 1;
    expect(validateAckTimeoutClaim(m).defects)
      .toContain("archived-timeout-exceeds-timeout");
    const d = clone(); d.max_timeout = 0;
    expect(validateAckTimeoutClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckTimeoutClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckTimeoutClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_timeout_opened", "export_timeout_opened", "delete_timeout_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "timeout_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckTimeoutClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "timeout_trail_required", "timeout_immutable", "commander_notification_required", "commander_ack_required", "timeout_reference_required", "timeout_escalation_required", "remind_before_escalation_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckTimeoutClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckTimeoutClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckTimeoutClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckTimeoutClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckTimeoutClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckTimeoutClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckTimeoutClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckTimeoutClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckTimeoutClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckTimeoutClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckTimeoutClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckTimeoutClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckTimeoutClaim(f).defects)
      .toContain("timeout-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckTimeoutClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckTimeoutClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackTimeoutLayout(c)).toEqual([]);
    expect(ackTimeoutSummary(c)).toBe("");
    const d = clone(); d.show_timeout = false;
    expect(ackTimeoutLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckTimeoutClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckTimeoutClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckTimeoutClaim(e).ok).toBe(false);
    expect(ackTimeoutSummary(c)).toContain("1分钟提醒5分钟升级");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckTimeout({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckTimeout({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckTimeout({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckTimeout({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
