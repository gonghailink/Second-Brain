import { describe, expect, it } from "vitest";
import {
  currentRecipientLeakClaim,
  planCockpitRecipientLeak,
  recipientLeakLayout,
  recipientLeakSummary,
  validateRecipientLeakClaim,
} from "../../src/lib/cockpit-recipient-leak-core";

const clone = () => structuredClone(currentRecipientLeakClaim()) as any;

describe("cockpit recipient leak core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientLeakClaim();
    expect(validateRecipientLeakClaim(c).ok).toBe(true);
    expect(recipientLeakLayout(c)).toEqual([
      ["leak-overview", "leak-info"],
    ]);
    expect(recipientLeakSummary(c)).toContain("暂无接收方防泄漏记录");
    expect(recipientLeakSummary(c)).toContain("防泄漏未开通");
    expect(recipientLeakSummary(c)).toContain("身份须验证");
    expect(recipientLeakSummary(c)).toContain("防泄漏须提前通知");
    expect(recipientLeakSummary(c)).toContain("防泄漏不可篡改");
    expect(recipientLeakSummary(c)).toContain("留痕须引用原记录");
    expect(recipientLeakSummary(c)).toContain("防泄漏保留不清空不导出");
    expect(recipientLeakSummary(c)).toContain("形式钉死NFKC");
    expect(recipientLeakSummary(c)).toContain("不匹配须阻断");
    expect(recipientLeakSummary(c)).toContain("原值须保留不改写");
    expect(recipientLeakSummary(c)).toContain("只比对规范形式");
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
      c.leak_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientLeakClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientLeakClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientLeakClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["leak_count", -1], ["leak_count", 10000],
      ["leak_count", "1"], ["leak_count", NaN],
      ["leak_count", Infinity], ["leak_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientLeakClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientLeakClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.leak_count = 2; a.completed_count = 1;
    expect(validateRecipientLeakClaim(a).defects)
      .toContain("leak-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientLeakClaim(b).defects)
      .toContain("hidden-empty-leak-claimed");
    const d = clone();
    d.leak_count = 1; d.pending_count = 1;
    expect(validateRecipientLeakClaim(d).defects)
      .toContain("no-leak-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.leak_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.leak_count = 1; e.pending_count = 1;
    expect(validateRecipientLeakClaim(e).defects)
      .toContain("free-tier-leak-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientLeakClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.leak_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientLeakClaim(a);
    expect(va.defects).toContain("leak-kind-mismatch");
    expect(va.defects).toContain("leak-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.leak_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientLeakClaim(b).defects)
      .toContain("leak-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.leak_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientLeakClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientLeakClaim(e).ok).toBe(false);
    const f = clone(); f.leak_kind = "longer";
    expect(validateRecipientLeakClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientLeakClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientLeakClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientLeakClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientLeakClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "leak-confirm";
    expect(validateRecipientLeakClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientLeakClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientLeakClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientLeakClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_leak", "balance_not_cash",
      "leak_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "leak_immutable_required",
      "leak_trail_required", "leak_reference_required",
      "leak_retention_required", "leak_notice_required",
      "leak_form_pinned_required", "leak_mismatch_blocks_required", "leak_original_preserved_required", "leak_case_sensitive_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientLeakClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "leak_opened",
      "clear_leak_opened", "auto_charge", "auto_leak",
      "cash_leak_opened", "leak_viewable", "export_leak_opened",
      "auto_leak_opened", "permanent_delete_on_leak_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientLeakClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientLeakClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientLeakClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientLeakClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientLeakClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientLeakClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientLeakClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientLeakClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientLeakClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientLeakClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientLeakClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientLeakClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientLeakClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientLeakClaim(v).ok).toBe(false);
      expect(recipientLeakLayout(v)).toEqual([]);
      expect(recipientLeakSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientLeakLayout(c)).toEqual([]);
    expect(recipientLeakSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientLeak({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.leak_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientLeak({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.leak_kind).toBe("longer-cycle");
    expect(planCockpitRecipientLeak({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no leak
    expect(planCockpitRecipientLeak({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientLeak({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientLeak({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});

describe("recipient leak specific", () => {
  it("pins table/NFKC/zero-width/trim/leak/case-leak/collision/idempotent/original/leak-only", () => {
    const c:any=currentRecipientLeakClaim();
    expect(validateRecipientLeakClaim(c).ok).toBe(true);
    for (const k of ["leak_form_pinned_required","leak_no_timing_leak_required","leak_no_error_detail_leak_required","leak_no_existence_leak_required","leak_no_log_leak_required","leak_no_response_leak_required","leak_full_length_required","leak_zero_width_stripped_required","leak_whitespace_trimmed_required","leak_homoglyph_rejected_required","leak_case_sensitive_required","leak_idempotent_required","leak_original_preserved_required","leak_canonical_only_required","leak_not_secret_required"]) {
      expect(validateRecipientLeakClaim({...c,[k]:false}).ok).toBe(false);
    }
    for (const k of ["leak_value_mutated_opened","leak_whitespace_allowed_opened","leak_homoglyph_allowed_opened","leak_freeform_opened","leak_early_exit_opened","leak_timing_leak_opened","leak_position_leak_opened","leak_secret_branch_opened"]) {
      expect(validateRecipientLeakClaim({...c,[k]:true}).ok).toBe(false);
    }
    expect(recipientLeakSummary(c)).toContain("形式钉死NFKC");
    expect(recipientLeakSummary(c)).toContain("防泄漏须防时序泄漏·错误信息不泄漏细节·存在性不泄漏须哑比对·日志不泄漏秘密·响应不区分不泄漏·不许位置泄漏");
    expect(recipientLeakSummary(c)).toContain("错误信息不泄漏细节");
    expect(recipientLeakSummary(c)).toContain("存在性不泄漏须哑比对");
    expect(recipientLeakSummary(c)).toContain("日志不泄漏秘密");
    expect(recipientLeakSummary(c)).toContain("不许位置泄漏");
    expect(recipientLeakSummary(c)).toContain("须全长比对不许短路截断");
    expect(recipientLeakSummary(c)).toContain("零宽须剥离");
    expect(recipientLeakSummary(c)).toContain("同形字须拒");
    expect(recipientLeakSummary(c)).toContain("大小写敏感");
    expect(recipientLeakSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(recipientLeakSummary(c)).toContain("防泄漏须幂等");
  });
});
