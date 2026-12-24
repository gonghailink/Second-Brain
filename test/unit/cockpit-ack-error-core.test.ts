import { describe, expect, it } from "vitest";
import {
  currentAckErrorClaim,
  planCockpitAckError,
  ackErrorEnabledPct,
  ackErrorLayout,
  ackErrorSummary,
  validateAckErrorClaim,
} from "../../src/lib/cockpit-ack-error-core";

const clone = () => structuredClone(currentAckErrorClaim()) as any;

describe("cockpit-ack-error-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckErrorClaim();
    expect(validateAckErrorClaim(c).ok).toBe(true);
    expect(ackErrorLayout(c)).toEqual([["overview"]]);
    expect(ackErrorEnabledPct(c)).toBeNull();
    expect(ackErrorSummary(c)).toContain("暂无错误记录");
    expect(ackErrorSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckErrorClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckErrorClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckErrorClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckErrorClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckErrorClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckErrorClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckErrorClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckErrorClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckErrorClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckErrorClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckErrorClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.error_count = 1;
    c.system_error_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckErrorClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.error_active = true;
    expect(validateAckErrorClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.error_count = 9; c.system_error_count = 0;
    c.team_error_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckErrorClaim(c);
    expect(v.defects).toContain("error-counts-mismatch");
    expect(v.defects).toContain("error-kind-counts-mismatch");
    const m = clone(); m.retained_error_count = 1;
    expect(validateAckErrorClaim(m).defects)
      .toContain("verified-error-exceeds-key");
    const d = clone(); d.max_error = 0;
    expect(validateAckErrorClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckErrorClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckErrorClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_error_opened", "export_error_opened", "delete_error_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "error_opened", "error_recheck_opened", "error_fork_ignored_opened", "auto_error_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckErrorClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "error_trail_required", "error_immutable", "commander_notification_required", "commander_ack_required", "error_reference_required", "error_required", "remind_before_escalation_required", "error_append_only_required", "error_pagination_required", "error_masked_preview_only", "error_retention_guardrail_required", "error_source_retained_required", "error_check_required", "error_count_match_required", "error_full_scan_required", "error_mismatch_blocks_required", "error_constant_time_required", "error_full_length_required", "error_canonical_only_required", "error_homoglyph_rejected_required", "error_dummy_compare_required", "error_continuous_required", "error_order_required", "error_anchor_required", "error_prev_hash_required", "error_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckErrorClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckErrorClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckErrorClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_error = 1;
    expect(validateAckErrorClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckErrorClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckErrorClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckErrorClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckErrorClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckErrorClaim(entry).ok).toBe(false);
  });

  it("section error/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckErrorClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckErrorClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckErrorClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckErrorClaim(f).defects)
      .toContain("error-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckErrorClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckErrorClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackErrorLayout(c)).toEqual([]);
    expect(ackErrorSummary(c)).toBe("");
    const d = clone(); d.show_error = false;
    expect(ackErrorLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckErrorClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckErrorClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckErrorClaim(e).ok).toBe(false);
    expect(ackErrorSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackErrorSummary(c)).toContain("错误只追加不改删");
    expect(ackErrorSummary(c)).toContain("错误分页查看");
    expect(ackErrorSummary(c)).toContain("仅掩码预览");
    expect(ackErrorSummary(c)).toContain("保留护栏防误删对账证据");
    expect(ackErrorSummary(c)).toContain("错误须恒定时间防时序泄漏·耗时不随匹配长度变·不许位置泄漏");
    expect(ackErrorSummary(c)).toContain("须全长比对不许短路截断");
    expect(ackErrorSummary(c)).toContain("只比对规范形式");
    expect(ackErrorSummary(c)).toContain("同形字须拒");
    expect(ackErrorSummary(c)).toContain("缺失也须哑比对");
    expect(ackErrorSummary(c)).toContain("无秘密相关分支");
    expect(ackErrorSummary(c)).toContain("大小写敏感");
    expect(ackErrorSummary(c)).toContain("不许短路退出");
    expect(ackErrorSummary(c)).toContain("无论匹配位置工作量恒等");
    expect(ackErrorSummary(c)).toContain("不许宽松比对不许截断比对不许位置泄漏");
    expect(ackErrorSummary(c)).toContain("原值须保留不改写");
    expect(ackErrorSummary(c)).toContain("不是秘密不能单独鉴权");
        const f = clone(); f.error_append_only_required = false;
    expect(validateAckErrorClaim(f).defects)
      .toContain("error-append-only-required-denied");
    const g = clone(); g.error_pagination_required = false;
    expect(validateAckErrorClaim(g).defects)
      .toContain("error-pagination-required-denied");
    const h = clone(); h.error_masked_preview_only = false;
    expect(validateAckErrorClaim(h).defects)
      .toContain("error-masked-preview-only-denied");
    const i = clone(); i.error_retention_guardrail_required = false;
    expect(validateAckErrorClaim(i).defects)
      .toContain("error-retention-guardrail-required-denied");
    const j = clone(); j.edit_error_opened = true;
    expect(validateAckErrorClaim(j).defects)
      .toContain("edit-error-opened-claimed");
    expect(ackErrorSummary(c)).toContain("错误源数据保留不删");
    expect(ackErrorSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.error_source_retained_required = false;
    expect(validateAckErrorClaim(k).defects)
      .toContain("error-source-retained-required-denied");
    const l = clone(); l.auto_error_delete_opened = true;
    expect(validateAckErrorClaim(l).defects)
      .toContain("auto-error-delete-opened-claimed");
    expect(ackErrorSummary(c)).toContain("错误须逐文件比对");
    expect(ackErrorSummary(c)).toContain("算法须钉死");
    expect(ackErrorSummary(c)).toContain("不符须阻断不放行");
    expect(ackErrorSummary(c)).toContain("不许跳过校验");
    expect(ackErrorSummary(c)).toContain("错误须连续不断");
    expect(ackErrorSummary(c)).toContain("顺序不可乱·首项须钉锚点·每项须引用前项错误·断错误须阻断");
    expect(ackErrorSummary(c)).toContain("缺口不许忽略放行");
    expect(ackErrorSummary(c)).toContain("不许改错误");
    expect(ackErrorSummary(c)).toContain("错错误不许忽略放行");
    expect(ackErrorSummary(c)).toContain("首项须钉锚点");
    expect(ackErrorSummary(c)).toContain("每项须引用前项错误");
    expect(ackErrorSummary(c)).toContain("断错误须阻断");
    expect(ackErrorSummary(c)).toContain("不自动改错误");
    const m = clone(); m.error_check_required = false;
    expect(validateAckErrorClaim(m).defects)
      .toContain("error-check-required-denied");
    const n = clone(); n.error_count_match_required = false;
    expect(validateAckErrorClaim(n).defects)
      .toContain("error-count-match-required-denied");
    const o = clone(); o.error_mismatch_ignored_opened = true;
    expect(validateAckErrorClaim(o).defects)
      .toContain("error-mismatch-ignored-opened-claimed");
    const q = clone(); q.error_full_scan_required = false;
    expect(validateAckErrorClaim(q).defects)
      .toContain("error-full-scan-required-denied");
    const r2 = clone(); r2.error_mismatch_blocks_required = false;
    expect(validateAckErrorClaim(r2).defects)
      .toContain("error-mismatch-blocks-required-denied");
    const s2 = clone(); s2.error_canonical_only_required = false;
    expect(validateAckErrorClaim(s2).defects)
      .toContain("error-canonical-only-required-denied");
    const s3 = clone(); s3.error_homoglyph_rejected_required = false;
    expect(validateAckErrorClaim(s3).defects)
      .toContain("error-homoglyph-rejected-required-denied");
    const s4 = clone(); s4.error_dummy_compare_required = false;
    expect(validateAckErrorClaim(s4).defects)
      .toContain("error-dummy-compare-required-denied");
    const s5 = clone(); s5.error_early_exit_opened = true;
    expect(validateAckErrorClaim(s5).defects)
      .toContain("error-early-exit-opened-claimed");
    const t = clone(); t.error_skip_opened = true;
    expect(validateAckErrorClaim(t).defects)
      .toContain("error-skip-opened-claimed");
    const u = clone(); u.error_continuous_required = false;
    expect(validateAckErrorClaim(u).defects)
      .toContain("error-continuous-required-denied");
    const v = clone(); v.error_order_required = false;
    expect(validateAckErrorClaim(v).defects)
      .toContain("error-order-required-denied");
    const w = clone(); w.error_gap_ignored_opened = true;
    expect(validateAckErrorClaim(w).defects)
      .toContain("error-gap-ignored-opened-claimed");
    const x = clone(); x.error_recheck_opened = true;
    expect(validateAckErrorClaim(x).defects)
      .toContain("error-error-recheck-opened-claimed");
    const y = clone(); y.error_fork_ignored_opened = true;
    expect(validateAckErrorClaim(y).defects)
      .toContain("error-fork-ignored-opened-claimed");
    const z1 = clone(); z1.error_anchor_required = false;
    expect(validateAckErrorClaim(z1).defects)
      .toContain("error-anchor-required-denied");
    const z2 = clone(); z2.error_prev_hash_required = false;
    expect(validateAckErrorClaim(z2).defects)
      .toContain("error-prev-hash-required-denied");
    const z3 = clone(); z3.error_break_blocks_required = false;
    expect(validateAckErrorClaim(z3).defects)
      .toContain("error-break-blocks-required-denied");
    const z4 = clone(); z4.auto_error_opened = true;
    expect(validateAckErrorClaim(z4).defects)
      .toContain("auto-error-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckError({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckError({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckError({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckError({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});

describe("cockpit-ack-error-core key pins", () => {
  it("key stability pins denied/opened rejected", () => {
    for (const k of ["error_unique_required",
      "error_range_required", "error_no_duplicate_required",
      "error_monotonic_required", "error_no_gap_required",
      "error_no_dangling_required",
      "error_points_to_source_required", "error_branchless_required",
      "error_case_sensitive_required",
      "error_no_reuse_after_revoke_required", "error_homoglyph_folded_required", "error_case_folded_required", "error_not_secret_required", "error_original_preserved_required", "error_canonical_only_required", "error_homoglyph_rejected_required", "error_dummy_compare_required", "error_equal_work_required", "error_length_independent_required", "error_generic_response_required", "error_constant_time_required", "error_classified_required", "error_code_pinned_required", "error_no_detail_leak_required", "error_retryable_distinguished_required", "error_not_success_required"]) {
      const c = clone(); c[k] = false;
      expect(validateAckErrorClaim(c).ok).toBe(false);
    }
    for (const k of ["error_queue_jump_opened",
      "error_random_opened", "error_reverse_opened",
      "auto_error_recheck_opened", "silent_error_recheck_opened",
      "error_dangling_ignored_opened", "error_value_export_opened",
      "error_loose_opened", "error_truncated_opened", "error_early_exit_opened", "error_position_leak_opened", "error_timing_leak_opened", "error_secret_branch_opened", "error_reuse_after_revoke_opened", "error_value_mutated_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateAckErrorClaim(c).ok).toBe(false);
    }
    const a = clone(); a.error_base = 0;
    expect(validateAckErrorClaim(a).defects)
      .toContain("error-start-not-one");
    const b = clone(); b.error_stride = 2;
    expect(validateAckErrorClaim(b).defects)
      .toContain("error-stride-not-one");
    const d = clone(); d.error_base = "1";
    expect(validateAckErrorClaim(d).ok).toBe(false);
    expect(ackErrorSummary(clone())).toContain("错误须唯一");
    expect(ackErrorSummary(clone())).toContain("不许跳错误");
    expect(ackErrorSummary(clone())).toContain("错误不许悬空");
    expect(ackErrorSummary(clone())).toContain("错误须指向原记录");
    expect(ackErrorSummary(clone())).toContain("只比对规范形式·同形字须拒·大小写敏感·不许短路退出·无论匹配位置工作量恒等·缺失也须哑比对·原值须保留不改写·无秘密相关分支·不是秘密不能单独鉴权·不许宽松比对不许截断比对不许位置泄漏");
    expect(ackErrorSummary(clone())).toContain("耗时不随匹配长度变·不许位置泄漏");
    expect(ackErrorSummary(clone())).toContain("撤销后不复用");
    expect(ackErrorSummary(clone())).toContain("错误须分类·错误码须钉死·错误不泄漏细节·可重试错误须区分·错误不冒充成功·对外须通用响应");
    expect(ackErrorSummary(clone())).toContain("不匹配须阻断·不许跳过核对");
  });
});
