import { describe, expect, it } from "vitest";
import {
  currentRecipientAttemptClaim,
  planCockpitRecipientAttempt,
  recipientAttemptLayout,
  recipientAttemptSummary,
  validateRecipientAttemptClaim,
} from "../../src/lib/cockpit-recipient-attempt-core";

const clone = () => structuredClone(currentRecipientAttemptClaim()) as any;

describe("cockpit recipient attempt core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientAttemptClaim();
    expect(validateRecipientAttemptClaim(c).ok).toBe(true);
    expect(recipientAttemptLayout(c)).toEqual([
      ["attempt-overview", "attempt-info"],
    ]);
    expect(recipientAttemptSummary(c)).toContain("暂无接收方尝试记录");
    expect(recipientAttemptSummary(c)).toContain("尝试处理未开通");
    expect(recipientAttemptSummary(c)).toContain("身份须验证");
    expect(recipientAttemptSummary(c)).toContain("尝试处理须提前通知");
    expect(recipientAttemptSummary(c)).toContain("尝试处理不可篡改");
    expect(recipientAttemptSummary(c)).toContain("留痕须引用原记录");
    expect(recipientAttemptSummary(c)).toContain("尝试处理保留不清空不导出");
    expect(recipientAttemptSummary(c)).toContain("形式钉死NFKC");
    expect(recipientAttemptSummary(c)).toContain("不匹配须阻断");
    expect(recipientAttemptSummary(c)).toContain("原值须保留不改写");
    expect(recipientAttemptSummary(c)).toContain("只比对规范形式");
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
      c.attempt_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientAttemptClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientAttemptClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientAttemptClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["attempt_count", -1], ["attempt_count", 10000],
      ["attempt_count", "1"], ["attempt_count", NaN],
      ["attempt_count", Infinity], ["attempt_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientAttemptClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientAttemptClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.attempt_count = 2; a.completed_count = 1;
    expect(validateRecipientAttemptClaim(a).defects)
      .toContain("attempt-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientAttemptClaim(b).defects)
      .toContain("hidden-empty-attempt-claimed");
    const d = clone();
    d.attempt_count = 1; d.pending_count = 1;
    expect(validateRecipientAttemptClaim(d).defects)
      .toContain("no-attempt-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.attempt_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.attempt_count = 1; e.pending_count = 1;
    expect(validateRecipientAttemptClaim(e).defects)
      .toContain("free-tier-attempt-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientAttemptClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.attempt_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientAttemptClaim(a);
    expect(va.defects).toContain("attempt-kind-mismatch");
    expect(va.defects).toContain("attempt-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.attempt_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientAttemptClaim(b).defects)
      .toContain("attempt-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.attempt_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientAttemptClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientAttemptClaim(e).ok).toBe(false);
    const f = clone(); f.attempt_kind = "longer";
    expect(validateRecipientAttemptClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientAttemptClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientAttemptClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientAttemptClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientAttemptClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "attempt-confirm";
    expect(validateRecipientAttemptClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientAttemptClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientAttemptClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientAttemptClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_attempt", "balance_not_cash",
      "attempt_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "attempt_immutable_required",
      "attempt_trail_required", "attempt_reference_required",
      "attempt_retention_required", "attempt_notice_required",
      "attempt_form_pinned_required", "attempt_mismatch_blocks_required", "attempt_original_preserved_required", "attempt_case_sensitive_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientAttemptClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "attempt_opened",
      "clear_attempt_opened", "auto_charge", "auto_attempt",
      "cash_attempt_opened", "attempt_viewable", "export_attempt_opened",
      "attempt_success_on_failure_opened", "permanent_delete_on_attempt_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientAttemptClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientAttemptClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientAttemptClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientAttemptClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientAttemptClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientAttemptClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientAttemptClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientAttemptClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientAttemptClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientAttemptClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientAttemptClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientAttemptClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientAttemptClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientAttemptClaim(v).ok).toBe(false);
      expect(recipientAttemptLayout(v)).toEqual([]);
      expect(recipientAttemptSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientAttemptLayout(c)).toEqual([]);
    expect(recipientAttemptSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientAttempt({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.attempt_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientAttempt({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.attempt_kind).toBe("longer-cycle");
    expect(planCockpitRecipientAttempt({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no attempt
    expect(planCockpitRecipientAttempt({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientAttempt({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientAttempt({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});

describe("recipient attempt specific", () => {
  it("pins total-capped/per-attempt/from-first/expiry-stops/remaining/propagated/monotonic", () => {
    const c:any=currentRecipientAttemptClaim();
    expect(validateRecipientAttemptClaim(c).ok).toBe(true);
    for (const k of ["attempt_form_pinned_required","attempt_number_monotonic_required","attempt_unique_id_required","attempt_idempotency_key_bound_required","attempt_outcome_classified_required","attempt_no_concurrent_duplicate_required","attempt_timeout_cancels_required","attempt_full_length_required","attempt_zero_width_stripped_required","attempt_whitespace_trimmed_required","attempt_homoglyph_rejected_required","attempt_case_sensitive_required","attempt_failure_not_success_required","attempt_original_preserved_required","attempt_canonical_only_required","attempt_not_secret_required"]) {
      expect(validateRecipientAttemptClaim({...c,[k]:false}).ok).toBe(false);
    }
    for (const k of ["attempt_value_mutated_opened","attempt_whitespace_allowed_opened","attempt_homoglyph_allowed_opened","attempt_freeform_opened","attempt_early_exit_opened","attempt_unbounded_opened","attempt_number_reuse_opened","attempt_concurrent_duplicate_opened","attempt_success_on_failure_opened"]) {
      expect(validateRecipientAttemptClaim({...c,[k]:true}).ok).toBe(false);
    }
    expect(recipientAttemptSummary(c)).toContain("形式钉死NFKC");
    expect(recipientAttemptSummary(c)).toContain("尝试序号须单调递增·每次尝试须有唯一号·每次尝试须绑幂等键·尝试结果须分类·同幂等键不许并发尝试·尝试超时须取消·尝试失败不冒充成功·不无上限尝试·不复用尝试序号·不并发重复尝试·不失败冒充成功");
    expect(recipientAttemptSummary(c)).toContain("尝试失败不冒充成功");
    expect(recipientAttemptSummary(c)).toContain("同幂等键不许并发尝试");
    expect(recipientAttemptSummary(c)).toContain("尝试序号须单调递增·每次尝试须有唯一号·每次尝试须绑幂等键");
    expect(recipientAttemptSummary(c)).toContain("不无上限尝试");
    expect(recipientAttemptSummary(c)).toContain("不复用尝试序号");
    expect(recipientAttemptSummary(c)).toContain("须全长比对不许短路截断");
    expect(recipientAttemptSummary(c)).toContain("零宽须剥离");
    expect(recipientAttemptSummary(c)).toContain("同形字须拒");
    expect(recipientAttemptSummary(c)).toContain("大小写敏感");
    expect(recipientAttemptSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(recipientAttemptSummary(c)).toContain("尝试处理须幂等");
  });
});
