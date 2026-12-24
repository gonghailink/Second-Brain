import { describe, expect, it } from "vitest";
import {
  currentRedoEntryClaim,
  planCockpitRedoEntry,
  redoEntryEnabledPct,
  redoEntryLayout,
  redoEntrySummary,
  validateRedoEntryClaim,
} from "../../src/lib/cockpit-redo-entry-core";

const clone = () => structuredClone(currentRedoEntryClaim()) as any;

describe("cockpit-redo-entry-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentRedoEntryClaim();
    expect(validateRedoEntryClaim(c).ok).toBe(true);
    expect(redoEntryLayout(c)).toEqual([["overview"]]);
    expect(redoEntryEnabledPct(c)).toBeNull();
    expect(redoEntrySummary(c)).toContain("暂无可重做操作");
    expect(redoEntrySummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateRedoEntryClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateRedoEntryClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateRedoEntryClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateRedoEntryClaim(bad).ok).toBe(false);
    const w = clone(); w.redo_window_minutes = 1440;
    expect(validateRedoEntryClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.redo_window_minutes = 1441;
    expect(validateRedoEntryClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateRedoEntryClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.redoable_count = v;
      expect(validateRedoEntryClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateRedoEntryClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateRedoEntryClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateRedoEntryClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.redoable_count = 1; c.action_count = 1;
    c.single_redo_count = 1;
    c.sections[0].badge_count = 1;
    expect(validateRedoEntryClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.redo_active = true;
    expect(validateRedoEntryClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: undoable+undone, single+batch=undone, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.redoable_count = 2; c.redone_count = 1;
    c.action_count = 9; c.single_redo_count = 0;
    c.batch_redo_count = 0; c.sections[0].badge_count = 2;
    const v = validateRedoEntryClaim(c);
    expect(v.defects).toContain("action-counts-mismatch");
    expect(v.defects).toContain("redo-kind-counts-mismatch");
    const m = clone(); m.expired_redo_count = 1;
    expect(validateRedoEntryClaim(m).defects)
      .toContain("expired-redo-exceeds-actions");
    const d = clone(); d.max_actions = 0;
    expect(validateRedoEntryClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateRedoEntryClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateRedoEntryClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "redo_all_opened", "undo_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "redo_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateRedoEntryClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "requires_prior_undo", "new_action_clears_redo",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateRedoEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRedoEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateRedoEntryClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateRedoEntryClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateRedoEntryClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateRedoEntryClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateRedoEntryClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateRedoEntryClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateRedoEntryClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/history grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateRedoEntryClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateRedoEntryClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateRedoEntryClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateRedoEntryClaim(f).defects)
      .toContain("history-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateRedoEntryClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateRedoEntryClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(redoEntryLayout(c)).toEqual([]);
    expect(redoEntrySummary(c)).toBe("");
    const d = clone(); d.show_redo = false;
    expect(redoEntryLayout(d)).toEqual([]);
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitRedoEntry({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitRedoEntry({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitRedoEntry({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitRedoEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
