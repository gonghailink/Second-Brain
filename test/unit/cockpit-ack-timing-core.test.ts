import { describe, expect, it } from "vitest";
import {
  currentAckTimingClaim,
  planCockpitAckTiming,
  ackTimingEnabledPct,
  ackTimingLayout,
  ackTimingSummary,
  validateAckTimingClaim,
} from "../../src/lib/cockpit-ack-timing-core";

const clone = () => structuredClone(currentAckTimingClaim()) as any;

describe("cockpit-ack-timing-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckTimingClaim();
    expect(validateAckTimingClaim(c).ok).toBe(true);
    expect(ackTimingLayout(c)).toEqual([["overview"]]);
    expect(ackTimingEnabledPct(c)).toBeNull();
    expect(ackTimingSummary(c)).toContain("暂无时序记录");
    expect(ackTimingSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckTimingClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckTimingClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckTimingClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckTimingClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckTimingClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckTimingClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckTimingClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckTimingClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckTimingClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckTimingClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckTimingClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.timing_count = 1;
    c.system_timing_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckTimingClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.timing_active = true;
    expect(validateAckTimingClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.timing_count = 9; c.system_timing_count = 0;
    c.team_timing_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckTimingClaim(c);
    expect(v.defects).toContain("timing-counts-mismatch");
    expect(v.defects).toContain("timing-kind-counts-mismatch");
    const m = clone(); m.retained_timing_count = 1;
    expect(validateAckTimingClaim(m).defects)
      .toContain("verified-timing-exceeds-key");
    const d = clone(); d.max_timing = 0;
    expect(validateAckTimingClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckTimingClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckTimingClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_timing_opened", "export_timing_opened", "delete_timing_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "timing_opened", "timing_retiming_opened", "timing_fork_ignored_opened", "auto_timing_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckTimingClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "timing_trail_required", "timing_immutable", "commander_notification_required", "commander_ack_required", "timing_reference_required", "timing_required", "remind_before_escalation_required", "timing_append_only_required", "timing_pagination_required", "timing_masked_preview_only", "timing_retention_guardrail_required", "timing_source_retained_required", "timing_check_required", "timing_count_match_required", "timing_full_scan_required", "timing_mismatch_blocks_required", "timing_constant_time_required", "timing_full_length_required", "timing_canonical_only_required", "timing_homoglyph_rejected_required", "timing_dummy_compare_required", "timing_continuous_required", "timing_order_required", "timing_anchor_required", "timing_prev_hash_required", "timing_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckTimingClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckTimingClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckTimingClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_timing = 1;
    expect(validateAckTimingClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckTimingClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckTimingClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckTimingClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckTimingClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckTimingClaim(entry).ok).toBe(false);
  });

  it("section timing/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckTimingClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckTimingClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckTimingClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckTimingClaim(f).defects)
      .toContain("timing-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckTimingClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckTimingClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackTimingLayout(c)).toEqual([]);
    expect(ackTimingSummary(c)).toBe("");
    const d = clone(); d.show_timing = false;
    expect(ackTimingLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckTimingClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckTimingClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckTimingClaim(e).ok).toBe(false);
    expect(ackTimingSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackTimingSummary(c)).toContain("时序只追加不改删");
    expect(ackTimingSummary(c)).toContain("时序分页查看");
    expect(ackTimingSummary(c)).toContain("仅掩码预览");
    expect(ackTimingSummary(c)).toContain("保留护栏防误删对账证据");
    expect(ackTimingSummary(c)).toContain("时序须恒定时间防时序泄漏·耗时不随匹配长度变·不许位置泄漏");
    expect(ackTimingSummary(c)).toContain("须全长比对不许短路截断");
    expect(ackTimingSummary(c)).toContain("只比对规范形式");
    expect(ackTimingSummary(c)).toContain("同形字须拒");
    expect(ackTimingSummary(c)).toContain("缺失也须哑比对");
    expect(ackTimingSummary(c)).toContain("无秘密相关分支");
    expect(ackTimingSummary(c)).toContain("大小写敏感");
    expect(ackTimingSummary(c)).toContain("不许短路退出");
    expect(ackTimingSummary(c)).toContain("无论匹配位置工作量恒等");
    expect(ackTimingSummary(c)).toContain("不许宽松比对不许截断比对不许位置泄漏");
    expect(ackTimingSummary(c)).toContain("原值须保留不改写");
    expect(ackTimingSummary(c)).toContain("不是秘密不能单独鉴权");
        const f = clone(); f.timing_append_only_required = false;
    expect(validateAckTimingClaim(f).defects)
      .toContain("timing-append-only-required-denied");
    const g = clone(); g.timing_pagination_required = false;
    expect(validateAckTimingClaim(g).defects)
      .toContain("timing-pagination-required-denied");
    const h = clone(); h.timing_masked_preview_only = false;
    expect(validateAckTimingClaim(h).defects)
      .toContain("timing-masked-preview-only-denied");
    const i = clone(); i.timing_retention_guardrail_required = false;
    expect(validateAckTimingClaim(i).defects)
      .toContain("timing-retention-guardrail-required-denied");
    const j = clone(); j.edit_timing_opened = true;
    expect(validateAckTimingClaim(j).defects)
      .toContain("edit-timing-opened-claimed");
    expect(ackTimingSummary(c)).toContain("时序源数据保留不删");
    expect(ackTimingSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.timing_source_retained_required = false;
    expect(validateAckTimingClaim(k).defects)
      .toContain("timing-source-retained-required-denied");
    const l = clone(); l.auto_timing_delete_opened = true;
    expect(validateAckTimingClaim(l).defects)
      .toContain("auto-timing-delete-opened-claimed");
    expect(ackTimingSummary(c)).toContain("时序须逐文件比对");
    expect(ackTimingSummary(c)).toContain("算法须钉死");
    expect(ackTimingSummary(c)).toContain("不符须阻断不放行");
    expect(ackTimingSummary(c)).toContain("不许跳过校验");
    expect(ackTimingSummary(c)).toContain("时序须连续不断");
    expect(ackTimingSummary(c)).toContain("顺序不可乱·首项须钉锚点·每项须引用前项时序·断时序须阻断");
    expect(ackTimingSummary(c)).toContain("缺口不许忽略放行");
    expect(ackTimingSummary(c)).toContain("不许改时序");
    expect(ackTimingSummary(c)).toContain("错时序不许忽略放行");
    expect(ackTimingSummary(c)).toContain("首项须钉锚点");
    expect(ackTimingSummary(c)).toContain("每项须引用前项时序");
    expect(ackTimingSummary(c)).toContain("断时序须阻断");
    expect(ackTimingSummary(c)).toContain("不自动改时序");
    const m = clone(); m.timing_check_required = false;
    expect(validateAckTimingClaim(m).defects)
      .toContain("timing-check-required-denied");
    const n = clone(); n.timing_count_match_required = false;
    expect(validateAckTimingClaim(n).defects)
      .toContain("timing-count-match-required-denied");
    const o = clone(); o.timing_mismatch_ignored_opened = true;
    expect(validateAckTimingClaim(o).defects)
      .toContain("timing-mismatch-ignored-opened-claimed");
    const q = clone(); q.timing_full_scan_required = false;
    expect(validateAckTimingClaim(q).defects)
      .toContain("timing-full-scan-required-denied");
    const r2 = clone(); r2.timing_mismatch_blocks_required = false;
    expect(validateAckTimingClaim(r2).defects)
      .toContain("timing-mismatch-blocks-required-denied");
    const s2 = clone(); s2.timing_canonical_only_required = false;
    expect(validateAckTimingClaim(s2).defects)
      .toContain("timing-canonical-only-required-denied");
    const s3 = clone(); s3.timing_homoglyph_rejected_required = false;
    expect(validateAckTimingClaim(s3).defects)
      .toContain("timing-homoglyph-rejected-required-denied");
    const s4 = clone(); s4.timing_dummy_compare_required = false;
    expect(validateAckTimingClaim(s4).defects)
      .toContain("timing-dummy-compare-required-denied");
    const s5 = clone(); s5.timing_early_exit_opened = true;
    expect(validateAckTimingClaim(s5).defects)
      .toContain("timing-early-exit-opened-claimed");
    const t = clone(); t.timing_skip_opened = true;
    expect(validateAckTimingClaim(t).defects)
      .toContain("timing-skip-opened-claimed");
    const u = clone(); u.timing_continuous_required = false;
    expect(validateAckTimingClaim(u).defects)
      .toContain("timing-continuous-required-denied");
    const v = clone(); v.timing_order_required = false;
    expect(validateAckTimingClaim(v).defects)
      .toContain("timing-order-required-denied");
    const w = clone(); w.timing_gap_ignored_opened = true;
    expect(validateAckTimingClaim(w).defects)
      .toContain("timing-gap-ignored-opened-claimed");
    const x = clone(); x.timing_retiming_opened = true;
    expect(validateAckTimingClaim(x).defects)
      .toContain("timing-retiming-opened-claimed");
    const y = clone(); y.timing_fork_ignored_opened = true;
    expect(validateAckTimingClaim(y).defects)
      .toContain("timing-fork-ignored-opened-claimed");
    const z1 = clone(); z1.timing_anchor_required = false;
    expect(validateAckTimingClaim(z1).defects)
      .toContain("timing-anchor-required-denied");
    const z2 = clone(); z2.timing_prev_hash_required = false;
    expect(validateAckTimingClaim(z2).defects)
      .toContain("timing-prev-hash-required-denied");
    const z3 = clone(); z3.timing_break_blocks_required = false;
    expect(validateAckTimingClaim(z3).defects)
      .toContain("timing-break-blocks-required-denied");
    const z4 = clone(); z4.auto_timing_opened = true;
    expect(validateAckTimingClaim(z4).defects)
      .toContain("auto-timing-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckTiming({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckTiming({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckTiming({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckTiming({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});

describe("cockpit-ack-timing-core key pins", () => {
  it("key stability pins denied/opened rejected", () => {
    for (const k of ["timing_unique_required",
      "timing_range_required", "timing_no_duplicate_required",
      "timing_monotonic_required", "timing_no_gap_required",
      "timing_no_dangling_required",
      "timing_points_to_source_required", "timing_branchless_required",
      "timing_case_sensitive_required",
      "timing_no_reuse_after_revoke_required", "timing_homoglyph_folded_required", "timing_case_folded_required", "timing_not_secret_required", "timing_original_preserved_required", "timing_canonical_only_required", "timing_homoglyph_rejected_required", "timing_dummy_compare_required", "timing_equal_work_required", "timing_length_independent_required", "timing_no_position_leak_required", "timing_constant_time_required"]) {
      const c = clone(); c[k] = false;
      expect(validateAckTimingClaim(c).ok).toBe(false);
    }
    for (const k of ["timing_queue_jump_opened",
      "timing_random_opened", "timing_reverse_opened",
      "auto_retiming_opened", "silent_retiming_opened",
      "timing_dangling_ignored_opened", "timing_value_export_opened",
      "timing_loose_opened", "timing_truncated_opened", "timing_early_exit_opened", "timing_position_leak_opened", "timing_leak_opened", "timing_secret_branch_opened", "timing_reuse_after_revoke_opened", "timing_value_mutated_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateAckTimingClaim(c).ok).toBe(false);
    }
    const a = clone(); a.timing_base = 0;
    expect(validateAckTimingClaim(a).defects)
      .toContain("timing-start-not-one");
    const b = clone(); b.timing_stride = 2;
    expect(validateAckTimingClaim(b).defects)
      .toContain("timing-stride-not-one");
    const d = clone(); d.timing_base = "1";
    expect(validateAckTimingClaim(d).ok).toBe(false);
    expect(ackTimingSummary(clone())).toContain("时序须唯一");
    expect(ackTimingSummary(clone())).toContain("不许跳时序");
    expect(ackTimingSummary(clone())).toContain("时序不许悬空");
    expect(ackTimingSummary(clone())).toContain("时序须指向原记录");
    expect(ackTimingSummary(clone())).toContain("只比对规范形式·同形字须拒·大小写敏感·不许短路退出·无论匹配位置工作量恒等·缺失也须哑比对·原值须保留不改写·无秘密相关分支·不是秘密不能单独鉴权·不许宽松比对不许截断比对不许位置泄漏");
    expect(ackTimingSummary(clone())).toContain("耗时不随匹配长度变·不许位置泄漏");
    expect(ackTimingSummary(clone())).toContain("撤销后不复用");
    expect(ackTimingSummary(clone())).toContain("不匹配须阻断·不许跳过核对");
  });
});
