import { describe, expect, it } from "vitest";
import {
  currentRecipientPositionClaim,
  planCockpitRecipientPosition,
  recipientPositionLayout,
  recipientPositionSummary,
  validateRecipientPositionClaim,
} from "../../src/lib/cockpit-recipient-position-core";

const clone = () => structuredClone(currentRecipientPositionClaim()) as any;

describe("cockpit recipient position core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientPositionClaim();
    expect(validateRecipientPositionClaim(c).ok).toBe(true);
    expect(recipientPositionLayout(c)).toEqual([
      ["position-overview", "position-info"],
    ]);
    expect(recipientPositionSummary(c)).toContain("暂无接收方位置记录");
    expect(recipientPositionSummary(c)).toContain("位置未开通");
    expect(recipientPositionSummary(c)).toContain("身份须验证");
    expect(recipientPositionSummary(c)).toContain("位置须提前通知");
    expect(recipientPositionSummary(c)).toContain("位置不可篡改");
    expect(recipientPositionSummary(c)).toContain("留痕须引用原记录");
    expect(recipientPositionSummary(c)).toContain("位置保留不清空不导出");
    expect(recipientPositionSummary(c)).toContain("位置须钉算法");
    expect(recipientPositionSummary(c)).toContain("位置不匹配须阻断");
    expect(recipientPositionSummary(c)).toContain("位置从1起·位置唯一·位置以1为基·位置须在范围内·不许重排位置·单调递增·撤销后不复用·不许位置空缺重复");
    expect(recipientPositionSummary(c)).toContain("须重算比对");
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
      c.position_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientPositionClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientPositionClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientPositionClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["position_count", -1], ["position_count", 10000],
      ["position_count", "1"], ["position_count", NaN],
      ["position_count", Infinity], ["position_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientPositionClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientPositionClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.position_count = 2; a.completed_count = 1;
    expect(validateRecipientPositionClaim(a).defects)
      .toContain("position-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientPositionClaim(b).defects)
      .toContain("hidden-empty-position-claimed");
    const d = clone();
    d.position_count = 1; d.pending_count = 1;
    expect(validateRecipientPositionClaim(d).defects)
      .toContain("no-position-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.position_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.position_count = 1; e.pending_count = 1;
    expect(validateRecipientPositionClaim(e).defects)
      .toContain("free-tier-position-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientPositionClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.position_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientPositionClaim(a);
    expect(va.defects).toContain("position-kind-mismatch");
    expect(va.defects).toContain("position-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.position_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientPositionClaim(b).defects)
      .toContain("position-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.position_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientPositionClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientPositionClaim(e).ok).toBe(false);
    const f = clone(); f.position_kind = "longer";
    expect(validateRecipientPositionClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "checked_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientPositionClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientPositionClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientPositionClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientPositionClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "position-confirm";
    expect(validateRecipientPositionClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientPositionClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientPositionClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientPositionClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_position", "balance_not_cash",
      "position_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "position_immutable_required",
      "position_trail_required", "position_reference_required",
      "position_retention_required", "position_notice_required",
      "position_algorithm_required", "position_mismatch_blocks_required", "position_continuous_required", "position_order_required", "position_recompute_required", "position_start_at_one_required", "position_unique_required", "position_one_based_required", "position_within_range_required", "position_monotonic_required", "position_no_reuse_after_revoke_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientPositionClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "position_opened",
      "clear_position_opened", "auto_charge", "auto_position",
      "cash_position_opened", "position_viewable", "export_position_opened",
      "auto_position_opened", "position_gap_ignored_opened", "position_reorder_opened", "position_gap_allowed", "position_duplicate_allowed", "position_reuse_after_revoke_enabled", "permanent_delete_on_position_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientPositionClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientPositionClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientPositionClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientPositionClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientPositionClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientPositionClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientPositionClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientPositionClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientPositionClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientPositionClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientPositionClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientPositionClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientPositionClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientPositionClaim(v).ok).toBe(false);
      expect(recipientPositionLayout(v)).toEqual([]);
      expect(recipientPositionSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientPositionLayout(c)).toEqual([]);
    expect(recipientPositionSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientPosition({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.position_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientPosition({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.position_kind).toBe("longer-cycle");
    expect(planCockpitRecipientPosition({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no position
    expect(planCockpitRecipientPosition({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientPosition({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientPosition({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
