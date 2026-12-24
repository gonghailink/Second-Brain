import { describe, expect, it } from "vitest";
import {
  currentRecipientFirstLinkClaim,
  planCockpitRecipientFirstLink,
  recipientFirstLinkLayout,
  recipientFirstLinkSummary,
  validateRecipientFirstLinkClaim,
} from "../../src/lib/cockpit-recipient-first-link-core";

const clone = () => structuredClone(currentRecipientFirstLinkClaim()) as any;

describe("cockpit recipient first link core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientFirstLinkClaim();
    expect(validateRecipientFirstLinkClaim(c).ok).toBe(true);
    expect(recipientFirstLinkLayout(c)).toEqual([
      ["first-link-overview", "first-link-info"],
    ]);
    expect(recipientFirstLinkSummary(c)).toContain("暂无接收方首环记录");
    expect(recipientFirstLinkSummary(c)).toContain("首环未开通");
    expect(recipientFirstLinkSummary(c)).toContain("身份须验证");
    expect(recipientFirstLinkSummary(c)).toContain("首环须提前通知");
    expect(recipientFirstLinkSummary(c)).toContain("首环不可篡改");
    expect(recipientFirstLinkSummary(c)).toContain("留痕须引用原记录");
    expect(recipientFirstLinkSummary(c)).toContain("首环保留不清空不导出");
    expect(recipientFirstLinkSummary(c)).toContain("首环须钉算法");
    expect(recipientFirstLinkSummary(c)).toContain("首环不匹配须阻断");
    expect(recipientFirstLinkSummary(c)).toContain("首环须为链首第一环·首环无前环哈希·不许重写首环");
    expect(recipientFirstLinkSummary(c)).toContain("须重算比对");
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
      c.first_link_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientFirstLinkClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientFirstLinkClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientFirstLinkClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["first_link_count", -1], ["first_link_count", 10000],
      ["first_link_count", "1"], ["first_link_count", NaN],
      ["first_link_count", Infinity], ["first_link_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientFirstLinkClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientFirstLinkClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.first_link_count = 2; a.completed_count = 1;
    expect(validateRecipientFirstLinkClaim(a).defects)
      .toContain("first-link-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientFirstLinkClaim(b).defects)
      .toContain("hidden-empty-first-link-claimed");
    const d = clone();
    d.first_link_count = 1; d.pending_count = 1;
    expect(validateRecipientFirstLinkClaim(d).defects)
      .toContain("no-first-link-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.first_link_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.first_link_count = 1; e.pending_count = 1;
    expect(validateRecipientFirstLinkClaim(e).defects)
      .toContain("free-tier-first-link-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientFirstLinkClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.first_link_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientFirstLinkClaim(a);
    expect(va.defects).toContain("first-link-kind-mismatch");
    expect(va.defects).toContain("first-link-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.first_link_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientFirstLinkClaim(b).defects)
      .toContain("first-link-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.first_link_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientFirstLinkClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientFirstLinkClaim(e).ok).toBe(false);
    const f = clone(); f.first_link_kind = "longer";
    expect(validateRecipientFirstLinkClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "checked_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientFirstLinkClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientFirstLinkClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientFirstLinkClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientFirstLinkClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "first-link-confirm";
    expect(validateRecipientFirstLinkClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientFirstLinkClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientFirstLinkClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientFirstLinkClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_first_link", "balance_not_cash",
      "first_link_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "first_link_immutable_required",
      "first_link_trail_required", "first_link_reference_required",
      "first_link_retention_required", "first_link_notice_required",
      "first_link_algorithm_required", "first_link_mismatch_blocks_required", "first_link_position_required", "first_link_no_prev_hash_required", "first_link_recompute_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientFirstLinkClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "first_link_opened",
      "clear_first_link_opened", "auto_charge", "auto_first_link",
      "cash_first_link_opened", "first_link_viewable", "export_first_link_opened",
      "auto_first_link_opened", "first_link_rewrite_opened", "permanent_delete_on_first_link_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientFirstLinkClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientFirstLinkClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientFirstLinkClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientFirstLinkClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientFirstLinkClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientFirstLinkClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientFirstLinkClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientFirstLinkClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientFirstLinkClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientFirstLinkClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientFirstLinkClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientFirstLinkClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientFirstLinkClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientFirstLinkClaim(v).ok).toBe(false);
      expect(recipientFirstLinkLayout(v)).toEqual([]);
      expect(recipientFirstLinkSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientFirstLinkLayout(c)).toEqual([]);
    expect(recipientFirstLinkSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientFirstLink({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.first_link_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientFirstLink({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.first_link_kind).toBe("longer-cycle");
    expect(planCockpitRecipientFirstLink({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no first link
    expect(planCockpitRecipientFirstLink({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientFirstLink({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientFirstLink({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
