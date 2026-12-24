import { describe, expect, it } from "vitest";
import {
  currentAckLeakClaim,
  planCockpitAckLeak,
  ackLeakEnabledPct,
  ackLeakLayout,
  ackLeakSummary,
  validateAckLeakClaim,
} from "../../src/lib/cockpit-ack-leak-core";

const clone = () => structuredClone(currentAckLeakClaim()) as any;

describe("cockpit-ack-leak-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckLeakClaim();
    expect(validateAckLeakClaim(c).ok).toBe(true);
    expect(ackLeakLayout(c)).toEqual([["overview"]]);
    expect(ackLeakEnabledPct(c)).toBeNull();
    expect(ackLeakSummary(c)).toContain("暂无防泄漏记录");
    expect(ackLeakSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckLeakClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckLeakClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckLeakClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckLeakClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckLeakClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckLeakClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckLeakClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckLeakClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckLeakClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckLeakClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckLeakClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.leak_count = 1;
    c.system_leak_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckLeakClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.leak_active = true;
    expect(validateAckLeakClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.leak_count = 9; c.system_leak_count = 0;
    c.team_leak_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckLeakClaim(c);
    expect(v.defects).toContain("leak-counts-mismatch");
    expect(v.defects).toContain("leak-kind-counts-mismatch");
    const m = clone(); m.retained_leak_count = 1;
    expect(validateAckLeakClaim(m).defects)
      .toContain("verified-leak-exceeds-key");
    const d = clone(); d.max_leak = 0;
    expect(validateAckLeakClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckLeakClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckLeakClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_leak_opened", "export_leak_opened", "delete_leak_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "leak_opened", "leak_recheck_opened", "leak_fork_ignored_opened", "auto_leak_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckLeakClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "leak_trail_required", "leak_immutable", "commander_notification_required", "commander_ack_required", "leak_reference_required", "leak_required", "remind_before_escalation_required", "leak_append_only_required", "leak_pagination_required", "leak_masked_preview_only", "leak_retention_guardrail_required", "leak_source_retained_required", "leak_check_required", "leak_count_match_required", "leak_full_scan_required", "leak_mismatch_blocks_required", "leak_constant_time_required", "leak_full_length_required", "leak_canonical_only_required", "leak_homoglyph_rejected_required", "leak_dummy_compare_required", "leak_continuous_required", "leak_order_required", "leak_anchor_required", "leak_prev_hash_required", "leak_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckLeakClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckLeakClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckLeakClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_leak = 1;
    expect(validateAckLeakClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckLeakClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckLeakClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckLeakClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckLeakClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckLeakClaim(entry).ok).toBe(false);
  });

  it("section leak/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckLeakClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckLeakClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckLeakClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckLeakClaim(f).defects)
      .toContain("leak-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckLeakClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckLeakClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackLeakLayout(c)).toEqual([]);
    expect(ackLeakSummary(c)).toBe("");
    const d = clone(); d.show_leak = false;
    expect(ackLeakLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckLeakClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckLeakClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckLeakClaim(e).ok).toBe(false);
    expect(ackLeakSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackLeakSummary(c)).toContain("防泄漏只追加不改删");
    expect(ackLeakSummary(c)).toContain("防泄漏分页查看");
    expect(ackLeakSummary(c)).toContain("仅掩码预览");
    expect(ackLeakSummary(c)).toContain("保留护栏防误删对账证据");
    expect(ackLeakSummary(c)).toContain("防泄漏须恒定时间防时序泄漏·耗时不随匹配长度变·不许位置泄漏");
    expect(ackLeakSummary(c)).toContain("须全长比对不许短路截断");
    expect(ackLeakSummary(c)).toContain("只比对规范形式");
    expect(ackLeakSummary(c)).toContain("同形字须拒");
    expect(ackLeakSummary(c)).toContain("缺失也须哑比对");
    expect(ackLeakSummary(c)).toContain("无秘密相关分支");
    expect(ackLeakSummary(c)).toContain("大小写敏感");
    expect(ackLeakSummary(c)).toContain("不许短路退出");
    expect(ackLeakSummary(c)).toContain("无论匹配位置工作量恒等");
    expect(ackLeakSummary(c)).toContain("不许宽松比对不许截断比对不许位置泄漏");
    expect(ackLeakSummary(c)).toContain("原值须保留不改写");
    expect(ackLeakSummary(c)).toContain("不是秘密不能单独鉴权");
        const f = clone(); f.leak_append_only_required = false;
    expect(validateAckLeakClaim(f).defects)
      .toContain("leak-append-only-required-denied");
    const g = clone(); g.leak_pagination_required = false;
    expect(validateAckLeakClaim(g).defects)
      .toContain("leak-pagination-required-denied");
    const h = clone(); h.leak_masked_preview_only = false;
    expect(validateAckLeakClaim(h).defects)
      .toContain("leak-masked-preview-only-denied");
    const i = clone(); i.leak_retention_guardrail_required = false;
    expect(validateAckLeakClaim(i).defects)
      .toContain("leak-retention-guardrail-required-denied");
    const j = clone(); j.edit_leak_opened = true;
    expect(validateAckLeakClaim(j).defects)
      .toContain("edit-leak-opened-claimed");
    expect(ackLeakSummary(c)).toContain("防泄漏源数据保留不删");
    expect(ackLeakSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.leak_source_retained_required = false;
    expect(validateAckLeakClaim(k).defects)
      .toContain("leak-source-retained-required-denied");
    const l = clone(); l.auto_leak_delete_opened = true;
    expect(validateAckLeakClaim(l).defects)
      .toContain("auto-leak-delete-opened-claimed");
    expect(ackLeakSummary(c)).toContain("防泄漏须逐文件比对");
    expect(ackLeakSummary(c)).toContain("算法须钉死");
    expect(ackLeakSummary(c)).toContain("不符须阻断不放行");
    expect(ackLeakSummary(c)).toContain("不许跳过校验");
    expect(ackLeakSummary(c)).toContain("防泄漏须连续不断");
    expect(ackLeakSummary(c)).toContain("顺序不可乱·首项须钉锚点·每项须引用前项防泄漏·断防泄漏须阻断");
    expect(ackLeakSummary(c)).toContain("缺口不许忽略放行");
    expect(ackLeakSummary(c)).toContain("不许改防泄漏");
    expect(ackLeakSummary(c)).toContain("错防泄漏不许忽略放行");
    expect(ackLeakSummary(c)).toContain("首项须钉锚点");
    expect(ackLeakSummary(c)).toContain("每项须引用前项防泄漏");
    expect(ackLeakSummary(c)).toContain("断防泄漏须阻断");
    expect(ackLeakSummary(c)).toContain("不自动改防泄漏");
    const m = clone(); m.leak_check_required = false;
    expect(validateAckLeakClaim(m).defects)
      .toContain("leak-check-required-denied");
    const n = clone(); n.leak_count_match_required = false;
    expect(validateAckLeakClaim(n).defects)
      .toContain("leak-count-match-required-denied");
    const o = clone(); o.leak_mismatch_ignored_opened = true;
    expect(validateAckLeakClaim(o).defects)
      .toContain("leak-mismatch-ignored-opened-claimed");
    const q = clone(); q.leak_full_scan_required = false;
    expect(validateAckLeakClaim(q).defects)
      .toContain("leak-full-scan-required-denied");
    const r2 = clone(); r2.leak_mismatch_blocks_required = false;
    expect(validateAckLeakClaim(r2).defects)
      .toContain("leak-mismatch-blocks-required-denied");
    const s2 = clone(); s2.leak_canonical_only_required = false;
    expect(validateAckLeakClaim(s2).defects)
      .toContain("leak-canonical-only-required-denied");
    const s3 = clone(); s3.leak_homoglyph_rejected_required = false;
    expect(validateAckLeakClaim(s3).defects)
      .toContain("leak-homoglyph-rejected-required-denied");
    const s4 = clone(); s4.leak_dummy_compare_required = false;
    expect(validateAckLeakClaim(s4).defects)
      .toContain("leak-dummy-compare-required-denied");
    const s5 = clone(); s5.leak_early_exit_opened = true;
    expect(validateAckLeakClaim(s5).defects)
      .toContain("leak-early-exit-opened-claimed");
    const t = clone(); t.leak_skip_opened = true;
    expect(validateAckLeakClaim(t).defects)
      .toContain("leak-skip-opened-claimed");
    const u = clone(); u.leak_continuous_required = false;
    expect(validateAckLeakClaim(u).defects)
      .toContain("leak-continuous-required-denied");
    const v = clone(); v.leak_order_required = false;
    expect(validateAckLeakClaim(v).defects)
      .toContain("leak-order-required-denied");
    const w = clone(); w.leak_gap_ignored_opened = true;
    expect(validateAckLeakClaim(w).defects)
      .toContain("leak-gap-ignored-opened-claimed");
    const x = clone(); x.leak_recheck_opened = true;
    expect(validateAckLeakClaim(x).defects)
      .toContain("leak-leak-recheck-opened-claimed");
    const y = clone(); y.leak_fork_ignored_opened = true;
    expect(validateAckLeakClaim(y).defects)
      .toContain("leak-fork-ignored-opened-claimed");
    const z1 = clone(); z1.leak_anchor_required = false;
    expect(validateAckLeakClaim(z1).defects)
      .toContain("leak-anchor-required-denied");
    const z2 = clone(); z2.leak_prev_hash_required = false;
    expect(validateAckLeakClaim(z2).defects)
      .toContain("leak-prev-hash-required-denied");
    const z3 = clone(); z3.leak_break_blocks_required = false;
    expect(validateAckLeakClaim(z3).defects)
      .toContain("leak-break-blocks-required-denied");
    const z4 = clone(); z4.auto_leak_opened = true;
    expect(validateAckLeakClaim(z4).defects)
      .toContain("auto-leak-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckLeak({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckLeak({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckLeak({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckLeak({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});

describe("cockpit-ack-leak-core key pins", () => {
  it("key stability pins denied/opened rejected", () => {
    for (const k of ["leak_unique_required",
      "leak_range_required", "leak_no_duplicate_required",
      "leak_monotonic_required", "leak_no_gap_required",
      "leak_no_dangling_required",
      "leak_points_to_source_required", "leak_branchless_required",
      "leak_case_sensitive_required",
      "leak_no_reuse_after_revoke_required", "leak_homoglyph_folded_required", "leak_case_folded_required", "leak_not_secret_required", "leak_original_preserved_required", "leak_canonical_only_required", "leak_homoglyph_rejected_required", "leak_dummy_compare_required", "leak_equal_work_required", "leak_length_independent_required", "leak_no_position_leak_required", "leak_constant_time_required", "leak_no_timing_leak_required", "leak_no_error_detail_leak_required", "leak_no_existence_leak_required", "leak_no_log_leak_required", "leak_no_response_leak_required"]) {
      const c = clone(); c[k] = false;
      expect(validateAckLeakClaim(c).ok).toBe(false);
    }
    for (const k of ["leak_queue_jump_opened",
      "leak_random_opened", "leak_reverse_opened",
      "auto_leak_recheck_opened", "silent_leak_recheck_opened",
      "leak_dangling_ignored_opened", "leak_value_export_opened",
      "leak_loose_opened", "leak_truncated_opened", "leak_early_exit_opened", "leak_position_leak_opened", "leak_leak_opened", "leak_secret_branch_opened", "leak_reuse_after_revoke_opened", "leak_value_mutated_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateAckLeakClaim(c).ok).toBe(false);
    }
    const a = clone(); a.leak_base = 0;
    expect(validateAckLeakClaim(a).defects)
      .toContain("leak-start-not-one");
    const b = clone(); b.leak_stride = 2;
    expect(validateAckLeakClaim(b).defects)
      .toContain("leak-stride-not-one");
    const d = clone(); d.leak_base = "1";
    expect(validateAckLeakClaim(d).ok).toBe(false);
    expect(ackLeakSummary(clone())).toContain("防泄漏须唯一");
    expect(ackLeakSummary(clone())).toContain("不许跳防泄漏");
    expect(ackLeakSummary(clone())).toContain("防泄漏不许悬空");
    expect(ackLeakSummary(clone())).toContain("防泄漏须指向原记录");
    expect(ackLeakSummary(clone())).toContain("只比对规范形式·同形字须拒·大小写敏感·不许短路退出·无论匹配位置工作量恒等·缺失也须哑比对·原值须保留不改写·无秘密相关分支·不是秘密不能单独鉴权·不许宽松比对不许截断比对不许位置泄漏");
    expect(ackLeakSummary(clone())).toContain("耗时不随匹配长度变·不许位置泄漏");
    expect(ackLeakSummary(clone())).toContain("撤销后不复用");
    expect(ackLeakSummary(clone())).toContain("防泄漏须防时序泄漏·错误信息不泄漏细节·存在性不泄漏须哑比对·日志不泄漏秘密·响应不区分不泄漏·不许位置泄漏");
    expect(ackLeakSummary(clone())).toContain("不匹配须阻断·不许跳过核对");
  });
});
