import { describe, expect, it } from "vitest";
import {
  currentRecipientHistoryClaim,
  planCockpitRecipientHistory,
  recipientHistoryLayout,
  recipientHistorySummary,
  validateRecipientHistoryClaim,
} from "../../src/lib/cockpit-recipient-history-core";

const clone = () => structuredClone(currentRecipientHistoryClaim()) as any;

describe("cockpit recipient history core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientHistoryClaim();
    expect(validateRecipientHistoryClaim(c).ok).toBe(true);
    expect(recipientHistoryLayout(c)).toEqual([
      ["history-overview", "history-info"],
    ]);
    expect(recipientHistorySummary(c)).toContain("暂无接收方历史记录");
    expect(recipientHistorySummary(c)).toContain("历史未开通");
    expect(recipientHistorySummary(c)).toContain("身份须验证");
    expect(recipientHistorySummary(c)).toContain("历史须提前通知");
    expect(recipientHistorySummary(c)).toContain("历史不可篡改");
    expect(recipientHistorySummary(c)).toContain("留痕须引用原记录");
    expect(recipientHistorySummary(c)).toContain("历史保留不清空不导出");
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
      c.history_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientHistoryClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientHistoryClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientHistoryClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["history_count", -1], ["history_count", 10000],
      ["history_count", "1"], ["history_count", NaN],
      ["history_count", Infinity], ["history_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientHistoryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientHistoryClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.history_count = 2; a.completed_count = 1;
    expect(validateRecipientHistoryClaim(a).defects)
      .toContain("history-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientHistoryClaim(b).defects)
      .toContain("hidden-empty-history-claimed");
    const d = clone();
    d.history_count = 1; d.pending_count = 1;
    expect(validateRecipientHistoryClaim(d).defects)
      .toContain("no-history-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.history_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.history_count = 1; e.pending_count = 1;
    expect(validateRecipientHistoryClaim(e).defects)
      .toContain("free-tier-history-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientHistoryClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.history_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientHistoryClaim(a);
    expect(va.defects).toContain("history-kind-mismatch");
    expect(va.defects).toContain("history-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.history_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientHistoryClaim(b).defects)
      .toContain("history-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.history_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientHistoryClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientHistoryClaim(e).ok).toBe(false);
    const f = clone(); f.history_kind = "longer";
    expect(validateRecipientHistoryClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "historical_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientHistoryClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientHistoryClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientHistoryClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientHistoryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "history-confirm";
    expect(validateRecipientHistoryClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientHistoryClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientHistoryClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientHistoryClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_history", "balance_not_cash",
      "history_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "history_immutable_required",
      "history_trail_required", "history_reference_required",
      "history_retention_required", "history_notice_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientHistoryClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "history_opened",
      "clear_history_opened", "auto_charge", "auto_history",
      "cash_history_opened", "history_viewable", "export_history_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientHistoryClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientHistoryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientHistoryClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientHistoryClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientHistoryClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientHistoryClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientHistoryClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientHistoryClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientHistoryClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientHistoryClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientHistoryClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientHistoryClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientHistoryClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientHistoryClaim(v).ok).toBe(false);
      expect(recipientHistoryLayout(v)).toEqual([]);
      expect(recipientHistorySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientHistoryLayout(c)).toEqual([]);
    expect(recipientHistorySummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientHistory({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.history_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientHistory({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.history_kind).toBe("longer-cycle");
    expect(planCockpitRecipientHistory({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no history
    expect(planCockpitRecipientHistory({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientHistory({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientHistory({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
