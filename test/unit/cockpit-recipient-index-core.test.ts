import { describe, expect, it } from "vitest";
import {
  currentRecipientIndexClaim,
  planCockpitRecipientIndex,
  recipientIndexLayout,
  recipientIndexSummary,
  validateRecipientIndexClaim,
} from "../../src/lib/cockpit-recipient-index-core";

const clone = () => structuredClone(currentRecipientIndexClaim()) as any;

describe("cockpit recipient index core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientIndexClaim();
    expect(validateRecipientIndexClaim(c).ok).toBe(true);
    expect(recipientIndexLayout(c)).toEqual([
      ["index-overview", "index-info"],
    ]);
    expect(recipientIndexSummary(c)).toContain("暂无接收方索引记录");
    expect(recipientIndexSummary(c)).toContain("索引未开通");
    expect(recipientIndexSummary(c)).toContain("身份须验证");
    expect(recipientIndexSummary(c)).toContain("索引须提前通知");
    expect(recipientIndexSummary(c)).toContain("索引键须唯一");
    expect(recipientIndexSummary(c)).toContain("索引须指向源记录");
    expect(recipientIndexSummary(c)).toContain("过期索引须阻断");
    expect(recipientIndexSummary(c)).toContain("索引不作源数据");
    expect(recipientIndexSummary(c)).toContain("索引不可篡改");
    expect(recipientIndexSummary(c)).toContain("留痕须引用原记录");
    expect(recipientIndexSummary(c)).toContain("索引保留不清空不导出");
    expect(recipientIndexSummary(c)).toContain("索引须钉算法");
    expect(recipientIndexSummary(c)).toContain("索引不匹配须阻断");
    expect(recipientIndexSummary(c)).toContain("索引从1起·索引唯一·单调递增·撤销后不复用·不许索引空缺重复");
    expect(recipientIndexSummary(c)).toContain("须重算比对");
    expect(recipientIndexSummary(c)).toContain("索引稳定索引排序·位置连续·重建索引须手动确认·不许插队·不自动重建索引·不静默重建索引");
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
      c.index_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientIndexClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientIndexClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientIndexClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["index_count", -1], ["index_count", 10000],
      ["index_count", "1"], ["index_count", NaN],
      ["index_count", Infinity], ["index_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientIndexClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientIndexClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.index_count = 2; a.completed_count = 1;
    expect(validateRecipientIndexClaim(a).defects)
      .toContain("index-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientIndexClaim(b).defects)
      .toContain("hidden-empty-index-claimed");
    const d = clone();
    d.index_count = 1; d.pending_count = 1;
    expect(validateRecipientIndexClaim(d).defects)
      .toContain("no-index-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.index_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.index_count = 1; e.pending_count = 1;
    expect(validateRecipientIndexClaim(e).defects)
      .toContain("free-tier-index-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientIndexClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.index_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientIndexClaim(a);
    expect(va.defects).toContain("index-kind-mismatch");
    expect(va.defects).toContain("index-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.index_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientIndexClaim(b).defects)
      .toContain("index-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.index_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientIndexClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientIndexClaim(e).ok).toBe(false);
    const f = clone(); f.index_kind = "longer";
    expect(validateRecipientIndexClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "indexed_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientIndexClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientIndexClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientIndexClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientIndexClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "index-confirm";
    expect(validateRecipientIndexClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientIndexClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientIndexClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientIndexClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_index", "balance_not_cash",
      "index_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "index_immutable_required",
      "index_trail_required", "index_reference_required",
      "index_retention_required", "index_notice_required",
      "index_algorithm_required", "index_mismatch_blocks_required", "index_continuous_required", "index_sequence_required", "index_recompute_required", "index_start_at_one_required", "index_unique_required", "index_monotonic_required", "index_no_reuse_after_revoke_required", "index_stable_sort_required", "index_position_contiguous_required", "index_reindex_manual_confirm_required", "index_key_unique_required", "index_points_to_source_required", "index_stale_blocks_required", "index_rebuild_manual_confirm_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientIndexClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "index_opened",
      "clear_index_opened", "auto_charge", "auto_index",
      "cash_index_opened", "index_viewable", "export_index_opened",
      "auto_index_opened", "priority_jumping_enabled", "auto_reindex_opened", "silent_reindex_opened", "auto_rebuild_index_opened", "index_as_source_opened", "index_gap_ignored_opened", "index_gap_allowed", "index_duplicate_allowed", "index_reuse_after_revoke_enabled", "permanent_delete_on_index_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientIndexClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientIndexClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientIndexClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientIndexClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientIndexClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientIndexClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientIndexClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientIndexClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientIndexClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientIndexClaim(h).ok).toBe(false);
  });
  it("section index/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientIndexClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientIndexClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientIndexClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientIndexClaim(v).ok).toBe(false);
      expect(recipientIndexLayout(v)).toEqual([]);
      expect(recipientIndexSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientIndexLayout(c)).toEqual([]);
    expect(recipientIndexSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientIndex({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.index_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientIndex({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.index_kind).toBe("longer-cycle");
    expect(planCockpitRecipientIndex({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no index
    expect(planCockpitRecipientIndex({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientIndex({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientIndex({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
