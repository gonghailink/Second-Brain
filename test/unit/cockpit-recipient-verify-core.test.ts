import { describe, expect, it } from "vitest";
import {
  currentRecipientVerifyClaim,
  planCockpitRecipientVerify,
  recipientVerifyLayout,
  recipientVerifySummary,
  validateRecipientVerifyClaim,
} from "../../src/lib/cockpit-recipient-verify-core";

const clone = () => structuredClone(currentRecipientVerifyClaim()) as any;

describe("cockpit recipient verify core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientVerifyClaim();
    expect(validateRecipientVerifyClaim(c).ok).toBe(true);
    expect(recipientVerifyLayout(c)).toEqual([
      ["verify-overview", "verify-detail"],
    ]);
    expect(recipientVerifySummary(c)).toContain("暂无验证记录");
    expect(recipientVerifySummary(c)).toContain("验证未开通");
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
      c.verify_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientVerifyClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientVerifyClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientVerifyClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["verify_count", -1], ["verify_count", 10000],
      ["verify_count", "1"], ["verify_count", NaN],
      ["verify_count", Infinity], ["verify_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientVerifyClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientVerifyClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.verify_count = 2; a.completed_count = 1;
    expect(validateRecipientVerifyClaim(a).defects)
      .toContain("verify-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientVerifyClaim(b).defects)
      .toContain("hidden-empty-verify-claimed");
    const d = clone();
    d.verify_count = 1; d.pending_count = 1;
    expect(validateRecipientVerifyClaim(d).defects)
      .toContain("no-verify-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.verify_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.verify_count = 1; e.pending_count = 1;
    expect(validateRecipientVerifyClaim(e).defects)
      .toContain("free-tier-verify-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientVerifyClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.verify_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientVerifyClaim(a);
    expect(va.defects).toContain("verify-kind-mismatch");
    expect(va.defects).toContain("verify-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.verify_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientVerifyClaim(b).defects)
      .toContain("verify-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.verify_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientVerifyClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientVerifyClaim(e).ok).toBe(false);
    const f = clone(); f.verify_kind = "longer";
    expect(validateRecipientVerifyClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientVerifyClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientVerifyClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientVerifyClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientVerifyClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "verify-confirm";
    expect(validateRecipientVerifyClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientVerifyClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientVerifyClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientVerifyClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_verify", "balance_not_cash",
      "verify_requires_confirmation", "identity_verification_required",
      "verification_code_not_stored"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientVerifyClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "verify_opened",
      "delete_on_verify", "auto_charge", "auto_verify",
      "cash_verify_opened", "verifiable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientVerifyClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientVerifyClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientVerifyClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientVerifyClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientVerifyClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientVerifyClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientVerifyClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientVerifyClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientVerifyClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientVerifyClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientVerifyClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientVerifyClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientVerifyClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientVerifyClaim(v).ok).toBe(false);
      expect(recipientVerifyLayout(v)).toEqual([]);
      expect(recipientVerifySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientVerifyLayout(c)).toEqual([]);
    expect(recipientVerifySummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientVerify({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.verify_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientVerify({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.verify_kind).toBe("longer-cycle");
    expect(planCockpitRecipientVerify({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no verify
    expect(planCockpitRecipientVerify({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientVerify({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientVerify({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
