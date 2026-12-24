import { describe, expect, it } from "vitest";
import {
  currentTransferEntryClaim,
  planCockpitTransferEntry,
  transferEntryLayout,
  transferEntrySummary,
  validateTransferEntryClaim,
} from "../../src/lib/cockpit-transfer-entry-core";

const clone = () => structuredClone(currentTransferEntryClaim()) as any;

describe("cockpit transfer entry core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentTransferEntryClaim();
    expect(validateTransferEntryClaim(c).ok).toBe(true);
    expect(transferEntryLayout(c)).toEqual([
      ["transfer-overview", "transfer-detail"],
    ]);
    expect(transferEntrySummary(c)).toContain("暂无转让记录");
    expect(transferEntrySummary(c)).toContain("转让未开通");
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
      c.transfer_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateTransferEntryClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateTransferEntryClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateTransferEntryClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["transfer_count", -1], ["transfer_count", 10000],
      ["transfer_count", "1"], ["transfer_count", NaN],
      ["transfer_count", Infinity], ["transfer_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateTransferEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateTransferEntryClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-transfer pending, free pending", () => {
    const a = clone(); a.transfer_count = 2; a.completed_count = 1;
    expect(validateTransferEntryClaim(a).defects)
      .toContain("transfer-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateTransferEntryClaim(b).defects)
      .toContain("hidden-empty-transfer-claimed");
    const d = clone();
    d.transfer_count = 1; d.pending_count = 1;
    expect(validateTransferEntryClaim(d).defects)
      .toContain("no-transfer-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.transfer_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.transfer_count = 1; e.pending_count = 1;
    expect(validateTransferEntryClaim(e).defects)
      .toContain("free-tier-transfer-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateTransferEntryClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.transfer_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateTransferEntryClaim(a);
    expect(va.defects).toContain("transfer-kind-mismatch");
    expect(va.defects).toContain("transfer-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.transfer_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateTransferEntryClaim(b).defects)
      .toContain("transfer-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.transfer_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateTransferEntryClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateTransferEntryClaim(e).ok).toBe(false);
    const f = clone(); f.transfer_kind = "longer";
    expect(validateTransferEntryClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "transferred_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateTransferEntryClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateTransferEntryClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateTransferEntryClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateTransferEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "transfer-confirm";
    expect(validateTransferEntryClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateTransferEntryClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateTransferEntryClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateTransferEntryClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_transfer", "balance_not_cash",
      "transfer_requires_confirmation", "recipient_verification_required"]) {
      const c = clone(); c[k] = false;
      expect(validateTransferEntryClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "transfer_opened",
      "delete_on_transfer", "auto_charge", "auto_transfer",
      "cash_transfer_opened", "withdrawable"]) {
      const c = clone(); c[k] = true;
      expect(validateTransferEntryClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateTransferEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateTransferEntryClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateTransferEntryClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateTransferEntryClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateTransferEntryClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateTransferEntryClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateTransferEntryClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateTransferEntryClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateTransferEntryClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateTransferEntryClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateTransferEntryClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateTransferEntryClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateTransferEntryClaim(v).ok).toBe(false);
      expect(transferEntryLayout(v)).toEqual([]);
      expect(transferEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(transferEntryLayout(c)).toEqual([]);
    expect(transferEntrySummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitTransferEntry({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.transfer_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitTransferEntry({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.transfer_kind).toBe("longer-cycle");
    expect(planCockpitTransferEntry({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no transfer
    expect(planCockpitTransferEntry({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitTransferEntry({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitTransferEntry({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
