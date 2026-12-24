import { describe, expect, it } from "vitest";
import {
  currentRecipientBackoffClaim,
  planCockpitRecipientBackoff,
  recipientBackoffLayout,
  recipientBackoffSummary,
  validateRecipientBackoffClaim,
} from "../../src/lib/cockpit-recipient-backoff-core";

const clone = () => structuredClone(currentRecipientBackoffClaim()) as any;

describe("cockpit recipient backoff core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientBackoffClaim();
    expect(validateRecipientBackoffClaim(c).ok).toBe(true);
    expect(recipientBackoffLayout(c)).toEqual([
      ["backoff-overview", "backoff-info"],
    ]);
    expect(recipientBackoffSummary(c)).toContain("暂无接收方退避记录");
    expect(recipientBackoffSummary(c)).toContain("退避处理未开通");
    expect(recipientBackoffSummary(c)).toContain("身份须验证");
    expect(recipientBackoffSummary(c)).toContain("退避处理须提前通知");
    expect(recipientBackoffSummary(c)).toContain("退避处理不可篡改");
    expect(recipientBackoffSummary(c)).toContain("留痕须引用原记录");
    expect(recipientBackoffSummary(c)).toContain("退避处理保留不清空不导出");
    expect(recipientBackoffSummary(c)).toContain("形式钉死NFKC");
    expect(recipientBackoffSummary(c)).toContain("不匹配须阻断");
    expect(recipientBackoffSummary(c)).toContain("原值须保留不改写");
    expect(recipientBackoffSummary(c)).toContain("只比对规范形式");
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
      c.backoff_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientBackoffClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientBackoffClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientBackoffClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["backoff_count", -1], ["backoff_count", 10000],
      ["backoff_count", "1"], ["backoff_count", NaN],
      ["backoff_count", Infinity], ["backoff_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientBackoffClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientBackoffClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.backoff_count = 2; a.completed_count = 1;
    expect(validateRecipientBackoffClaim(a).defects)
      .toContain("backoff-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientBackoffClaim(b).defects)
      .toContain("hidden-empty-backoff-claimed");
    const d = clone();
    d.backoff_count = 1; d.pending_count = 1;
    expect(validateRecipientBackoffClaim(d).defects)
      .toContain("no-backoff-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.backoff_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.backoff_count = 1; e.pending_count = 1;
    expect(validateRecipientBackoffClaim(e).defects)
      .toContain("free-tier-backoff-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientBackoffClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.backoff_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientBackoffClaim(a);
    expect(va.defects).toContain("backoff-kind-mismatch");
    expect(va.defects).toContain("backoff-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.backoff_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientBackoffClaim(b).defects)
      .toContain("backoff-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.backoff_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientBackoffClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientBackoffClaim(e).ok).toBe(false);
    const f = clone(); f.backoff_kind = "longer";
    expect(validateRecipientBackoffClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientBackoffClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientBackoffClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientBackoffClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientBackoffClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "backoff-confirm";
    expect(validateRecipientBackoffClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientBackoffClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientBackoffClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientBackoffClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_backoff", "balance_not_cash",
      "backoff_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "backoff_immutable_required",
      "backoff_trail_required", "backoff_reference_required",
      "backoff_retention_required", "backoff_notice_required",
      "backoff_form_pinned_required", "backoff_mismatch_blocks_required", "backoff_original_preserved_required", "backoff_case_sensitive_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientBackoffClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "backoff_opened",
      "clear_backoff_opened", "auto_charge", "auto_backoff",
      "cash_backoff_opened", "backoff_viewable", "export_backoff_opened",
      "backoff_no_jitter_opened", "permanent_delete_on_backoff_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientBackoffClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientBackoffClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientBackoffClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientBackoffClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientBackoffClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientBackoffClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientBackoffClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientBackoffClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientBackoffClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientBackoffClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientBackoffClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientBackoffClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientBackoffClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientBackoffClaim(v).ok).toBe(false);
      expect(recipientBackoffLayout(v)).toEqual([]);
      expect(recipientBackoffSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientBackoffLayout(c)).toEqual([]);
    expect(recipientBackoffSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientBackoff({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.backoff_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientBackoff({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.backoff_kind).toBe("longer-cycle");
    expect(planCockpitRecipientBackoff({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no backoff
    expect(planCockpitRecipientBackoff({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientBackoff({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientBackoff({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});

describe("recipient backoff specific", () => {
  it("pins bounded/backoff/jitter/idempotency/only-backoffable/deadline", () => {
    const c:any=currentRecipientBackoffClaim();
    expect(validateRecipientBackoffClaim(c).ok).toBe(true);
    for (const k of ["backoff_form_pinned_required","backoff_exponential_required","backoff_base_delay_pinned_required","backoff_full_jitter_required","backoff_max_delay_capped_required","backoff_multiplier_pinned_required","backoff_respect_retry_after_required","backoff_full_length_required","backoff_zero_width_stripped_required","backoff_whitespace_trimmed_required","backoff_homoglyph_rejected_required","backoff_case_sensitive_required","backoff_monotonic_required","backoff_original_preserved_required","backoff_canonical_only_required","backoff_not_secret_required"]) {
      expect(validateRecipientBackoffClaim({...c,[k]:false}).ok).toBe(false);
    }
    for (const k of ["backoff_value_mutated_opened","backoff_whitespace_allowed_opened","backoff_homoglyph_allowed_opened","backoff_freeform_opened","backoff_early_exit_opened","backoff_fixed_interval_opened","backoff_immediate_opened","backoff_unbounded_delay_opened"]) {
      expect(validateRecipientBackoffClaim({...c,[k]:true}).ok).toBe(false);
    }
    expect(recipientBackoffSummary(c)).toContain("形式钉死NFKC");
    expect(recipientBackoffSummary(c)).toContain("退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·须全抖动·须尊重Retry-After·延迟单调不减·不固定间隔·不立即重试·不无上限延迟·不无抖动");
    expect(recipientBackoffSummary(c)).toContain("须尊重Retry-After");
    expect(recipientBackoffSummary(c)).toContain("倍率须钉死");
    expect(recipientBackoffSummary(c)).toContain("基延迟须钉死·最大延迟须封顶·倍率须钉死·须全抖动");
    expect(recipientBackoffSummary(c)).toContain("不固定间隔");
    expect(recipientBackoffSummary(c)).toContain("不无上限延迟");
    expect(recipientBackoffSummary(c)).toContain("须全长比对不许短路截断");
    expect(recipientBackoffSummary(c)).toContain("零宽须剥离");
    expect(recipientBackoffSummary(c)).toContain("同形字须拒");
    expect(recipientBackoffSummary(c)).toContain("大小写敏感");
    expect(recipientBackoffSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(recipientBackoffSummary(c)).toContain("退避处理须幂等");
  });
});
