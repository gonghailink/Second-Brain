import { describe, expect, it } from "vitest";
import {
  currentWithdrawEntryClaim,
  planCockpitWithdrawEntry,
  withdrawEntryLayout,
  withdrawEntrySummary,
  validateWithdrawEntryClaim,
} from "../../src/lib/cockpit-withdraw-entry-core";

const clone = () => structuredClone(currentWithdrawEntryClaim()) as any;

describe("cockpit withdraw entry core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentWithdrawEntryClaim();
    expect(validateWithdrawEntryClaim(c).ok).toBe(true);
    expect(withdrawEntryLayout(c)).toEqual([
      ["withdraw-overview", "withdraw-detail"],
    ]);
    expect(withdrawEntrySummary(c)).toContain("暂无提现记录");
    expect(withdrawEntrySummary(c)).toContain("提现未开通");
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
      c.withdraw_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateWithdrawEntryClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateWithdrawEntryClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateWithdrawEntryClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["withdraw_count", -1], ["withdraw_count", 10000],
      ["withdraw_count", "1"], ["withdraw_count", NaN],
      ["withdraw_count", Infinity], ["withdraw_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateWithdrawEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateWithdrawEntryClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-withdraw pending, free pending", () => {
    const a = clone(); a.withdraw_count = 2; a.completed_count = 1;
    expect(validateWithdrawEntryClaim(a).defects)
      .toContain("withdraw-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateWithdrawEntryClaim(b).defects)
      .toContain("hidden-empty-withdraw-claimed");
    const d = clone();
    d.withdraw_count = 1; d.pending_count = 1;
    expect(validateWithdrawEntryClaim(d).defects)
      .toContain("no-withdraw-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.withdraw_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.withdraw_count = 1; e.pending_count = 1;
    expect(validateWithdrawEntryClaim(e).defects)
      .toContain("free-tier-withdraw-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateWithdrawEntryClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.withdraw_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateWithdrawEntryClaim(a);
    expect(va.defects).toContain("withdraw-kind-mismatch");
    expect(va.defects).toContain("withdraw-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.withdraw_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateWithdrawEntryClaim(b).defects)
      .toContain("withdraw-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.withdraw_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateWithdrawEntryClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateWithdrawEntryClaim(e).ok).toBe(false);
    const f = clone(); f.withdraw_kind = "longer";
    expect(validateWithdrawEntryClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "withdrawn_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateWithdrawEntryClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateWithdrawEntryClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateWithdrawEntryClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateWithdrawEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "withdraw-confirm";
    expect(validateWithdrawEntryClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateWithdrawEntryClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateWithdrawEntryClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateWithdrawEntryClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_withdraw", "balance_not_cash",
      "withdraw_requires_confirmation"]) {
      const c = clone(); c[k] = false;
      expect(validateWithdrawEntryClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "withdraw_opened",
      "delete_on_withdraw", "auto_charge", "auto_withdraw",
      "cash_withdrawal_opened", "transferable"]) {
      const c = clone(); c[k] = true;
      expect(validateWithdrawEntryClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateWithdrawEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateWithdrawEntryClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateWithdrawEntryClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateWithdrawEntryClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateWithdrawEntryClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateWithdrawEntryClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateWithdrawEntryClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateWithdrawEntryClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateWithdrawEntryClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateWithdrawEntryClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateWithdrawEntryClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateWithdrawEntryClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateWithdrawEntryClaim(v).ok).toBe(false);
      expect(withdrawEntryLayout(v)).toEqual([]);
      expect(withdrawEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(withdrawEntryLayout(c)).toEqual([]);
    expect(withdrawEntrySummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitWithdrawEntry({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.withdraw_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitWithdrawEntry({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.withdraw_kind).toBe("longer-cycle");
    expect(planCockpitWithdrawEntry({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no withdraw
    expect(planCockpitWithdrawEntry({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitWithdrawEntry({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitWithdrawEntry({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
