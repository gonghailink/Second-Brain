import { describe, expect, it } from "vitest";
import {
  currentRecipientOrderClaim,
  planCockpitRecipientOrder,
  recipientOrderLayout,
  recipientOrderSummary,
  validateRecipientOrderClaim,
} from "../../src/lib/cockpit-recipient-order-core";

const clone = () => structuredClone(currentRecipientOrderClaim()) as any;

describe("cockpit recipient order core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientOrderClaim();
    expect(validateRecipientOrderClaim(c).ok).toBe(true);
    expect(recipientOrderLayout(c)).toEqual([
      ["order-overview", "order-info"],
    ]);
    expect(recipientOrderSummary(c)).toContain("暂无接收方顺序记录");
    expect(recipientOrderSummary(c)).toContain("顺序未开通");
    expect(recipientOrderSummary(c)).toContain("身份须验证");
    expect(recipientOrderSummary(c)).toContain("顺序须提前通知");
    expect(recipientOrderSummary(c)).toContain("顺序不可篡改");
    expect(recipientOrderSummary(c)).toContain("留痕须引用原记录");
    expect(recipientOrderSummary(c)).toContain("顺序保留不清空不导出");
    expect(recipientOrderSummary(c)).toContain("顺序须钉算法");
    expect(recipientOrderSummary(c)).toContain("顺序不匹配须阻断");
    expect(recipientOrderSummary(c)).toContain("顺序从1起·顺序唯一·单调递增·撤销后不复用·不许顺序空缺重复");
    expect(recipientOrderSummary(c)).toContain("须重算比对");
    expect(recipientOrderSummary(c)).toContain("顺序稳定排序·位置连续·重排须手动确认·不许插队·不自动重排·不静默重排");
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
      c.order_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientOrderClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientOrderClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientOrderClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["order_count", -1], ["order_count", 10000],
      ["order_count", "1"], ["order_count", NaN],
      ["order_count", Infinity], ["order_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientOrderClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientOrderClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.order_count = 2; a.completed_count = 1;
    expect(validateRecipientOrderClaim(a).defects)
      .toContain("order-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientOrderClaim(b).defects)
      .toContain("hidden-empty-order-claimed");
    const d = clone();
    d.order_count = 1; d.pending_count = 1;
    expect(validateRecipientOrderClaim(d).defects)
      .toContain("no-order-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.order_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.order_count = 1; e.pending_count = 1;
    expect(validateRecipientOrderClaim(e).defects)
      .toContain("free-tier-order-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientOrderClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.order_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientOrderClaim(a);
    expect(va.defects).toContain("order-kind-mismatch");
    expect(va.defects).toContain("order-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.order_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientOrderClaim(b).defects)
      .toContain("order-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.order_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientOrderClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientOrderClaim(e).ok).toBe(false);
    const f = clone(); f.order_kind = "longer";
    expect(validateRecipientOrderClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "ordered_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientOrderClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientOrderClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientOrderClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientOrderClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "order-confirm";
    expect(validateRecipientOrderClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientOrderClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientOrderClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientOrderClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_order", "balance_not_cash",
      "order_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "order_immutable_required",
      "order_trail_required", "order_reference_required",
      "order_retention_required", "order_notice_required",
      "order_algorithm_required", "order_mismatch_blocks_required", "order_continuous_required", "order_sequence_required", "order_recompute_required", "order_start_at_one_required", "order_unique_required", "order_monotonic_required", "order_no_reuse_after_revoke_required", "order_stable_sort_required", "order_position_contiguous_required", "order_reorder_manual_confirm_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientOrderClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "order_opened",
      "clear_order_opened", "auto_charge", "auto_order",
      "cash_order_opened", "order_viewable", "export_order_opened",
      "auto_order_opened", "priority_jumping_enabled", "auto_reorder_opened", "silent_reorder_opened", "order_gap_ignored_opened", "order_gap_allowed", "order_duplicate_allowed", "order_reuse_after_revoke_enabled", "permanent_delete_on_order_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientOrderClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientOrderClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientOrderClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientOrderClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientOrderClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientOrderClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientOrderClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientOrderClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientOrderClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientOrderClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientOrderClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientOrderClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientOrderClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientOrderClaim(v).ok).toBe(false);
      expect(recipientOrderLayout(v)).toEqual([]);
      expect(recipientOrderSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientOrderLayout(c)).toEqual([]);
    expect(recipientOrderSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientOrder({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.order_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientOrder({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.order_kind).toBe("longer-cycle");
    expect(planCockpitRecipientOrder({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no order
    expect(planCockpitRecipientOrder({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientOrder({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientOrder({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
