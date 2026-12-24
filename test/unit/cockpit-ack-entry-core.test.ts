import { describe, expect, it } from "vitest";
import {
  currentAckEntryClaim,
  planCockpitAckEntry,
  ackEntryEnabledPct,
  ackEntryLayout,
  ackEntrySummary,
  validateAckEntryClaim,
} from "../../src/lib/cockpit-ack-entry-core";

const clone = () => structuredClone(currentAckEntryClaim()) as any;

describe("cockpit-ack-entry-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckEntryClaim();
    expect(validateAckEntryClaim(c).ok).toBe(true);
    expect(ackEntryLayout(c)).toEqual([["overview"]]);
    expect(ackEntryEnabledPct(c)).toBeNull();
    expect(ackEntrySummary(c)).toContain("暂无回执记录");
    expect(ackEntrySummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckEntryClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckEntryClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckEntryClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckEntryClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckEntryClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckEntryClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckEntryClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.acked_count = v;
      expect(validateAckEntryClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckEntryClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckEntryClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckEntryClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.acked_count = 1; c.ack_count = 1;
    c.system_ack_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckEntryClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.ack_active = true;
    expect(validateAckEntryClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.acked_count = 2; c.pending_count = 1;
    c.ack_count = 9; c.system_ack_count = 0;
    c.team_ack_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckEntryClaim(c);
    expect(v.defects).toContain("ack-counts-mismatch");
    expect(v.defects).toContain("ack-kind-counts-mismatch");
    const m = clone(); m.archived_ack_count = 1;
    expect(validateAckEntryClaim(m).defects)
      .toContain("archived-ack-exceeds-ack");
    const d = clone(); d.max_ack = 0;
    expect(validateAckEntryClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckEntryClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckEntryClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_ack_opened", "export_ack_opened", "delete_ack_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "ack_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckEntryClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "ack_trail_required", "ack_immutable", "commander_notification_required", "commander_ack_required", "ack_reference_required", "ack_timeout_escalation_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckEntryClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckEntryClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckEntryClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckEntryClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckEntryClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckEntryClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckEntryClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckEntryClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckEntryClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckEntryClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckEntryClaim(f).defects)
      .toContain("ack-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckEntryClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckEntryClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackEntryLayout(c)).toEqual([]);
    expect(ackEntrySummary(c)).toBe("");
    const d = clone(); d.show_ack = false;
    expect(ackEntryLayout(d)).toEqual([]);
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckEntry({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckEntry({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckEntry({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
