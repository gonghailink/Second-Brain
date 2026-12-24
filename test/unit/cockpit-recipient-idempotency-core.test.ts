import { describe, expect, it } from "vitest";
import {
  currentRecipientIdempotencyClaim,
  planCockpitRecipientIdempotency,
  recipientIdempotencyLayout,
  recipientIdempotencySummary,
  validateRecipientIdempotencyClaim,
} from "../../src/lib/cockpit-recipient-idempotency-core";

const clone = () => structuredClone(currentRecipientIdempotencyClaim()) as any;

describe("cockpit recipient idempotency core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientIdempotencyClaim();
    expect(validateRecipientIdempotencyClaim(c).ok).toBe(true);
    expect(recipientIdempotencyLayout(c)).toEqual([
      ["idempotency-overview", "idempotency-info"],
    ]);
    expect(recipientIdempotencySummary(c)).toContain("暂无接收方幂等记录");
    expect(recipientIdempotencySummary(c)).toContain("幂等处理未开通");
    expect(recipientIdempotencySummary(c)).toContain("身份须验证");
    expect(recipientIdempotencySummary(c)).toContain("幂等处理须提前通知");
    expect(recipientIdempotencySummary(c)).toContain("幂等处理不可篡改");
    expect(recipientIdempotencySummary(c)).toContain("留痕须引用原记录");
    expect(recipientIdempotencySummary(c)).toContain("幂等处理保留不清空不导出");
    expect(recipientIdempotencySummary(c)).toContain("形式钉死NFKC");
    expect(recipientIdempotencySummary(c)).toContain("不匹配须阻断");
    expect(recipientIdempotencySummary(c)).toContain("原值须保留不改写");
    expect(recipientIdempotencySummary(c)).toContain("只比对规范形式");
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
      c.idempotency_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientIdempotencyClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientIdempotencyClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientIdempotencyClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["idempotency_count", -1], ["idempotency_count", 10000],
      ["idempotency_count", "1"], ["idempotency_count", NaN],
      ["idempotency_count", Infinity], ["idempotency_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientIdempotencyClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientIdempotencyClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.idempotency_count = 2; a.completed_count = 1;
    expect(validateRecipientIdempotencyClaim(a).defects)
      .toContain("idempotency-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientIdempotencyClaim(b).defects)
      .toContain("hidden-empty-idempotency-claimed");
    const d = clone();
    d.idempotency_count = 1; d.pending_count = 1;
    expect(validateRecipientIdempotencyClaim(d).defects)
      .toContain("no-idempotency-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.idempotency_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.idempotency_count = 1; e.pending_count = 1;
    expect(validateRecipientIdempotencyClaim(e).defects)
      .toContain("free-tier-idempotency-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientIdempotencyClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.idempotency_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientIdempotencyClaim(a);
    expect(va.defects).toContain("idempotency-kind-mismatch");
    expect(va.defects).toContain("idempotency-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.idempotency_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientIdempotencyClaim(b).defects)
      .toContain("idempotency-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.idempotency_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientIdempotencyClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientIdempotencyClaim(e).ok).toBe(false);
    const f = clone(); f.idempotency_kind = "longer";
    expect(validateRecipientIdempotencyClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientIdempotencyClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientIdempotencyClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientIdempotencyClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientIdempotencyClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "idempotency-confirm";
    expect(validateRecipientIdempotencyClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientIdempotencyClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientIdempotencyClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientIdempotencyClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_idempotency", "balance_not_cash",
      "idempotency_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "idempotency_immutable_required",
      "idempotency_trail_required", "idempotency_reference_required",
      "idempotency_retention_required", "idempotency_notice_required",
      "idempotency_form_pinned_required", "idempotency_mismatch_blocks_required", "idempotency_original_preserved_required", "idempotency_case_sensitive_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientIdempotencyClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "idempotency_opened",
      "clear_idempotency_opened", "auto_charge", "auto_idempotency",
      "cash_idempotency_opened", "idempotency_viewable", "export_idempotency_opened",
      "idempotency_conflict_ignored_opened", "permanent_delete_on_idempotency_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientIdempotencyClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientIdempotencyClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientIdempotencyClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientIdempotencyClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientIdempotencyClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientIdempotencyClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientIdempotencyClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientIdempotencyClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientIdempotencyClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientIdempotencyClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientIdempotencyClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientIdempotencyClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientIdempotencyClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientIdempotencyClaim(v).ok).toBe(false);
      expect(recipientIdempotencyLayout(v)).toEqual([]);
      expect(recipientIdempotencySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientIdempotencyLayout(c)).toEqual([]);
    expect(recipientIdempotencySummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientIdempotency({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.idempotency_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientIdempotency({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.idempotency_kind).toBe("longer-cycle");
    expect(planCockpitRecipientIdempotency({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no idempotency
    expect(planCockpitRecipientIdempotency({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientIdempotency({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientIdempotency({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});

describe("recipient idempotency specific", () => {
  it("pins key-unique/same-key-same-result/bound-to-payload/replay-original/no-concurrent/expiry-pinned/conflict-blocks", () => {
    const c:any=currentRecipientIdempotencyClaim();
    expect(validateRecipientIdempotencyClaim(c).ok).toBe(true);
    for (const k of ["idempotency_form_pinned_required","idempotency_key_unique_per_request_required","idempotency_same_key_same_result_required","idempotency_key_bound_to_payload_required","idempotency_replay_returns_original_required","idempotency_no_concurrent_duplicate_required","idempotency_key_expiry_pinned_required","idempotency_full_length_required","idempotency_zero_width_stripped_required","idempotency_whitespace_trimmed_required","idempotency_homoglyph_rejected_required","idempotency_case_sensitive_required","idempotency_conflict_blocks_required","idempotency_original_preserved_required","idempotency_canonical_only_required","idempotency_not_secret_required"]) {
      expect(validateRecipientIdempotencyClaim({...c,[k]:false}).ok).toBe(false);
    }
    for (const k of ["idempotency_value_mutated_opened","idempotency_whitespace_allowed_opened","idempotency_homoglyph_allowed_opened","idempotency_no_expiry_opened","idempotency_early_exit_opened","idempotency_key_reuse_opened","idempotency_result_mutated_opened","idempotency_concurrent_execute_opened","idempotency_conflict_ignored_opened"]) {
      expect(validateRecipientIdempotencyClaim({...c,[k]:true}).ok).toBe(false);
    }
    expect(recipientIdempotencySummary(c)).toContain("形式钉死NFKC");
    expect(recipientIdempotencySummary(c)).toContain("幂等键须每请求唯一·同键须同结果·幂等键须绑请求体·重放须返原结果·同键不许并发执行·幂等键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期");
    expect(recipientIdempotencySummary(c)).toContain("同键异体须阻断");
    expect(recipientIdempotencySummary(c)).toContain("同键不许并发执行");
    expect(recipientIdempotencySummary(c)).toContain("幂等键须每请求唯一·同键须同结果·幂等键须绑请求体");
    expect(recipientIdempotencySummary(c)).toContain("不键复用异请求");
    expect(recipientIdempotencySummary(c)).toContain("不改写原结果");
    expect(recipientIdempotencySummary(c)).toContain("须全长比对不许短路截断");
    expect(recipientIdempotencySummary(c)).toContain("零宽须剥离");
    expect(recipientIdempotencySummary(c)).toContain("同形字须拒");
    expect(recipientIdempotencySummary(c)).toContain("大小写敏感");
    expect(recipientIdempotencySummary(c)).toContain("不是秘密不能单独鉴权");
    expect(recipientIdempotencySummary(c)).toContain("幂等键须钉死");
  });
});
