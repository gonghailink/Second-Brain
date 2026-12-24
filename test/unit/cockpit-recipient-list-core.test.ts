import { describe, expect, it } from "vitest";
import {
  currentRecipientListClaim,
  planCockpitRecipientList,
  recipientListLayout,
  recipientListSummary,
  validateRecipientListClaim,
} from "../../src/lib/cockpit-recipient-list-core";

const clone = () => structuredClone(currentRecipientListClaim()) as any;

describe("cockpit recipient list core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientListClaim();
    expect(validateRecipientListClaim(c).ok).toBe(true);
    expect(recipientListLayout(c)).toEqual([
      ["list-overview", "list-detail"],
    ]);
    expect(recipientListSummary(c)).toContain("暂无接收方列表记录");
    expect(recipientListSummary(c)).toContain("列表未开通");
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
      c.list_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientListClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientListClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientListClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["list_count", -1], ["list_count", 10000],
      ["list_count", "1"], ["list_count", NaN],
      ["list_count", Infinity], ["list_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientListClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientListClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.list_count = 2; a.completed_count = 1;
    expect(validateRecipientListClaim(a).defects)
      .toContain("list-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientListClaim(b).defects)
      .toContain("hidden-empty-list-claimed");
    const d = clone();
    d.list_count = 1; d.pending_count = 1;
    expect(validateRecipientListClaim(d).defects)
      .toContain("no-list-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.list_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.list_count = 1; e.pending_count = 1;
    expect(validateRecipientListClaim(e).defects)
      .toContain("free-tier-list-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientListClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.list_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientListClaim(a);
    expect(va.defects).toContain("list-kind-mismatch");
    expect(va.defects).toContain("list-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.list_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientListClaim(b).defects)
      .toContain("list-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.list_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientListClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientListClaim(e).ok).toBe(false);
    const f = clone(); f.list_kind = "longer";
    expect(validateRecipientListClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "listed_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientListClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientListClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientListClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientListClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "list-confirm";
    expect(validateRecipientListClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientListClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientListClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientListClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_list", "balance_not_cash",
      "list_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientListClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "list_opened",
      "delete_on_list", "auto_charge", "auto_list",
      "cash_list_opened", "listable", "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientListClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientListClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientListClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientListClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientListClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientListClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientListClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientListClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientListClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientListClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientListClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientListClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientListClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientListClaim(v).ok).toBe(false);
      expect(recipientListLayout(v)).toEqual([]);
      expect(recipientListSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientListLayout(c)).toEqual([]);
    expect(recipientListSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientList({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.list_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientList({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.list_kind).toBe("longer-cycle");
    expect(planCockpitRecipientList({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no list
    expect(planCockpitRecipientList({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientList({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientList({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
