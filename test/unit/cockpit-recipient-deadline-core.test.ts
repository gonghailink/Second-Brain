import { describe, expect, it } from "vitest";
import {
  currentRecipientDeadlineClaim,
  planCockpitRecipientDeadline,
  recipientDeadlineLayout,
  recipientDeadlineSummary,
  validateRecipientDeadlineClaim,
} from "../../src/lib/cockpit-recipient-deadline-core";

const clone = () => structuredClone(currentRecipientDeadlineClaim()) as any;

describe("cockpit recipient deadline core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientDeadlineClaim();
    expect(validateRecipientDeadlineClaim(c).ok).toBe(true);
    expect(recipientDeadlineLayout(c)).toEqual([
      ["deadline-overview", "deadline-info"],
    ]);
    expect(recipientDeadlineSummary(c)).toContain("暂无接收方期限记录");
    expect(recipientDeadlineSummary(c)).toContain("期限处理未开通");
    expect(recipientDeadlineSummary(c)).toContain("身份须验证");
    expect(recipientDeadlineSummary(c)).toContain("期限处理须提前通知");
    expect(recipientDeadlineSummary(c)).toContain("期限处理不可篡改");
    expect(recipientDeadlineSummary(c)).toContain("留痕须引用原记录");
    expect(recipientDeadlineSummary(c)).toContain("期限处理保留不清空不导出");
    expect(recipientDeadlineSummary(c)).toContain("形式钉死NFKC");
    expect(recipientDeadlineSummary(c)).toContain("不匹配须阻断");
    expect(recipientDeadlineSummary(c)).toContain("原值须保留不改写");
    expect(recipientDeadlineSummary(c)).toContain("只比对规范形式");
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
      c.deadline_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientDeadlineClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientDeadlineClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientDeadlineClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["deadline_count", -1], ["deadline_count", 10000],
      ["deadline_count", "1"], ["deadline_count", NaN],
      ["deadline_count", Infinity], ["deadline_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientDeadlineClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientDeadlineClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.deadline_count = 2; a.completed_count = 1;
    expect(validateRecipientDeadlineClaim(a).defects)
      .toContain("deadline-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientDeadlineClaim(b).defects)
      .toContain("hidden-empty-deadline-claimed");
    const d = clone();
    d.deadline_count = 1; d.pending_count = 1;
    expect(validateRecipientDeadlineClaim(d).defects)
      .toContain("no-deadline-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.deadline_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.deadline_count = 1; e.pending_count = 1;
    expect(validateRecipientDeadlineClaim(e).defects)
      .toContain("free-tier-deadline-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientDeadlineClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.deadline_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientDeadlineClaim(a);
    expect(va.defects).toContain("deadline-kind-mismatch");
    expect(va.defects).toContain("deadline-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.deadline_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientDeadlineClaim(b).defects)
      .toContain("deadline-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.deadline_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientDeadlineClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientDeadlineClaim(e).ok).toBe(false);
    const f = clone(); f.deadline_kind = "longer";
    expect(validateRecipientDeadlineClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientDeadlineClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientDeadlineClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientDeadlineClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientDeadlineClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "deadline-confirm";
    expect(validateRecipientDeadlineClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientDeadlineClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientDeadlineClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientDeadlineClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_deadline", "balance_not_cash",
      "deadline_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "deadline_immutable_required",
      "deadline_trail_required", "deadline_reference_required",
      "deadline_retention_required", "deadline_notice_required",
      "deadline_form_pinned_required", "deadline_mismatch_blocks_required", "deadline_original_preserved_required", "deadline_case_sensitive_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientDeadlineClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "deadline_opened",
      "clear_deadline_opened", "auto_charge", "auto_deadline",
      "cash_deadline_opened", "deadline_viewable", "export_deadline_opened",
      "deadline_reset_opened", "permanent_delete_on_deadline_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientDeadlineClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientDeadlineClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientDeadlineClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientDeadlineClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientDeadlineClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientDeadlineClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientDeadlineClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientDeadlineClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientDeadlineClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientDeadlineClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientDeadlineClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientDeadlineClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientDeadlineClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientDeadlineClaim(v).ok).toBe(false);
      expect(recipientDeadlineLayout(v)).toEqual([]);
      expect(recipientDeadlineSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientDeadlineLayout(c)).toEqual([]);
    expect(recipientDeadlineSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientDeadline({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.deadline_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientDeadline({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.deadline_kind).toBe("longer-cycle");
    expect(planCockpitRecipientDeadline({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no deadline
    expect(planCockpitRecipientDeadline({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientDeadline({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientDeadline({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});

describe("recipient deadline specific", () => {
  it("pins total-capped/per-attempt/from-first/expiry-stops/remaining/propagated/monotonic", () => {
    const c:any=currentRecipientDeadlineClaim();
    expect(validateRecipientDeadlineClaim(c).ok).toBe(true);
    for (const k of ["deadline_form_pinned_required","deadline_total_capped_required","deadline_per_attempt_pinned_required","deadline_from_first_attempt_required","deadline_expiry_stops_retry_required","deadline_remaining_decreasing_required","deadline_propagated_required","deadline_full_length_required","deadline_zero_width_stripped_required","deadline_whitespace_trimmed_required","deadline_homoglyph_rejected_required","deadline_case_sensitive_required","deadline_monotonic_clock_required","deadline_original_preserved_required","deadline_canonical_only_required","deadline_not_secret_required"]) {
      expect(validateRecipientDeadlineClaim({...c,[k]:false}).ok).toBe(false);
    }
    for (const k of ["deadline_value_mutated_opened","deadline_whitespace_allowed_opened","deadline_homoglyph_allowed_opened","deadline_freeform_opened","deadline_early_exit_opened","deadline_unbounded_opened","deadline_auto_extend_opened","deadline_retry_after_expiry_opened","deadline_reset_opened"]) {
      expect(validateRecipientDeadlineClaim({...c,[k]:true}).ok).toBe(false);
    }
    expect(recipientDeadlineSummary(c)).toContain("形式钉死NFKC");
    expect(recipientDeadlineSummary(c)).toContain("总期限须有上限·单次尝试期限须钉死·期限须从首次尝试起算·期限到期须停止重试·剩余期限须递减·期限须传播给下游·时钟须单调·不无期限重试·不自动延长·不到期后继续重试·不重置期限");
    expect(recipientDeadlineSummary(c)).toContain("时钟须单调");
    expect(recipientDeadlineSummary(c)).toContain("期限到期须停止重试");
    expect(recipientDeadlineSummary(c)).toContain("总期限须有上限·单次尝试期限须钉死·期限须从首次尝试起算");
    expect(recipientDeadlineSummary(c)).toContain("不无期限重试");
    expect(recipientDeadlineSummary(c)).toContain("不重置期限");
    expect(recipientDeadlineSummary(c)).toContain("须全长比对不许短路截断");
    expect(recipientDeadlineSummary(c)).toContain("零宽须剥离");
    expect(recipientDeadlineSummary(c)).toContain("同形字须拒");
    expect(recipientDeadlineSummary(c)).toContain("大小写敏感");
    expect(recipientDeadlineSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(recipientDeadlineSummary(c)).toContain("期限处理须幂等");
  });
});
