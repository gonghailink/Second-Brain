import { describe, expect, it } from "vitest";
import {
  currentCreditEntryClaim,
  planCockpitCreditEntry,
  creditEntryLayout,
  creditEntrySummary,
  validateCreditEntryClaim,
} from "../../src/lib/cockpit-credit-entry-core";

const clone = () => structuredClone(currentCreditEntryClaim()) as any;

describe("cockpit credit entry core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentCreditEntryClaim();
    expect(validateCreditEntryClaim(c).ok).toBe(true);
    expect(creditEntryLayout(c)).toEqual([
      ["credit-overview", "credit-detail"],
    ]);
    expect(creditEntrySummary(c)).toContain("暂无抵扣记录");
    expect(creditEntrySummary(c)).toContain("抵扣未开通");
    expect(c.amount_cents).toBe(0);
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
      c.credit_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateCreditEntryClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateCreditEntryClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateCreditEntryClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["credit_count", -1], ["credit_count", 10000],
      ["credit_count", "1"], ["credit_count", NaN],
      ["credit_count", Infinity], ["credit_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateCreditEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateCreditEntryClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-credit pending, free pending", () => {
    const a = clone(); a.credit_count = 2; a.completed_count = 1;
    expect(validateCreditEntryClaim(a).defects)
      .toContain("credit-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateCreditEntryClaim(b).defects)
      .toContain("hidden-empty-credit-claimed");
    const d = clone();
    d.credit_count = 1; d.pending_count = 1;
    expect(validateCreditEntryClaim(d).defects)
      .toContain("no-credit-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.credit_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.credit_count = 1; e.pending_count = 1;
    expect(validateCreditEntryClaim(e).defects)
      .toContain("free-tier-credit-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateCreditEntryClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.credit_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateCreditEntryClaim(a);
    expect(va.defects).toContain("credit-kind-mismatch");
    expect(va.defects).toContain("credit-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.credit_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateCreditEntryClaim(b).defects)
      .toContain("credit-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.credit_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateCreditEntryClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateCreditEntryClaim(e).ok).toBe(false);
    const f = clone(); f.credit_kind = "longer";
    expect(validateCreditEntryClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["amount_cents", "balance_cents", "applied_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateCreditEntryClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateCreditEntryClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateCreditEntryClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateCreditEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "credit-confirm";
    expect(validateCreditEntryClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateCreditEntryClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateCreditEntryClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateCreditEntryClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_credit", "credit_not_cash"]) {
      const c = clone(); c[k] = false;
      expect(validateCreditEntryClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "credit_opened",
      "delete_on_credit", "auto_charge", "auto_apply",
      "cash_withdrawal_opened", "transferable"]) {
      const c = clone(); c[k] = true;
      expect(validateCreditEntryClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateCreditEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateCreditEntryClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateCreditEntryClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateCreditEntryClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateCreditEntryClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateCreditEntryClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateCreditEntryClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateCreditEntryClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateCreditEntryClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateCreditEntryClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateCreditEntryClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateCreditEntryClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateCreditEntryClaim(v).ok).toBe(false);
      expect(creditEntryLayout(v)).toEqual([]);
      expect(creditEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(creditEntryLayout(c)).toEqual([]);
    expect(creditEntrySummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitCreditEntry({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.credit_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.amount_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitCreditEntry({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.credit_kind).toBe("longer-cycle");
    expect(planCockpitCreditEntry({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no credit
    expect(planCockpitCreditEntry({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitCreditEntry({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitCreditEntry({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
