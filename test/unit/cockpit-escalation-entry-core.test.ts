import { describe, expect, it } from "vitest";
import {
  currentEscalationEntryClaim,
  planCockpitEscalationEntry,
  escalationEntryEnabledPct,
  escalationEntryLayout,
  escalationEntrySummary,
  validateEscalationEntryClaim,
} from "../../src/lib/cockpit-escalation-entry-core";

const clone = () => structuredClone(currentEscalationEntryClaim()) as any;

describe("cockpit-escalation-entry-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentEscalationEntryClaim();
    expect(validateEscalationEntryClaim(c).ok).toBe(true);
    expect(escalationEntryLayout(c)).toEqual([["overview"]]);
    expect(escalationEntryEnabledPct(c)).toBeNull();
    expect(escalationEntrySummary(c)).toContain("暂无升级记录");
    expect(escalationEntrySummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateEscalationEntryClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateEscalationEntryClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateEscalationEntryClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateEscalationEntryClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateEscalationEntryClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateEscalationEntryClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateEscalationEntryClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.escalated_count = v;
      expect(validateEscalationEntryClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateEscalationEntryClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateEscalationEntryClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateEscalationEntryClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.escalated_count = 1; c.escalation_count = 1;
    c.system_escalation_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateEscalationEntryClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.escalation_active = true;
    expect(validateEscalationEntryClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=escalation, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.escalated_count = 2; c.pending_count = 1;
    c.escalation_count = 9; c.system_escalation_count = 0;
    c.team_escalation_count = 0; c.sections[0].badge_count = 1;
    const v = validateEscalationEntryClaim(c);
    expect(v.defects).toContain("escalation-counts-mismatch");
    expect(v.defects).toContain("escalation-kind-counts-mismatch");
    const m = clone(); m.archived_escalation_count = 1;
    expect(validateEscalationEntryClaim(m).defects)
      .toContain("archived-escalation-exceeds-escalation");
    const d = clone(); d.max_escalation = 0;
    expect(validateEscalationEntryClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateEscalationEntryClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateEscalationEntryClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_escalation_opened", "export_escalation_opened", "delete_escalation_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "escalation_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateEscalationEntryClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "escalation_trail_required", "escalation_immutable", "commander_notification_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateEscalationEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateEscalationEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateEscalationEntryClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateEscalationEntryClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateEscalationEntryClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateEscalationEntryClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateEscalationEntryClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateEscalationEntryClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateEscalationEntryClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/escalation grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateEscalationEntryClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateEscalationEntryClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateEscalationEntryClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateEscalationEntryClaim(f).defects)
      .toContain("escalation-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateEscalationEntryClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateEscalationEntryClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(escalationEntryLayout(c)).toEqual([]);
    expect(escalationEntrySummary(c)).toBe("");
    const d = clone(); d.show_escalation = false;
    expect(escalationEntryLayout(d)).toEqual([]);
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitEscalationEntry({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitEscalationEntry({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitEscalationEntry({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitEscalationEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
