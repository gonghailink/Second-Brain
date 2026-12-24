import { describe, expect, it } from "vitest";
import {
  currentAnomalyEntryClaim,
  planCockpitAnomalyEntry,
  anomalyEntryEnabledPct,
  anomalyEntryLayout,
  anomalyEntrySummary,
  validateAnomalyEntryClaim,
} from "../../src/lib/cockpit-anomaly-entry-core";

const clone = () => structuredClone(currentAnomalyEntryClaim()) as any;

describe("cockpit-anomaly-entry-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAnomalyEntryClaim();
    expect(validateAnomalyEntryClaim(c).ok).toBe(true);
    expect(anomalyEntryLayout(c)).toEqual([["overview"]]);
    expect(anomalyEntryEnabledPct(c)).toBeNull();
    expect(anomalyEntrySummary(c)).toContain("暂无异常记录");
    expect(anomalyEntrySummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAnomalyEntryClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAnomalyEntryClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAnomalyEntryClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAnomalyEntryClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAnomalyEntryClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAnomalyEntryClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAnomalyEntryClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.resolved_count = v;
      expect(validateAnomalyEntryClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAnomalyEntryClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAnomalyEntryClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAnomalyEntryClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.resolved_count = 1; c.anomaly_count = 1;
    c.system_anomaly_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAnomalyEntryClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.anomaly_active = true;
    expect(validateAnomalyEntryClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=anomaly, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.resolved_count = 2; c.pending_count = 1;
    c.anomaly_count = 9; c.system_anomaly_count = 0;
    c.team_anomaly_count = 0; c.sections[0].badge_count = 1;
    const v = validateAnomalyEntryClaim(c);
    expect(v.defects).toContain("anomaly-counts-mismatch");
    expect(v.defects).toContain("anomaly-kind-counts-mismatch");
    const m = clone(); m.archived_anomaly_count = 1;
    expect(validateAnomalyEntryClaim(m).defects)
      .toContain("archived-anomaly-exceeds-anomaly");
    const d = clone(); d.max_anomaly = 0;
    expect(validateAnomalyEntryClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAnomalyEntryClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAnomalyEntryClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_anomaly_opened", "export_anomaly_opened", "delete_anomaly_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "anomaly_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAnomalyEntryClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "anomaly_trail_required", "anomaly_immutable", "escalation_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAnomalyEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAnomalyEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAnomalyEntryClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAnomalyEntryClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAnomalyEntryClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAnomalyEntryClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAnomalyEntryClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAnomalyEntryClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAnomalyEntryClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/anomaly grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAnomalyEntryClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAnomalyEntryClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAnomalyEntryClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAnomalyEntryClaim(f).defects)
      .toContain("anomaly-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAnomalyEntryClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAnomalyEntryClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(anomalyEntryLayout(c)).toEqual([]);
    expect(anomalyEntrySummary(c)).toBe("");
    const d = clone(); d.show_anomaly = false;
    expect(anomalyEntryLayout(d)).toEqual([]);
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAnomalyEntry({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAnomalyEntry({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAnomalyEntry({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAnomalyEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
