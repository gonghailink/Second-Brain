import { describe, expect, it } from "vitest";
import {
  currentFrozenEntryClaim,
  planCockpitFrozenEntry,
  frozenEntryLayout,
  frozenEntrySummary,
  validateFrozenEntryClaim,
} from "../../src/lib/cockpit-frozen-entry-core";

const clone = () => structuredClone(currentFrozenEntryClaim()) as any;

describe("cockpit frozen entry core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentFrozenEntryClaim();
    expect(validateFrozenEntryClaim(c).ok).toBe(true);
    expect(frozenEntryLayout(c)).toEqual([
      ["frozen-overview", "frozen-detail"],
    ]);
    expect(frozenEntrySummary(c)).toContain("暂无冻结记录");
    expect(frozenEntrySummary(c)).toContain("冻结未开通");
    expect(c.total_cents).toBe(0);
    expect(c.price).toBeNull();
  });
  it("boundaries tiers cycles kinds months", () => {
    for (const [curT, tgtT, curC, tgtC, months, kind] of [
      ["entry", "mid", "monthly", "monthly", 1, "upgrade"],
      ["mid", "mid", "monthly", "annual", 12, "longer-cycle"],
      ["entry", "high", "quarterly", "annual", 12, "upgrade-and-longer"],
      ["mid", "mid", "quarterly", "quarterly", 3, "none"],
    ] as const) {
      const c = clone();
      c.current_tier = curT; c.target_tier = tgtT;
      c.current_cycle = curC; c.target_cycle = tgtC;
      c.target_cycle_months = months;
      c.frozen_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateFrozenEntryClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateFrozenEntryClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateFrozenEntryClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["frozen_count", -1], ["frozen_count", 10000],
      ["frozen_count", "1"], ["frozen_count", NaN],
      ["frozen_count", Infinity], ["frozen_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateFrozenEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateFrozenEntryClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-frozen pending, free pending", () => {
    const a = clone(); a.frozen_count = 2; a.completed_count = 1;
    expect(validateFrozenEntryClaim(a).defects)
      .toContain("frozen-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateFrozenEntryClaim(b).defects)
      .toContain("hidden-empty-frozen-claimed");
    const d = clone();
    d.frozen_count = 1; d.pending_count = 1;
    expect(validateFrozenEntryClaim(d).defects)
      .toContain("no-frozen-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.frozen_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.frozen_count = 1; e.pending_count = 1;
    expect(validateFrozenEntryClaim(e).defects)
      .toContain("free-tier-frozen-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateFrozenEntryClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.frozen_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateFrozenEntryClaim(a);
    expect(va.defects).toContain("frozen-kind-mismatch");
    expect(va.defects).toContain("frozen-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.frozen_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateFrozenEntryClaim(b).defects)
      .toContain("frozen-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.frozen_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateFrozenEntryClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateFrozenEntryClaim(e).ok).toBe(false);
    const f = clone(); f.frozen_kind = "longer";
    expect(validateFrozenEntryClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "releasable_cents", "held_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateFrozenEntryClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateFrozenEntryClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateFrozenEntryClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateFrozenEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "frozen-confirm";
    expect(validateFrozenEntryClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateFrozenEntryClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateFrozenEntryClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateFrozenEntryClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_frozen", "frozen_not_cash",
      "release_requires_confirmation"]) {
      const c = clone(); c[k] = false;
      expect(validateFrozenEntryClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "frozen_opened",
      "delete_on_frozen", "auto_charge", "auto_release",
      "cash_withdrawal_opened", "transferable"]) {
      const c = clone(); c[k] = true;
      expect(validateFrozenEntryClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateFrozenEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateFrozenEntryClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateFrozenEntryClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateFrozenEntryClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateFrozenEntryClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateFrozenEntryClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateFrozenEntryClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateFrozenEntryClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateFrozenEntryClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateFrozenEntryClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateFrozenEntryClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateFrozenEntryClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateFrozenEntryClaim(v).ok).toBe(false);
      expect(frozenEntryLayout(v)).toEqual([]);
      expect(frozenEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(frozenEntryLayout(c)).toEqual([]);
    expect(frozenEntrySummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitFrozenEntry({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.frozen_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitFrozenEntry({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.frozen_kind).toBe("longer-cycle");
    expect(planCockpitFrozenEntry({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no frozen
    expect(planCockpitFrozenEntry({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitFrozenEntry({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitFrozenEntry({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
