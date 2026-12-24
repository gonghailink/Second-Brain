import { describe, expect, it } from "vitest";
import {
  currentRecipientJitterClaim,
  planCockpitRecipientJitter,
  recipientJitterLayout,
  recipientJitterSummary,
  validateRecipientJitterClaim,
} from "../../src/lib/cockpit-recipient-jitter-core";

const clone = () => structuredClone(currentRecipientJitterClaim()) as any;

describe("cockpit recipient jitter core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientJitterClaim();
    expect(validateRecipientJitterClaim(c).ok).toBe(true);
    expect(recipientJitterLayout(c)).toEqual([
      ["jitter-overview", "jitter-info"],
    ]);
    expect(recipientJitterSummary(c)).toContain("暂无接收方抖动记录");
    expect(recipientJitterSummary(c)).toContain("抖动处理未开通");
    expect(recipientJitterSummary(c)).toContain("身份须验证");
    expect(recipientJitterSummary(c)).toContain("抖动处理须提前通知");
    expect(recipientJitterSummary(c)).toContain("抖动处理不可篡改");
    expect(recipientJitterSummary(c)).toContain("留痕须引用原记录");
    expect(recipientJitterSummary(c)).toContain("抖动处理保留不清空不导出");
    expect(recipientJitterSummary(c)).toContain("形式钉死NFKC");
    expect(recipientJitterSummary(c)).toContain("不匹配须阻断");
    expect(recipientJitterSummary(c)).toContain("原值须保留不改写");
    expect(recipientJitterSummary(c)).toContain("只比对规范形式");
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
      c.jitter_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientJitterClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientJitterClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientJitterClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["jitter_count", -1], ["jitter_count", 10000],
      ["jitter_count", "1"], ["jitter_count", NaN],
      ["jitter_count", Infinity], ["jitter_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientJitterClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientJitterClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.jitter_count = 2; a.completed_count = 1;
    expect(validateRecipientJitterClaim(a).defects)
      .toContain("jitter-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientJitterClaim(b).defects)
      .toContain("hidden-empty-jitter-claimed");
    const d = clone();
    d.jitter_count = 1; d.pending_count = 1;
    expect(validateRecipientJitterClaim(d).defects)
      .toContain("no-jitter-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.jitter_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.jitter_count = 1; e.pending_count = 1;
    expect(validateRecipientJitterClaim(e).defects)
      .toContain("free-tier-jitter-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientJitterClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.jitter_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientJitterClaim(a);
    expect(va.defects).toContain("jitter-kind-mismatch");
    expect(va.defects).toContain("jitter-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.jitter_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientJitterClaim(b).defects)
      .toContain("jitter-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.jitter_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientJitterClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientJitterClaim(e).ok).toBe(false);
    const f = clone(); f.jitter_kind = "longer";
    expect(validateRecipientJitterClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientJitterClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientJitterClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientJitterClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientJitterClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "jitter-confirm";
    expect(validateRecipientJitterClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientJitterClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientJitterClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientJitterClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_jitter", "balance_not_cash",
      "jitter_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "jitter_immutable_required",
      "jitter_trail_required", "jitter_reference_required",
      "jitter_retention_required", "jitter_notice_required",
      "jitter_form_pinned_required", "jitter_mismatch_blocks_required", "jitter_original_preserved_required", "jitter_case_sensitive_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientJitterClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "jitter_opened",
      "clear_jitter_opened", "auto_charge", "auto_jitter",
      "cash_jitter_opened", "jitter_viewable", "export_jitter_opened",
      "jitter_exceeds_cap_opened", "permanent_delete_on_jitter_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientJitterClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientJitterClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientJitterClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientJitterClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientJitterClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientJitterClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientJitterClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientJitterClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientJitterClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientJitterClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientJitterClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientJitterClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientJitterClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientJitterClaim(v).ok).toBe(false);
      expect(recipientJitterLayout(v)).toEqual([]);
      expect(recipientJitterSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientJitterLayout(c)).toEqual([]);
    expect(recipientJitterSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientJitter({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.jitter_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientJitter({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.jitter_kind).toBe("longer-cycle");
    expect(planCockpitRecipientJitter({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no jitter
    expect(planCockpitRecipientJitter({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientJitter({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientJitter({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});

describe("recipient jitter specific", () => {
  it("pins bounded/jitter/jitter/idempotency/only-jitterable/deadline", () => {
    const c:any=currentRecipientJitterClaim();
    expect(validateRecipientJitterClaim(c).ok).toBe(true);
    for (const k of ["jitter_form_pinned_required","jitter_full_range_required","jitter_uniform_required","jitter_random_source_unpredictable_required","jitter_seed_not_fixed_required","jitter_independent_per_client_required","jitter_cap_respected_required","jitter_full_length_required","jitter_zero_width_stripped_required","jitter_whitespace_trimmed_required","jitter_homoglyph_rejected_required","jitter_case_sensitive_required","jitter_retry_after_floor_required","jitter_original_preserved_required","jitter_canonical_only_required","jitter_not_secret_required"]) {
      expect(validateRecipientJitterClaim({...c,[k]:false}).ok).toBe(false);
    }
    for (const k of ["jitter_value_mutated_opened","jitter_whitespace_allowed_opened","jitter_homoglyph_allowed_opened","jitter_freeform_opened","jitter_early_exit_opened","jitter_fixed_seed_opened","jitter_synchronized_opened","jitter_predictable_opened"]) {
      expect(validateRecipientJitterClaim({...c,[k]:true}).ok).toBe(false);
    }
    expect(recipientJitterSummary(c)).toContain("形式钉死NFKC");
    expect(recipientJitterSummary(c)).toContain("须全抖动·全范围均匀随机·随机源不可预测·种子不固定·各客户端独立抖动防同步重试·抖动后不超封顶·不低于Retry-After·不固定种子·不同步抖动·不可预测·不超封顶");
    expect(recipientJitterSummary(c)).toContain("不低于Retry-After");
    expect(recipientJitterSummary(c)).toContain("种子不固定");
    expect(recipientJitterSummary(c)).toContain("全范围均匀随机·随机源不可预测·种子不固定");
    expect(recipientJitterSummary(c)).toContain("不固定种子");
    expect(recipientJitterSummary(c)).toContain("不超封顶");
    expect(recipientJitterSummary(c)).toContain("须全长比对不许短路截断");
    expect(recipientJitterSummary(c)).toContain("零宽须剥离");
    expect(recipientJitterSummary(c)).toContain("同形字须拒");
    expect(recipientJitterSummary(c)).toContain("大小写敏感");
    expect(recipientJitterSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(recipientJitterSummary(c)).toContain("抖动处理须幂等");
  });
});
