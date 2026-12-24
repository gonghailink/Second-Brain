import { describe, expect, it } from "vitest";
import {
  currentAckHistoryClaim,
  planCockpitAckHistory,
  ackHistoryEnabledPct,
  ackHistoryLayout,
  ackHistorySummary,
  validateAckHistoryClaim,
} from "../../src/lib/cockpit-ack-history-core";

const clone = () => structuredClone(currentAckHistoryClaim()) as any;

describe("cockpit-ack-history-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckHistoryClaim();
    expect(validateAckHistoryClaim(c).ok).toBe(true);
    expect(ackHistoryLayout(c)).toEqual([["overview"]]);
    expect(ackHistoryEnabledPct(c)).toBeNull();
    expect(ackHistorySummary(c)).toContain("暂无历史记录");
    expect(ackHistorySummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckHistoryClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckHistoryClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckHistoryClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckHistoryClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckHistoryClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckHistoryClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckHistoryClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.recorded_count = v;
      expect(validateAckHistoryClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckHistoryClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckHistoryClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckHistoryClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.recorded_count = 1; c.history_count = 1;
    c.system_history_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckHistoryClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.history_active = true;
    expect(validateAckHistoryClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.recorded_count = 2; c.pending_count = 1;
    c.history_count = 9; c.system_history_count = 0;
    c.team_history_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckHistoryClaim(c);
    expect(v.defects).toContain("history-counts-mismatch");
    expect(v.defects).toContain("history-kind-counts-mismatch");
    const m = clone(); m.archived_history_count = 1;
    expect(validateAckHistoryClaim(m).defects)
      .toContain("archived-history-exceeds-history");
    const d = clone(); d.max_history = 0;
    expect(validateAckHistoryClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckHistoryClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckHistoryClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_history_opened", "export_history_opened", "delete_history_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "history_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckHistoryClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "history_trail_required", "history_immutable", "commander_notification_required", "commander_ack_required", "history_reference_required", "history_required", "remind_before_escalation_required", "history_append_only_required", "history_pagination_required", "history_masked_preview_only", "history_retention_guardrail_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckHistoryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckHistoryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckHistoryClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckHistoryClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckHistoryClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckHistoryClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckHistoryClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckHistoryClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckHistoryClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckHistoryClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckHistoryClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckHistoryClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckHistoryClaim(f).defects)
      .toContain("history-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckHistoryClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckHistoryClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackHistoryLayout(c)).toEqual([]);
    expect(ackHistorySummary(c)).toBe("");
    const d = clone(); d.show_history = false;
    expect(ackHistoryLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckHistoryClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckHistoryClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckHistoryClaim(e).ok).toBe(false);
    expect(ackHistorySummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackHistorySummary(c)).toContain("历史只追加不改删");
    expect(ackHistorySummary(c)).toContain("历史分页查看");
    expect(ackHistorySummary(c)).toContain("仅掩码预览");
    expect(ackHistorySummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.history_append_only_required = false;
    expect(validateAckHistoryClaim(f).defects)
      .toContain("history-append-only-required-denied");
    const g = clone(); g.history_pagination_required = false;
    expect(validateAckHistoryClaim(g).defects)
      .toContain("history-pagination-required-denied");
    const h = clone(); h.history_masked_preview_only = false;
    expect(validateAckHistoryClaim(h).defects)
      .toContain("history-masked-preview-only-denied");
    const i = clone(); i.history_retention_guardrail_required = false;
    expect(validateAckHistoryClaim(i).defects)
      .toContain("history-retention-guardrail-required-denied");
    const j = clone(); j.edit_history_opened = true;
    expect(validateAckHistoryClaim(j).defects)
      .toContain("edit-history-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckHistory({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckHistory({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckHistory({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckHistory({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
