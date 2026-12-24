import { describe, expect, it } from "vitest";
import {
  currentCycleChangeClaim,
  cycleChangeLayout,
  cycleChangeSummary,
  planCockpitCycleChange,
  validateCycleChangeClaim,
} from "../../src/lib/cockpit-cycle-change-core";

const clone = () => structuredClone(currentCycleChangeClaim()) as any;

describe("cockpit cycle change core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentCycleChangeClaim();
    expect(validateCycleChangeClaim(c).ok).toBe(true);
    expect(cycleChangeLayout(c)).toEqual([["cycle-overview", "cycle-target"]]);
    expect(cycleChangeSummary(c)).toContain("暂无换周期记录");
    expect(cycleChangeSummary(c)).toContain("换周期未开通");
  });
  it("boundaries cycles directions months", () => {
    for (const [cur, tgt, months, dir, mode] of [
      ["monthly", "annual", 12, "longer", "period-end"],
      ["annual", "monthly", 1, "shorter", "period-end"],
      ["quarterly", "quarterly", 3, "none", "none"],
      ["semiannual", "annual", 12, "longer", "period-end"],
    ] as const) {
      const c = clone();
      c.current_tier = "mid"; c.target_tier = "mid";
      c.current_cycle = cur; c.target_cycle = tgt;
      c.target_cycle_months = months;
      c.change_direction = dir; c.effective_mode = mode;
      expect(validateCycleChangeClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateCycleChangeClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateCycleChangeClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["cycle_change_count", -1], ["cycle_change_count", 10000],
      ["cycle_change_count", "1"], ["cycle_change_count", NaN],
      ["cycle_change_count", Infinity], ["cycle_change_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateCycleChangeClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateCycleChangeClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-change pending, free countdown", () => {
    const a = clone(); a.cycle_change_count = 2; a.completed_count = 1;
    expect(validateCycleChangeClaim(a).defects).toContain("cycle-change-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateCycleChangeClaim(b).defects).toContain("hidden-empty-cycle-change-claimed");
    const d = clone();
    d.cycle_change_count = 1; d.pending_count = 1;
    expect(validateCycleChangeClaim(d).defects).toContain("no-cycle-change-pending-claimed");
    const e = clone(); e.days_until_expiry = 10;
    expect(validateCycleChangeClaim(e).defects).toContain("free-tier-expiry-countdown");
  });
  it("direction and effective mode mismatch rejected", () => {
    const a = clone(); a.target_tier = "entry"; // tier change not cycle
    expect(validateCycleChangeClaim(a).defects).toContain("tier-change-not-cycle-change");
    const b = clone();
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.change_direction = "longer"; b.effective_mode = "period-end";
    expect(validateCycleChangeClaim(b).defects).toContain("change-direction-mismatch");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "entry";
    d.target_cycle = "annual"; d.target_cycle_months = 12;
    d.change_direction = "longer"; d.effective_mode = "manual";
    expect(validateCycleChangeClaim(d).defects).toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateCycleChangeClaim(e).ok).toBe(false);
    const f = clone(); f.change_direction = "upgrade";
    expect(validateCycleChangeClaim(f).ok).toBe(false);
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateCycleChangeClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "cycle-confirm";
    expect(validateCycleChangeClaim(c).defects).toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateCycleChangeClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateCycleChangeClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateCycleChangeClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_cycle_change"]) {
      const c = clone(); c[k] = false;
      expect(validateCycleChangeClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "cycle_change_opened",
      "delete_on_cycle_change", "auto_charge", "auto_cycle_change",
      "proration_opened", "immediate_switch"]) {
      const c = clone(); c[k] = true;
      expect(validateCycleChangeClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateCycleChangeClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateCycleChangeClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateCycleChangeClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateCycleChangeClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateCycleChangeClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateCycleChangeClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateCycleChangeClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateCycleChangeClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateCycleChangeClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateCycleChangeClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateCycleChangeClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateCycleChangeClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateCycleChangeClaim(v).ok).toBe(false);
      expect(cycleChangeLayout(v)).toEqual([]);
      expect(cycleChangeSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(cycleChangeLayout(c)).toEqual([]);
    expect(cycleChangeSummary(c)).toBe("");
  });
  it("plan strict, direction auto-derived, reducedMotion", () => {
    const up = planCockpitCycleChange({
      currentTier: "entry", currentCycle: "monthly", targetCycle: "annual",
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.change_direction).toBe("longer");
      expect(up.claim.effective_mode).toBe("period-end");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitCycleChange({
      currentTier: "entry", currentCycle: "annual", targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.change_direction).toBe("shorter");
    expect(planCockpitCycleChange({
      currentTier: "free", targetTier: "mid",
    }).ok).toBe(false);
    expect(planCockpitCycleChange({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitCycleChange({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitCycleChange({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
