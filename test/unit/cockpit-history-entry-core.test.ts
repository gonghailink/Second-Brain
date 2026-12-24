import { describe, expect, it } from "vitest";
import {
  currentHistoryEntryClaim,
  planCockpitHistoryEntry,
  historyEntryEnabledPct,
  historyEntryLayout,
  historyEntrySummary,
  validateHistoryEntryClaim,
} from "../../src/lib/cockpit-history-entry-core";

const clone = () => structuredClone(currentHistoryEntryClaim()) as any;

describe("cockpit-history-entry-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentHistoryEntryClaim();
    expect(validateHistoryEntryClaim(c).ok).toBe(true);
    expect(historyEntryLayout(c)).toEqual([["overview"]]);
    expect(historyEntryEnabledPct(c)).toBeNull();
    expect(historyEntrySummary(c)).toContain("暂无历史记录");
    expect(historyEntrySummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateHistoryEntryClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateHistoryEntryClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateHistoryEntryClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateHistoryEntryClaim(bad).ok).toBe(false);
    const w = clone(); w.search_window_days = 365;
    expect(validateHistoryEntryClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.search_window_days = 366;
    expect(validateHistoryEntryClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateHistoryEntryClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.visible_count = v;
      expect(validateHistoryEntryClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateHistoryEntryClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateHistoryEntryClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateHistoryEntryClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.visible_count = 1; c.history_count = 1;
    c.system_history_count = 1;
    c.sections[0].badge_count = 1;
    expect(validateHistoryEntryClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.history_active = true;
    expect(validateHistoryEntryClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: visible+hidden, system+team=history, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.visible_count = 2; c.hidden_count = 1;
    c.history_count = 9; c.system_history_count = 0;
    c.team_history_count = 0; c.sections[0].badge_count = 2;
    const v = validateHistoryEntryClaim(c);
    expect(v.defects).toContain("history-counts-mismatch");
    expect(v.defects).toContain("history-kind-counts-mismatch");
    const m = clone(); m.archived_history_count = 1;
    expect(validateHistoryEntryClaim(m).defects)
      .toContain("archived-history-exceeds-history");
    const d = clone(); d.max_history = 0;
    expect(validateHistoryEntryClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateHistoryEntryClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateHistoryEntryClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_history_opened", "delete_history_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "history_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateHistoryEntryClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "audit_trail_required", "history_immutable",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateHistoryEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateHistoryEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateHistoryEntryClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateHistoryEntryClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateHistoryEntryClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateHistoryEntryClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateHistoryEntryClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateHistoryEntryClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateHistoryEntryClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/history grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateHistoryEntryClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateHistoryEntryClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateHistoryEntryClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateHistoryEntryClaim(f).defects)
      .toContain("history-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateHistoryEntryClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateHistoryEntryClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(historyEntryLayout(c)).toEqual([]);
    expect(historyEntrySummary(c)).toBe("");
    const d = clone(); d.show_history = false;
    expect(historyEntryLayout(d)).toEqual([]);
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitHistoryEntry({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitHistoryEntry({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitHistoryEntry({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitHistoryEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
