import { describe, expect, it } from "vitest";
import {
  currentRecipientEntryClaim,
  planCockpitRecipientEntry,
  recipientEntryLayout,
  recipientEntrySummary,
  validateRecipientEntryClaim,
} from "../../src/lib/cockpit-recipient-entry-core";

const clone = () => structuredClone(currentRecipientEntryClaim()) as any;

describe("cockpit recipient entry core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientEntryClaim();
    expect(validateRecipientEntryClaim(c).ok).toBe(true);
    expect(recipientEntryLayout(c)).toEqual([
      ["recipient-overview", "recipient-detail"],
    ]);
    expect(recipientEntrySummary(c)).toContain("暂无接收方记录");
    expect(recipientEntrySummary(c)).toContain("接收方未开通");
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
      c.recipient_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientEntryClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientEntryClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientEntryClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["recipient_count", -1], ["recipient_count", 10000],
      ["recipient_count", "1"], ["recipient_count", NaN],
      ["recipient_count", Infinity], ["recipient_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientEntryClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.recipient_count = 2; a.completed_count = 1;
    expect(validateRecipientEntryClaim(a).defects)
      .toContain("recipient-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientEntryClaim(b).defects)
      .toContain("hidden-empty-recipient-claimed");
    const d = clone();
    d.recipient_count = 1; d.pending_count = 1;
    expect(validateRecipientEntryClaim(d).defects)
      .toContain("no-recipient-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.recipient_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.recipient_count = 1; e.pending_count = 1;
    expect(validateRecipientEntryClaim(e).defects)
      .toContain("free-tier-recipient-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientEntryClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.recipient_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientEntryClaim(a);
    expect(va.defects).toContain("recipient-kind-mismatch");
    expect(va.defects).toContain("recipient-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.recipient_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientEntryClaim(b).defects)
      .toContain("recipient-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.recipient_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientEntryClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientEntryClaim(e).ok).toBe(false);
    const f = clone(); f.recipient_kind = "longer";
    expect(validateRecipientEntryClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientEntryClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientEntryClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientEntryClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "recipient-confirm";
    expect(validateRecipientEntryClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientEntryClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientEntryClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientEntryClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_recipient", "balance_not_cash",
      "recipient_requires_confirmation", "recipient_verification_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientEntryClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "recipient_opened",
      "delete_on_recipient", "auto_charge", "auto_recipient",
      "cash_recipient_opened", "recipientable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientEntryClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientEntryClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientEntryClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientEntryClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientEntryClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientEntryClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientEntryClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientEntryClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientEntryClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientEntryClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientEntryClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientEntryClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientEntryClaim(v).ok).toBe(false);
      expect(recipientEntryLayout(v)).toEqual([]);
      expect(recipientEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientEntryLayout(c)).toEqual([]);
    expect(recipientEntrySummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientEntry({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.recipient_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientEntry({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.recipient_kind).toBe("longer-cycle");
    expect(planCockpitRecipientEntry({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no recipient
    expect(planCockpitRecipientEntry({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientEntry({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientEntry({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
