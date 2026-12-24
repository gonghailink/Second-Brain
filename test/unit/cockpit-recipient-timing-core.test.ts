import { describe, expect, it } from "vitest";
import {
  currentRecipientTimingClaim,
  planCockpitRecipientTiming,
  recipientTimingLayout,
  recipientTimingSummary,
  validateRecipientTimingClaim,
} from "../../src/lib/cockpit-recipient-timing-core";

const clone = () => structuredClone(currentRecipientTimingClaim()) as any;

describe("cockpit recipient timing core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientTimingClaim();
    expect(validateRecipientTimingClaim(c).ok).toBe(true);
    expect(recipientTimingLayout(c)).toEqual([
      ["timing-overview", "timing-info"],
    ]);
    expect(recipientTimingSummary(c)).toContain("暂无接收方时序记录");
    expect(recipientTimingSummary(c)).toContain("时序未开通");
    expect(recipientTimingSummary(c)).toContain("身份须验证");
    expect(recipientTimingSummary(c)).toContain("时序须提前通知");
    expect(recipientTimingSummary(c)).toContain("时序不可篡改");
    expect(recipientTimingSummary(c)).toContain("留痕须引用原记录");
    expect(recipientTimingSummary(c)).toContain("时序保留不清空不导出");
    expect(recipientTimingSummary(c)).toContain("形式钉死NFKC");
    expect(recipientTimingSummary(c)).toContain("不匹配须阻断");
    expect(recipientTimingSummary(c)).toContain("原值须保留不改写");
    expect(recipientTimingSummary(c)).toContain("只比对规范形式");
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
      c.timing_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientTimingClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientTimingClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientTimingClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["timing_count", -1], ["timing_count", 10000],
      ["timing_count", "1"], ["timing_count", NaN],
      ["timing_count", Infinity], ["timing_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientTimingClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientTimingClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.timing_count = 2; a.completed_count = 1;
    expect(validateRecipientTimingClaim(a).defects)
      .toContain("timing-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientTimingClaim(b).defects)
      .toContain("hidden-empty-timing-claimed");
    const d = clone();
    d.timing_count = 1; d.pending_count = 1;
    expect(validateRecipientTimingClaim(d).defects)
      .toContain("no-timing-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.timing_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.timing_count = 1; e.pending_count = 1;
    expect(validateRecipientTimingClaim(e).defects)
      .toContain("free-tier-timing-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientTimingClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.timing_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientTimingClaim(a);
    expect(va.defects).toContain("timing-kind-mismatch");
    expect(va.defects).toContain("timing-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.timing_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientTimingClaim(b).defects)
      .toContain("timing-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.timing_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientTimingClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientTimingClaim(e).ok).toBe(false);
    const f = clone(); f.timing_kind = "longer";
    expect(validateRecipientTimingClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientTimingClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientTimingClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientTimingClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientTimingClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "timing-confirm";
    expect(validateRecipientTimingClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientTimingClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientTimingClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientTimingClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_timing", "balance_not_cash",
      "timing_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "timing_immutable_required",
      "timing_trail_required", "timing_reference_required",
      "timing_retention_required", "timing_notice_required",
      "timing_form_pinned_required", "timing_mismatch_blocks_required", "timing_original_preserved_required", "timing_case_sensitive_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientTimingClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "timing_opened",
      "clear_timing_opened", "auto_charge", "auto_timing",
      "cash_timing_opened", "timing_viewable", "export_timing_opened",
      "auto_timing_opened", "permanent_delete_on_timing_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientTimingClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientTimingClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientTimingClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientTimingClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientTimingClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientTimingClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientTimingClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientTimingClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientTimingClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientTimingClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientTimingClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientTimingClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientTimingClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientTimingClaim(v).ok).toBe(false);
      expect(recipientTimingLayout(v)).toEqual([]);
      expect(recipientTimingSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientTimingLayout(c)).toEqual([]);
    expect(recipientTimingSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientTiming({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.timing_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientTiming({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.timing_kind).toBe("longer-cycle");
    expect(planCockpitRecipientTiming({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no timing
    expect(planCockpitRecipientTiming({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientTiming({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientTiming({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});

describe("recipient timing specific", () => {
  it("pins table/NFKC/zero-width/trim/timing/case-timing/collision/idempotent/original/timing-only", () => {
    const c:any=currentRecipientTimingClaim();
    expect(validateRecipientTimingClaim(c).ok).toBe(true);
    for (const k of ["timing_form_pinned_required","timing_constant_time_required","timing_equal_work_required","timing_dummy_compare_required","timing_branchless_required","timing_length_independent_required","timing_full_length_required","timing_zero_width_stripped_required","timing_whitespace_trimmed_required","timing_homoglyph_rejected_required","timing_case_sensitive_required","timing_idempotent_required","timing_original_preserved_required","timing_canonical_only_required","timing_not_secret_required"]) {
      expect(validateRecipientTimingClaim({...c,[k]:false}).ok).toBe(false);
    }
    for (const k of ["timing_value_mutated_opened","timing_whitespace_allowed_opened","timing_homoglyph_allowed_opened","timing_freeform_opened","timing_early_exit_opened","timing_leak_opened","timing_position_leak_opened","timing_secret_branch_opened"]) {
      expect(validateRecipientTimingClaim({...c,[k]:true}).ok).toBe(false);
    }
    expect(recipientTimingSummary(c)).toContain("形式钉死NFKC");
    expect(recipientTimingSummary(c)).toContain("时序须恒定时间防时序泄漏·无论匹配位置工作量恒等·缺失也须哑比对·无秘密相关分支·耗时不随匹配长度变·不许位置泄漏");
    expect(recipientTimingSummary(c)).toContain("无论匹配位置工作量恒等");
    expect(recipientTimingSummary(c)).toContain("缺失也须哑比对");
    expect(recipientTimingSummary(c)).toContain("无秘密相关分支");
    expect(recipientTimingSummary(c)).toContain("不许位置泄漏");
    expect(recipientTimingSummary(c)).toContain("须全长比对不许短路截断");
    expect(recipientTimingSummary(c)).toContain("零宽须剥离");
    expect(recipientTimingSummary(c)).toContain("同形字须拒");
    expect(recipientTimingSummary(c)).toContain("大小写敏感");
    expect(recipientTimingSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(recipientTimingSummary(c)).toContain("时序须幂等");
  });
});
