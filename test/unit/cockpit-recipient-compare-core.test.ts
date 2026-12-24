import { describe, expect, it } from "vitest";
import {
  currentRecipientCompareClaim,
  planCockpitRecipientCompare,
  recipientCompareLayout,
  recipientCompareSummary,
  validateRecipientCompareClaim,
} from "../../src/lib/cockpit-recipient-compare-core";

const clone = () => structuredClone(currentRecipientCompareClaim()) as any;

describe("cockpit recipient compare core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientCompareClaim();
    expect(validateRecipientCompareClaim(c).ok).toBe(true);
    expect(recipientCompareLayout(c)).toEqual([
      ["compare-overview", "compare-info"],
    ]);
    expect(recipientCompareSummary(c)).toContain("暂无接收方比对记录");
    expect(recipientCompareSummary(c)).toContain("比对未开通");
    expect(recipientCompareSummary(c)).toContain("身份须验证");
    expect(recipientCompareSummary(c)).toContain("比对须提前通知");
    expect(recipientCompareSummary(c)).toContain("比对不可篡改");
    expect(recipientCompareSummary(c)).toContain("留痕须引用原记录");
    expect(recipientCompareSummary(c)).toContain("比对保留不清空不导出");
    expect(recipientCompareSummary(c)).toContain("形式钉死NFKC");
    expect(recipientCompareSummary(c)).toContain("不匹配须阻断");
    expect(recipientCompareSummary(c)).toContain("原值须保留不改写");
    expect(recipientCompareSummary(c)).toContain("只比对规范形式");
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
      c.compare_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientCompareClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientCompareClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientCompareClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["compare_count", -1], ["compare_count", 10000],
      ["compare_count", "1"], ["compare_count", NaN],
      ["compare_count", Infinity], ["compare_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientCompareClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientCompareClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.compare_count = 2; a.completed_count = 1;
    expect(validateRecipientCompareClaim(a).defects)
      .toContain("compare-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientCompareClaim(b).defects)
      .toContain("hidden-empty-compare-claimed");
    const d = clone();
    d.compare_count = 1; d.pending_count = 1;
    expect(validateRecipientCompareClaim(d).defects)
      .toContain("no-compare-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.compare_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.compare_count = 1; e.pending_count = 1;
    expect(validateRecipientCompareClaim(e).defects)
      .toContain("free-tier-compare-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientCompareClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.compare_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientCompareClaim(a);
    expect(va.defects).toContain("compare-kind-mismatch");
    expect(va.defects).toContain("compare-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.compare_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientCompareClaim(b).defects)
      .toContain("compare-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.compare_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientCompareClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientCompareClaim(e).ok).toBe(false);
    const f = clone(); f.compare_kind = "longer";
    expect(validateRecipientCompareClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientCompareClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientCompareClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientCompareClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientCompareClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "compare-confirm";
    expect(validateRecipientCompareClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientCompareClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientCompareClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientCompareClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_compare", "balance_not_cash",
      "compare_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "compare_immutable_required",
      "compare_trail_required", "compare_reference_required",
      "compare_retention_required", "compare_notice_required",
      "compare_form_pinned_required", "compare_mismatch_blocks_required", "compare_original_preserved_required", "compare_case_sensitive_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientCompareClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "compare_opened",
      "clear_compare_opened", "auto_charge", "auto_compare",
      "cash_compare_opened", "compare_viewable", "export_compare_opened",
      "auto_compare_opened", "permanent_delete_on_compare_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientCompareClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientCompareClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientCompareClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientCompareClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientCompareClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientCompareClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientCompareClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientCompareClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientCompareClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientCompareClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientCompareClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientCompareClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientCompareClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientCompareClaim(v).ok).toBe(false);
      expect(recipientCompareLayout(v)).toEqual([]);
      expect(recipientCompareSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientCompareLayout(c)).toEqual([]);
    expect(recipientCompareSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientCompare({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.compare_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientCompare({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.compare_kind).toBe("longer-cycle");
    expect(planCockpitRecipientCompare({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no compare
    expect(planCockpitRecipientCompare({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientCompare({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientCompare({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});

describe("recipient compare specific", () => {
  it("pins table/NFKC/zero-width/trim/compare/case-compare/collision/idempotent/original/compare-only", () => {
    const c:any=currentRecipientCompareClaim();
    expect(validateRecipientCompareClaim(c).ok).toBe(true);
    for (const k of ["compare_form_pinned_required","compare_constant_time_required","compare_full_length_required","compare_zero_width_stripped_required","compare_whitespace_trimmed_required","compare_homoglyph_rejected_required","compare_case_sensitive_required","compare_idempotent_required","compare_original_preserved_required","compare_canonical_only_required","compare_not_secret_required"]) {
      expect(validateRecipientCompareClaim({...c,[k]:false}).ok).toBe(false);
    }
    for (const k of ["compare_value_mutated_opened","compare_whitespace_allowed_opened","compare_homoglyph_allowed_opened","compare_freeform_opened","compare_early_exit_opened"]) {
      expect(validateRecipientCompareClaim({...c,[k]:true}).ok).toBe(false);
    }
    expect(recipientCompareSummary(c)).toContain("形式钉死NFKC");
    expect(recipientCompareSummary(c)).toContain("比对须恒定时间防时序泄漏");
    expect(recipientCompareSummary(c)).toContain("须全长比对不许短路截断");
    expect(recipientCompareSummary(c)).toContain("零宽须剥离");
    expect(recipientCompareSummary(c)).toContain("同形字须拒");
    expect(recipientCompareSummary(c)).toContain("大小写敏感");
    expect(recipientCompareSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(recipientCompareSummary(c)).toContain("比对须幂等");
  });
});
