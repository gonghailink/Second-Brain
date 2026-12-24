import { describe, expect, it } from "vitest";
import {
  currentRecipientFoldClaim,
  planCockpitRecipientFold,
  recipientFoldLayout,
  recipientFoldSummary,
  validateRecipientFoldClaim,
} from "../../src/lib/cockpit-recipient-fold-core";

const clone = () => structuredClone(currentRecipientFoldClaim()) as any;

describe("cockpit recipient fold core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientFoldClaim();
    expect(validateRecipientFoldClaim(c).ok).toBe(true);
    expect(recipientFoldLayout(c)).toEqual([
      ["fold-overview", "fold-info"],
    ]);
    expect(recipientFoldSummary(c)).toContain("暂无接收方折叠记录");
    expect(recipientFoldSummary(c)).toContain("折叠未开通");
    expect(recipientFoldSummary(c)).toContain("身份须验证");
    expect(recipientFoldSummary(c)).toContain("折叠须提前通知");
    expect(recipientFoldSummary(c)).toContain("折叠不可篡改");
    expect(recipientFoldSummary(c)).toContain("留痕须引用原记录");
    expect(recipientFoldSummary(c)).toContain("折叠保留不清空不导出");
    expect(recipientFoldSummary(c)).toContain("形式钉死NFKC");
    expect(recipientFoldSummary(c)).toContain("不匹配须阻断");
    expect(recipientFoldSummary(c)).toContain("原值须保留不改写");
    expect(recipientFoldSummary(c)).toContain("只供比对");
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
      c.fold_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientFoldClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientFoldClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientFoldClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["fold_count", -1], ["fold_count", 10000],
      ["fold_count", "1"], ["fold_count", NaN],
      ["fold_count", Infinity], ["fold_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientFoldClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientFoldClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.fold_count = 2; a.completed_count = 1;
    expect(validateRecipientFoldClaim(a).defects)
      .toContain("fold-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientFoldClaim(b).defects)
      .toContain("hidden-empty-fold-claimed");
    const d = clone();
    d.fold_count = 1; d.pending_count = 1;
    expect(validateRecipientFoldClaim(d).defects)
      .toContain("no-fold-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.fold_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.fold_count = 1; e.pending_count = 1;
    expect(validateRecipientFoldClaim(e).defects)
      .toContain("free-tier-fold-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientFoldClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.fold_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientFoldClaim(a);
    expect(va.defects).toContain("fold-kind-mismatch");
    expect(va.defects).toContain("fold-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.fold_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientFoldClaim(b).defects)
      .toContain("fold-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.fold_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientFoldClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientFoldClaim(e).ok).toBe(false);
    const f = clone(); f.fold_kind = "longer";
    expect(validateRecipientFoldClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientFoldClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientFoldClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientFoldClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientFoldClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "fold-confirm";
    expect(validateRecipientFoldClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientFoldClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientFoldClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientFoldClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_fold", "balance_not_cash",
      "fold_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "fold_immutable_required",
      "fold_trail_required", "fold_reference_required",
      "fold_retention_required", "fold_notice_required",
      "fold_form_pinned_required", "fold_mismatch_blocks_required", "fold_original_preserved_required", "fold_case_folded_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientFoldClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "fold_opened",
      "clear_fold_opened", "auto_charge", "auto_fold",
      "cash_fold_opened", "fold_viewable", "export_fold_opened",
      "auto_fold_opened", "permanent_delete_on_fold_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientFoldClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientFoldClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientFoldClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientFoldClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientFoldClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientFoldClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientFoldClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientFoldClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientFoldClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientFoldClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientFoldClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientFoldClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientFoldClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientFoldClaim(v).ok).toBe(false);
      expect(recipientFoldLayout(v)).toEqual([]);
      expect(recipientFoldSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientFoldLayout(c)).toEqual([]);
    expect(recipientFoldSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientFold({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.fold_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientFold({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.fold_kind).toBe("longer-cycle");
    expect(planCockpitRecipientFold({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no fold
    expect(planCockpitRecipientFold({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientFold({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientFold({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});

describe("recipient fold specific", () => {
  it("pins table/NFKC/zero-width/trim/fold/case-fold/collision/idempotent/original/compare-only", () => {
    const c:any=currentRecipientFoldClaim();
    expect(validateRecipientFoldClaim(c).ok).toBe(true);
    for (const k of ["fold_form_pinned_required","fold_table_pinned_required","fold_collision_not_ignored_required","fold_zero_width_stripped_required","fold_whitespace_trimmed_required","fold_homoglyph_folded_required","fold_case_folded_required","fold_idempotent_required","fold_original_preserved_required","fold_compare_only_required","fold_not_secret_required"]) {
      expect(validateRecipientFoldClaim({...c,[k]:false}).ok).toBe(false);
    }
    for (const k of ["fold_value_mutated_opened","fold_whitespace_allowed_opened","fold_homoglyph_allowed_opened","fold_freeform_opened","fold_collision_ignored_opened"]) {
      expect(validateRecipientFoldClaim({...c,[k]:true}).ok).toBe(false);
    }
    expect(recipientFoldSummary(c)).toContain("形式钉死NFKC");
    expect(recipientFoldSummary(c)).toContain("折叠表须钉死");
    expect(recipientFoldSummary(c)).toContain("多对一碰撞不许忽略放行");
    expect(recipientFoldSummary(c)).toContain("零宽须剥离");
    expect(recipientFoldSummary(c)).toContain("同形字须折叠");
    expect(recipientFoldSummary(c)).toContain("大小写须折叠");
    expect(recipientFoldSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(recipientFoldSummary(c)).toContain("折叠须幂等");
  });
});
