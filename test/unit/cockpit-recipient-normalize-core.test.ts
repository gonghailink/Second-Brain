import { describe, expect, it } from "vitest";
import {
  currentRecipientNormalizeClaim,
  planCockpitRecipientNormalize,
  recipientNormalizeLayout,
  recipientNormalizeSummary,
  validateRecipientNormalizeClaim,
} from "../../src/lib/cockpit-recipient-normalize-core";

const clone = () => structuredClone(currentRecipientNormalizeClaim()) as any;

describe("cockpit recipient normalize core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientNormalizeClaim();
    expect(validateRecipientNormalizeClaim(c).ok).toBe(true);
    expect(recipientNormalizeLayout(c)).toEqual([
      ["normalize-overview", "normalize-info"],
    ]);
    expect(recipientNormalizeSummary(c)).toContain("暂无接收方规范化记录");
    expect(recipientNormalizeSummary(c)).toContain("规范化未开通");
    expect(recipientNormalizeSummary(c)).toContain("身份须验证");
    expect(recipientNormalizeSummary(c)).toContain("规范化须提前通知");
    expect(recipientNormalizeSummary(c)).toContain("规范化不可篡改");
    expect(recipientNormalizeSummary(c)).toContain("留痕须引用原记录");
    expect(recipientNormalizeSummary(c)).toContain("规范化保留不清空不导出");
    expect(recipientNormalizeSummary(c)).toContain("形式钉死NFKC");
    expect(recipientNormalizeSummary(c)).toContain("不匹配须阻断");
    expect(recipientNormalizeSummary(c)).toContain("原值须保留不改写");
    expect(recipientNormalizeSummary(c)).toContain("只供比对");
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
      c.normalize_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientNormalizeClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientNormalizeClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientNormalizeClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["normalize_count", -1], ["normalize_count", 10000],
      ["normalize_count", "1"], ["normalize_count", NaN],
      ["normalize_count", Infinity], ["normalize_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientNormalizeClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientNormalizeClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.normalize_count = 2; a.completed_count = 1;
    expect(validateRecipientNormalizeClaim(a).defects)
      .toContain("normalize-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientNormalizeClaim(b).defects)
      .toContain("hidden-empty-normalize-claimed");
    const d = clone();
    d.normalize_count = 1; d.pending_count = 1;
    expect(validateRecipientNormalizeClaim(d).defects)
      .toContain("no-normalize-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.normalize_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.normalize_count = 1; e.pending_count = 1;
    expect(validateRecipientNormalizeClaim(e).defects)
      .toContain("free-tier-normalize-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientNormalizeClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.normalize_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientNormalizeClaim(a);
    expect(va.defects).toContain("normalize-kind-mismatch");
    expect(va.defects).toContain("normalize-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.normalize_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientNormalizeClaim(b).defects)
      .toContain("normalize-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.normalize_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientNormalizeClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientNormalizeClaim(e).ok).toBe(false);
    const f = clone(); f.normalize_kind = "longer";
    expect(validateRecipientNormalizeClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientNormalizeClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientNormalizeClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientNormalizeClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientNormalizeClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "normalize-confirm";
    expect(validateRecipientNormalizeClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientNormalizeClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientNormalizeClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientNormalizeClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_normalize", "balance_not_cash",
      "normalize_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "normalize_immutable_required",
      "normalize_trail_required", "normalize_reference_required",
      "normalize_retention_required", "normalize_notice_required",
      "normalize_form_pinned_required", "normalize_mismatch_blocks_required", "normalize_original_preserved_required", "normalize_case_preserved_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientNormalizeClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "normalize_opened",
      "clear_normalize_opened", "auto_charge", "auto_normalize",
      "cash_normalize_opened", "normalize_viewable", "export_normalize_opened",
      "auto_normalize_opened", "permanent_delete_on_normalize_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientNormalizeClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientNormalizeClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientNormalizeClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientNormalizeClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientNormalizeClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientNormalizeClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientNormalizeClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientNormalizeClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientNormalizeClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientNormalizeClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientNormalizeClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientNormalizeClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientNormalizeClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientNormalizeClaim(v).ok).toBe(false);
      expect(recipientNormalizeLayout(v)).toEqual([]);
      expect(recipientNormalizeSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientNormalizeLayout(c)).toEqual([]);
    expect(recipientNormalizeSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientNormalize({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.normalize_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientNormalize({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.normalize_kind).toBe("longer-cycle");
    expect(planCockpitRecipientNormalize({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no normalize
    expect(planCockpitRecipientNormalize({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientNormalize({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientNormalize({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});

describe("recipient normalize specific", () => {
  it("pins NFKC/zero-width/trim/fold/case/idempotent/original/compare-only", () => {
    const c:any=currentRecipientNormalizeClaim();
    expect(validateRecipientNormalizeClaim(c).ok).toBe(true);
    for (const k of ["normalize_form_pinned_required","normalize_zero_width_stripped_required","normalize_whitespace_trimmed_required","normalize_homoglyph_folded_required","normalize_case_preserved_required","normalize_idempotent_required","normalize_original_preserved_required","normalize_compare_only_required","normalize_not_secret_required"]) {
      expect(validateRecipientNormalizeClaim({...c,[k]:false}).ok).toBe(false);
    }
    for (const k of ["normalize_value_mutated_opened","normalize_whitespace_allowed_opened","normalize_homoglyph_allowed_opened","normalize_freeform_opened"]) {
      expect(validateRecipientNormalizeClaim({...c,[k]:true}).ok).toBe(false);
    }
    expect(recipientNormalizeSummary(c)).toContain("形式钉死NFKC");
    expect(recipientNormalizeSummary(c)).toContain("零宽须剥离");
    expect(recipientNormalizeSummary(c)).toContain("同形字须折叠");
    expect(recipientNormalizeSummary(c)).toContain("大小写须保留");
    expect(recipientNormalizeSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(recipientNormalizeSummary(c)).toContain("规范化须幂等");
  });
});
