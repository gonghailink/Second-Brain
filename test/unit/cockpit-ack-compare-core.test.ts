import { describe, expect, it } from "vitest";
import {
  currentAckCompareClaim,
  planCockpitAckCompare,
  ackCompareEnabledPct,
  ackCompareLayout,
  ackCompareSummary,
  validateAckCompareClaim,
} from "../../src/lib/cockpit-ack-compare-core";

const clone = () => structuredClone(currentAckCompareClaim()) as any;

describe("cockpit-ack-compare-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckCompareClaim();
    expect(validateAckCompareClaim(c).ok).toBe(true);
    expect(ackCompareLayout(c)).toEqual([["overview"]]);
    expect(ackCompareEnabledPct(c)).toBeNull();
    expect(ackCompareSummary(c)).toContain("暂无比对记录");
    expect(ackCompareSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckCompareClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckCompareClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckCompareClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckCompareClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckCompareClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckCompareClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckCompareClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckCompareClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckCompareClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckCompareClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckCompareClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.compare_count = 1;
    c.system_compare_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckCompareClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.compare_active = true;
    expect(validateAckCompareClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.compare_count = 9; c.system_compare_count = 0;
    c.team_compare_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckCompareClaim(c);
    expect(v.defects).toContain("compare-counts-mismatch");
    expect(v.defects).toContain("compare-kind-counts-mismatch");
    const m = clone(); m.retained_compare_count = 1;
    expect(validateAckCompareClaim(m).defects)
      .toContain("verified-compare-exceeds-key");
    const d = clone(); d.max_compare = 0;
    expect(validateAckCompareClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckCompareClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckCompareClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_compare_opened", "export_compare_opened", "delete_compare_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "compare_opened", "compare_recompare_opened", "compare_fork_ignored_opened", "auto_compare_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckCompareClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "compare_trail_required", "compare_immutable", "commander_notification_required", "commander_ack_required", "compare_reference_required", "compare_required", "remind_before_escalation_required", "compare_append_only_required", "compare_pagination_required", "compare_masked_preview_only", "compare_retention_guardrail_required", "compare_source_retained_required", "compare_check_required", "compare_count_match_required", "compare_full_scan_required", "compare_mismatch_blocks_required", "compare_constant_time_required", "compare_full_length_required", "compare_canonical_only_required", "compare_homoglyph_rejected_required", "compare_dummy_compare_required", "compare_continuous_required", "compare_order_required", "compare_anchor_required", "compare_prev_hash_required", "compare_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckCompareClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckCompareClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckCompareClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_compare = 1;
    expect(validateAckCompareClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckCompareClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckCompareClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckCompareClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckCompareClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckCompareClaim(entry).ok).toBe(false);
  });

  it("section compare/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckCompareClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckCompareClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckCompareClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckCompareClaim(f).defects)
      .toContain("compare-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckCompareClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckCompareClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackCompareLayout(c)).toEqual([]);
    expect(ackCompareSummary(c)).toBe("");
    const d = clone(); d.show_compare = false;
    expect(ackCompareLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckCompareClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckCompareClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckCompareClaim(e).ok).toBe(false);
    expect(ackCompareSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackCompareSummary(c)).toContain("比对只追加不改删");
    expect(ackCompareSummary(c)).toContain("比对分页查看");
    expect(ackCompareSummary(c)).toContain("仅掩码预览");
    expect(ackCompareSummary(c)).toContain("保留护栏防误删对账证据");
    expect(ackCompareSummary(c)).toContain("比对须恒定时间防时序泄漏");
    expect(ackCompareSummary(c)).toContain("须全长比对不许短路截断");
    expect(ackCompareSummary(c)).toContain("只比对规范形式");
    expect(ackCompareSummary(c)).toContain("同形字须拒");
    expect(ackCompareSummary(c)).toContain("缺失也须哑比对");
    expect(ackCompareSummary(c)).toContain("无秘密相关分支");
    expect(ackCompareSummary(c)).toContain("大小写敏感");
    expect(ackCompareSummary(c)).toContain("不许短路退出");
    expect(ackCompareSummary(c)).toContain("无论匹配位置工作量恒等");
    expect(ackCompareSummary(c)).toContain("不许宽松比对不许截断比对不许位置泄漏");
    expect(ackCompareSummary(c)).toContain("原值须保留不改写");
    expect(ackCompareSummary(c)).toContain("不是秘密不能单独鉴权");
        const f = clone(); f.compare_append_only_required = false;
    expect(validateAckCompareClaim(f).defects)
      .toContain("compare-append-only-required-denied");
    const g = clone(); g.compare_pagination_required = false;
    expect(validateAckCompareClaim(g).defects)
      .toContain("compare-pagination-required-denied");
    const h = clone(); h.compare_masked_preview_only = false;
    expect(validateAckCompareClaim(h).defects)
      .toContain("compare-masked-preview-only-denied");
    const i = clone(); i.compare_retention_guardrail_required = false;
    expect(validateAckCompareClaim(i).defects)
      .toContain("compare-retention-guardrail-required-denied");
    const j = clone(); j.edit_compare_opened = true;
    expect(validateAckCompareClaim(j).defects)
      .toContain("edit-compare-opened-claimed");
    expect(ackCompareSummary(c)).toContain("比对源数据保留不删");
    expect(ackCompareSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.compare_source_retained_required = false;
    expect(validateAckCompareClaim(k).defects)
      .toContain("compare-source-retained-required-denied");
    const l = clone(); l.auto_compare_delete_opened = true;
    expect(validateAckCompareClaim(l).defects)
      .toContain("auto-compare-delete-opened-claimed");
    expect(ackCompareSummary(c)).toContain("比对须逐文件比对");
    expect(ackCompareSummary(c)).toContain("算法须钉死");
    expect(ackCompareSummary(c)).toContain("不符须阻断不放行");
    expect(ackCompareSummary(c)).toContain("不许跳过校验");
    expect(ackCompareSummary(c)).toContain("比对须连续不断");
    expect(ackCompareSummary(c)).toContain("顺序不可乱·首项须钉锚点·每项须引用前项比对·断比对须阻断");
    expect(ackCompareSummary(c)).toContain("缺口不许忽略放行");
    expect(ackCompareSummary(c)).toContain("不许改比对");
    expect(ackCompareSummary(c)).toContain("错比对不许忽略放行");
    expect(ackCompareSummary(c)).toContain("首项须钉锚点");
    expect(ackCompareSummary(c)).toContain("每项须引用前项比对");
    expect(ackCompareSummary(c)).toContain("断比对须阻断");
    expect(ackCompareSummary(c)).toContain("不自动改比对");
    const m = clone(); m.compare_check_required = false;
    expect(validateAckCompareClaim(m).defects)
      .toContain("compare-check-required-denied");
    const n = clone(); n.compare_count_match_required = false;
    expect(validateAckCompareClaim(n).defects)
      .toContain("compare-count-match-required-denied");
    const o = clone(); o.compare_mismatch_ignored_opened = true;
    expect(validateAckCompareClaim(o).defects)
      .toContain("compare-mismatch-ignored-opened-claimed");
    const q = clone(); q.compare_full_scan_required = false;
    expect(validateAckCompareClaim(q).defects)
      .toContain("compare-full-scan-required-denied");
    const r2 = clone(); r2.compare_mismatch_blocks_required = false;
    expect(validateAckCompareClaim(r2).defects)
      .toContain("compare-mismatch-blocks-required-denied");
    const s2 = clone(); s2.compare_canonical_only_required = false;
    expect(validateAckCompareClaim(s2).defects)
      .toContain("compare-canonical-only-required-denied");
    const s3 = clone(); s3.compare_homoglyph_rejected_required = false;
    expect(validateAckCompareClaim(s3).defects)
      .toContain("compare-homoglyph-rejected-required-denied");
    const s4 = clone(); s4.compare_dummy_compare_required = false;
    expect(validateAckCompareClaim(s4).defects)
      .toContain("compare-dummy-compare-required-denied");
    const s5 = clone(); s5.compare_early_exit_opened = true;
    expect(validateAckCompareClaim(s5).defects)
      .toContain("compare-early-exit-opened-claimed");
    const t = clone(); t.compare_skip_opened = true;
    expect(validateAckCompareClaim(t).defects)
      .toContain("compare-skip-opened-claimed");
    const u = clone(); u.compare_continuous_required = false;
    expect(validateAckCompareClaim(u).defects)
      .toContain("compare-continuous-required-denied");
    const v = clone(); v.compare_order_required = false;
    expect(validateAckCompareClaim(v).defects)
      .toContain("compare-order-required-denied");
    const w = clone(); w.compare_gap_ignored_opened = true;
    expect(validateAckCompareClaim(w).defects)
      .toContain("compare-gap-ignored-opened-claimed");
    const x = clone(); x.compare_recompare_opened = true;
    expect(validateAckCompareClaim(x).defects)
      .toContain("compare-recompare-opened-claimed");
    const y = clone(); y.compare_fork_ignored_opened = true;
    expect(validateAckCompareClaim(y).defects)
      .toContain("compare-fork-ignored-opened-claimed");
    const z1 = clone(); z1.compare_anchor_required = false;
    expect(validateAckCompareClaim(z1).defects)
      .toContain("compare-anchor-required-denied");
    const z2 = clone(); z2.compare_prev_hash_required = false;
    expect(validateAckCompareClaim(z2).defects)
      .toContain("compare-prev-hash-required-denied");
    const z3 = clone(); z3.compare_break_blocks_required = false;
    expect(validateAckCompareClaim(z3).defects)
      .toContain("compare-break-blocks-required-denied");
    const z4 = clone(); z4.auto_compare_opened = true;
    expect(validateAckCompareClaim(z4).defects)
      .toContain("auto-compare-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckCompare({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckCompare({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckCompare({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckCompare({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});

describe("cockpit-ack-compare-core key pins", () => {
  it("key stability pins denied/opened rejected", () => {
    for (const k of ["compare_unique_required",
      "compare_range_required", "compare_no_duplicate_required",
      "compare_monotonic_required", "compare_no_gap_required",
      "compare_no_dangling_required",
      "compare_points_to_source_required", "compare_branchless_required",
      "compare_case_sensitive_required",
      "compare_no_reuse_after_revoke_required", "compare_homoglyph_folded_required", "compare_case_folded_required", "compare_not_secret_required", "compare_original_preserved_required", "compare_canonical_only_required", "compare_homoglyph_rejected_required", "compare_dummy_compare_required"]) {
      const c = clone(); c[k] = false;
      expect(validateAckCompareClaim(c).ok).toBe(false);
    }
    for (const k of ["compare_queue_jump_opened",
      "compare_random_opened", "compare_reverse_opened",
      "auto_recompare_opened", "silent_recompare_opened",
      "compare_dangling_ignored_opened", "compare_value_export_opened",
      "compare_loose_opened", "compare_truncated_opened", "compare_early_exit_opened", "compare_position_leak_opened", "compare_reuse_after_revoke_opened", "compare_value_mutated_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateAckCompareClaim(c).ok).toBe(false);
    }
    const a = clone(); a.compare_base = 0;
    expect(validateAckCompareClaim(a).defects)
      .toContain("compare-start-not-one");
    const b = clone(); b.compare_stride = 2;
    expect(validateAckCompareClaim(b).defects)
      .toContain("compare-stride-not-one");
    const d = clone(); d.compare_base = "1";
    expect(validateAckCompareClaim(d).ok).toBe(false);
    expect(ackCompareSummary(clone())).toContain("比对须唯一");
    expect(ackCompareSummary(clone())).toContain("不许跳比对");
    expect(ackCompareSummary(clone())).toContain("比对不许悬空");
    expect(ackCompareSummary(clone())).toContain("比对须指向原记录");
    expect(ackCompareSummary(clone())).toContain("只比对规范形式·同形字须拒·大小写敏感·不许短路退出·无论匹配位置工作量恒等·缺失也须哑比对·原值须保留不改写·无秘密相关分支·不是秘密不能单独鉴权·不许宽松比对不许截断比对不许位置泄漏");
    expect(ackCompareSummary(clone())).toContain("撤销后不复用");
    expect(ackCompareSummary(clone())).toContain("不匹配须阻断·不许跳过核对");
  });
});
