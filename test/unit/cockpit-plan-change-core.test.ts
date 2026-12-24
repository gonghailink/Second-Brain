import { describe, expect, it } from "vitest";
import {
  currentPlanChangeClaim,
  planChangeLayout,
  planChangeSummary,
  planCockpitPlanChange,
  validatePlanChangeClaim,
} from "../../src/lib/cockpit-plan-change-core";

const clone = () => structuredClone(currentPlanChangeClaim()) as any;

describe("cockpit plan change core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentPlanChangeClaim();
    expect(validatePlanChangeClaim(c).ok).toBe(true);
    expect(planChangeLayout(c)).toEqual([["change-overview", "change-target"]]);
    expect(planChangeSummary(c)).toContain("暂无变更记录");
    expect(planChangeSummary(c)).toContain("变更未开通");
  });
  it("boundaries tiers cycles kinds", () => {
    for (const [cur, tgt, kind, mode] of [
      ["free", "high", "upgrade", "manual"],
      ["high", "free", "downgrade", "period-end"],
      ["mid", "mid", "none", "none"],
    ] as const) {
      const c = clone();
      c.current_tier = cur; c.target_tier = tgt;
      c.change_kind = kind; c.effective_mode = mode;
      expect(validatePlanChangeClaim(c).ok).toBe(true);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.current_cycle = "monthly"; c.target_cycle = "annual";
    c.change_kind = "cycle"; c.effective_mode = "period-end";
    expect(validatePlanChangeClaim(c).ok).toBe(true);
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validatePlanChangeClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["change_count", -1], ["change_count", 10000],
      ["change_count", "1"], ["change_count", NaN],
      ["change_count", Infinity], ["change_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validatePlanChangeClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validatePlanChangeClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-change pending, free countdown", () => {
    const a = clone(); a.change_count = 2; a.completed_count = 1;
    expect(validatePlanChangeClaim(a).defects).toContain("change-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validatePlanChangeClaim(b).defects).toContain("hidden-empty-change-claimed");
    const d = clone();
    d.change_count = 1; d.pending_count = 1;
    expect(validatePlanChangeClaim(d).defects).toContain("no-change-pending-claimed");
    const e = clone(); e.days_until_expiry = 10;
    expect(validatePlanChangeClaim(e).defects).toContain("free-tier-expiry-countdown");
  });
  it("direction and effective mode mismatch rejected", () => {
    const a = clone(); a.target_tier = "entry"; // upgrade but kind none
    expect(validatePlanChangeClaim(a).defects).toContain("change-kind-mismatch");
    const b = clone();
    b.current_tier = "high"; b.target_tier = "free";
    b.change_kind = "upgrade"; b.effective_mode = "manual";
    expect(validatePlanChangeClaim(b).defects).toContain("change-kind-mismatch");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "entry";
    d.target_cycle = "annual"; d.change_kind = "cycle";
    d.effective_mode = "manual";
    expect(validatePlanChangeClaim(d).defects).toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validatePlanChangeClaim(e).ok).toBe(false);
    const f = clone(); f.change_kind = "swap";
    expect(validatePlanChangeClaim(f).ok).toBe(false);
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validatePlanChangeClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "change-confirm";
    expect(validatePlanChangeClaim(c).defects).toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validatePlanChangeClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validatePlanChangeClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validatePlanChangeClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_change"]) {
      const c = clone(); c[k] = false;
      expect(validatePlanChangeClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "change_opened",
      "delete_on_change", "auto_charge", "auto_change"]) {
      const c = clone(); c[k] = true;
      expect(validatePlanChangeClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validatePlanChangeClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validatePlanChangeClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validatePlanChangeClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validatePlanChangeClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validatePlanChangeClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validatePlanChangeClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validatePlanChangeClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validatePlanChangeClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validatePlanChangeClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validatePlanChangeClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validatePlanChangeClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validatePlanChangeClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validatePlanChangeClaim(v).ok).toBe(false);
      expect(planChangeLayout(v)).toEqual([]);
      expect(planChangeSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(planChangeLayout(c)).toEqual([]);
    expect(planChangeSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitPlanChange({ currentTier: "free", targetTier: "mid" });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.change_kind).toBe("upgrade");
      expect(up.claim.effective_mode).toBe("manual");
      expect(up.price).toBeNull();
    }
    const cy = planCockpitPlanChange({
      currentTier: "entry", currentCycle: "monthly", targetCycle: "annual",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.change_kind).toBe("cycle");
    expect(planCockpitPlanChange({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitPlanChange({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitPlanChange({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
