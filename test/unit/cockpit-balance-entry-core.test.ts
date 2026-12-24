import { describe, expect, it } from "vitest";
import {
  currentBalanceEntryClaim,
  planCockpitBalanceEntry,
  balanceEntryLayout,
  balanceEntrySummary,
  validateBalanceEntryClaim,
} from "../../src/lib/cockpit-balance-entry-core";

const clone = () => structuredClone(currentBalanceEntryClaim()) as any;

describe("cockpit balance entry core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentBalanceEntryClaim();
    expect(validateBalanceEntryClaim(c).ok).toBe(true);
    expect(balanceEntryLayout(c)).toEqual([
      ["balance-overview", "balance-detail"],
    ]);
    expect(balanceEntrySummary(c)).toContain("暂无余额记录");
    expect(balanceEntrySummary(c)).toContain("余额未开通");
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
      c.balance_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateBalanceEntryClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateBalanceEntryClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateBalanceEntryClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["balance_count", -1], ["balance_count", 10000],
      ["balance_count", "1"], ["balance_count", NaN],
      ["balance_count", Infinity], ["balance_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateBalanceEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateBalanceEntryClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-balance pending, free pending", () => {
    const a = clone(); a.balance_count = 2; a.completed_count = 1;
    expect(validateBalanceEntryClaim(a).defects)
      .toContain("balance-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateBalanceEntryClaim(b).defects)
      .toContain("hidden-empty-balance-claimed");
    const d = clone();
    d.balance_count = 1; d.pending_count = 1;
    expect(validateBalanceEntryClaim(d).defects)
      .toContain("no-balance-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.balance_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.balance_count = 1; e.pending_count = 1;
    expect(validateBalanceEntryClaim(e).defects)
      .toContain("free-tier-balance-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateBalanceEntryClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.balance_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateBalanceEntryClaim(a);
    expect(va.defects).toContain("balance-kind-mismatch");
    expect(va.defects).toContain("balance-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.balance_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateBalanceEntryClaim(b).defects)
      .toContain("balance-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.balance_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateBalanceEntryClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateBalanceEntryClaim(e).ok).toBe(false);
    const f = clone(); f.balance_kind = "longer";
    expect(validateBalanceEntryClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "available_cents", "frozen_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateBalanceEntryClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateBalanceEntryClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateBalanceEntryClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateBalanceEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "balance-confirm";
    expect(validateBalanceEntryClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateBalanceEntryClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateBalanceEntryClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateBalanceEntryClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_balance", "balance_not_cash"]) {
      const c = clone(); c[k] = false;
      expect(validateBalanceEntryClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "balance_opened",
      "delete_on_balance", "auto_charge", "auto_apply",
      "cash_withdrawal_opened", "transferable"]) {
      const c = clone(); c[k] = true;
      expect(validateBalanceEntryClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateBalanceEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateBalanceEntryClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateBalanceEntryClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateBalanceEntryClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateBalanceEntryClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateBalanceEntryClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateBalanceEntryClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateBalanceEntryClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateBalanceEntryClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateBalanceEntryClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateBalanceEntryClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateBalanceEntryClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateBalanceEntryClaim(v).ok).toBe(false);
      expect(balanceEntryLayout(v)).toEqual([]);
      expect(balanceEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(balanceEntryLayout(c)).toEqual([]);
    expect(balanceEntrySummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitBalanceEntry({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.balance_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitBalanceEntry({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.balance_kind).toBe("longer-cycle");
    expect(planCockpitBalanceEntry({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no balance
    expect(planCockpitBalanceEntry({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitBalanceEntry({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitBalanceEntry({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
