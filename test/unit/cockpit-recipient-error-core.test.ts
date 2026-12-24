import { describe, expect, it } from "vitest";
import {
  currentRecipientErrorClaim,
  planCockpitRecipientError,
  recipientErrorLayout,
  recipientErrorSummary,
  validateRecipientErrorClaim,
} from "../../src/lib/cockpit-recipient-error-core";

const clone = () => structuredClone(currentRecipientErrorClaim()) as any;

describe("cockpit recipient error core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientErrorClaim();
    expect(validateRecipientErrorClaim(c).ok).toBe(true);
    expect(recipientErrorLayout(c)).toEqual([
      ["error-overview", "error-info"],
    ]);
    expect(recipientErrorSummary(c)).toContain("暂无接收方错误记录");
    expect(recipientErrorSummary(c)).toContain("错误处理未开通");
    expect(recipientErrorSummary(c)).toContain("身份须验证");
    expect(recipientErrorSummary(c)).toContain("错误处理须提前通知");
    expect(recipientErrorSummary(c)).toContain("错误处理不可篡改");
    expect(recipientErrorSummary(c)).toContain("留痕须引用原记录");
    expect(recipientErrorSummary(c)).toContain("错误处理保留不清空不导出");
    expect(recipientErrorSummary(c)).toContain("形式钉死NFKC");
    expect(recipientErrorSummary(c)).toContain("不匹配须阻断");
    expect(recipientErrorSummary(c)).toContain("原值须保留不改写");
    expect(recipientErrorSummary(c)).toContain("只比对规范形式");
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
      c.error_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientErrorClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientErrorClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientErrorClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["error_count", -1], ["error_count", 10000],
      ["error_count", "1"], ["error_count", NaN],
      ["error_count", Infinity], ["error_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientErrorClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientErrorClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.error_count = 2; a.completed_count = 1;
    expect(validateRecipientErrorClaim(a).defects)
      .toContain("error-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientErrorClaim(b).defects)
      .toContain("hidden-empty-error-claimed");
    const d = clone();
    d.error_count = 1; d.pending_count = 1;
    expect(validateRecipientErrorClaim(d).defects)
      .toContain("no-error-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.error_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.error_count = 1; e.pending_count = 1;
    expect(validateRecipientErrorClaim(e).defects)
      .toContain("free-tier-error-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientErrorClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.error_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientErrorClaim(a);
    expect(va.defects).toContain("error-kind-mismatch");
    expect(va.defects).toContain("error-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.error_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientErrorClaim(b).defects)
      .toContain("error-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.error_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientErrorClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientErrorClaim(e).ok).toBe(false);
    const f = clone(); f.error_kind = "longer";
    expect(validateRecipientErrorClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientErrorClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientErrorClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientErrorClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientErrorClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "error-confirm";
    expect(validateRecipientErrorClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientErrorClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientErrorClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientErrorClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_error", "balance_not_cash",
      "error_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "error_immutable_required",
      "error_trail_required", "error_reference_required",
      "error_retention_required", "error_notice_required",
      "error_form_pinned_required", "error_mismatch_blocks_required", "error_original_preserved_required", "error_case_sensitive_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientErrorClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "error_opened",
      "clear_error_opened", "auto_charge", "auto_error",
      "cash_error_opened", "error_viewable", "export_error_opened",
      "auto_error_opened", "permanent_delete_on_error_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientErrorClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientErrorClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientErrorClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientErrorClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientErrorClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientErrorClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientErrorClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientErrorClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientErrorClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientErrorClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientErrorClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientErrorClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientErrorClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientErrorClaim(v).ok).toBe(false);
      expect(recipientErrorLayout(v)).toEqual([]);
      expect(recipientErrorSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientErrorLayout(c)).toEqual([]);
    expect(recipientErrorSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientError({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.error_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientError({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.error_kind).toBe("longer-cycle");
    expect(planCockpitRecipientError({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no error
    expect(planCockpitRecipientError({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientError({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientError({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});

describe("recipient error specific", () => {
  it("pins uniform/no-detail/no-existence/redacted/code/retryable", () => {
    const c:any=currentRecipientErrorClaim();
    expect(validateRecipientErrorClaim(c).ok).toBe(true);
    for (const k of ["error_form_pinned_required","error_uniform_message_required","error_no_detail_required","error_no_existence_distinction_required","error_log_redacted_required","error_code_pinned_required","error_retryable_classified_required","error_full_length_required","error_zero_width_stripped_required","error_whitespace_trimmed_required","error_homoglyph_rejected_required","error_case_sensitive_required","error_idempotent_required","error_original_preserved_required","error_canonical_only_required","error_not_secret_required"]) {
      expect(validateRecipientErrorClaim({...c,[k]:false}).ok).toBe(false);
    }
    for (const k of ["error_value_mutated_opened","error_whitespace_allowed_opened","error_homoglyph_allowed_opened","error_freeform_opened","error_early_exit_opened","error_stack_shown_opened","error_detail_shown_opened","error_existence_distinction_opened"]) {
      expect(validateRecipientErrorClaim({...c,[k]:true}).ok).toBe(false);
    }
    expect(recipientErrorSummary(c)).toContain("形式钉死NFKC");
    expect(recipientErrorSummary(c)).toContain("错误信息统一不泄漏细节·错误码钉死·错误不区分存在性·错误不含堆栈·错误日志须脱敏·错误须可重试分类");
    expect(recipientErrorSummary(c)).toContain("错误码钉死");
    expect(recipientErrorSummary(c)).toContain("错误不区分存在性");
    expect(recipientErrorSummary(c)).toContain("错误日志须脱敏");
    expect(recipientErrorSummary(c)).toContain("错误不含堆栈");
    expect(recipientErrorSummary(c)).toContain("错误须可重试分类");
    expect(recipientErrorSummary(c)).toContain("须全长比对不许短路截断");
    expect(recipientErrorSummary(c)).toContain("零宽须剥离");
    expect(recipientErrorSummary(c)).toContain("同形字须拒");
    expect(recipientErrorSummary(c)).toContain("大小写敏感");
    expect(recipientErrorSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(recipientErrorSummary(c)).toContain("错误处理须幂等");
  });
});
