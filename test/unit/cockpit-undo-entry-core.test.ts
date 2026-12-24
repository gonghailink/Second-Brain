import { describe, expect, it } from "vitest";
import {
  currentUndoEntryClaim,
  planCockpitUndoEntry,
  undoEntryEnabledPct,
  undoEntryLayout,
  undoEntrySummary,
  validateUndoEntryClaim,
} from "../../src/lib/cockpit-undo-entry-core";

const clone = () => structuredClone(currentUndoEntryClaim()) as any;

describe("cockpit-undo-entry-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentUndoEntryClaim();
    expect(validateUndoEntryClaim(c).ok).toBe(true);
    expect(undoEntryLayout(c)).toEqual([["overview"]]);
    expect(undoEntryEnabledPct(c)).toBeNull();
    expect(undoEntrySummary(c)).toContain("暂无可撤销操作");
    expect(undoEntrySummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateUndoEntryClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateUndoEntryClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateUndoEntryClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateUndoEntryClaim(bad).ok).toBe(false);
    const w = clone(); w.undo_window_minutes = 1440;
    expect(validateUndoEntryClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.undo_window_minutes = 1441;
    expect(validateUndoEntryClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateUndoEntryClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.undoable_count = v;
      expect(validateUndoEntryClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateUndoEntryClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateUndoEntryClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateUndoEntryClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.undoable_count = 1; c.action_count = 1;
    c.single_undo_count = 1;
    c.sections[0].badge_count = 1;
    expect(validateUndoEntryClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.undo_active = true;
    expect(validateUndoEntryClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: undoable+undone, single+batch=undone, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.undoable_count = 2; c.undone_count = 1;
    c.action_count = 9; c.single_undo_count = 0;
    c.batch_undo_count = 0; c.sections[0].badge_count = 2;
    const v = validateUndoEntryClaim(c);
    expect(v.defects).toContain("action-counts-mismatch");
    expect(v.defects).toContain("undo-kind-counts-mismatch");
    const m = clone(); m.expired_undo_count = 1;
    expect(validateUndoEntryClaim(m).defects)
      .toContain("expired-undo-exceeds-actions");
    const d = clone(); d.max_actions = 0;
    expect(validateUndoEntryClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateUndoEntryClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateUndoEntryClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "undo_all_opened", "redo_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "undo_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateUndoEntryClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateUndoEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateUndoEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateUndoEntryClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateUndoEntryClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateUndoEntryClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateUndoEntryClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateUndoEntryClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateUndoEntryClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateUndoEntryClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/history grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateUndoEntryClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateUndoEntryClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateUndoEntryClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateUndoEntryClaim(f).defects)
      .toContain("history-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateUndoEntryClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateUndoEntryClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(undoEntryLayout(c)).toEqual([]);
    expect(undoEntrySummary(c)).toBe("");
    const d = clone(); d.show_undo = false;
    expect(undoEntryLayout(d)).toEqual([]);
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitUndoEntry({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitUndoEntry({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitUndoEntry({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitUndoEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
