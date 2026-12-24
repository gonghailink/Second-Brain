import { describe, expect, it } from "vitest";
import {
  currentAckNormalizeClaim,
  planCockpitAckNormalize,
  ackNormalizeEnabledPct,
  ackNormalizeLayout,
  ackNormalizeSummary,
  validateAckNormalizeClaim,
} from "../../src/lib/cockpit-ack-normalize-core";

const clone = () => structuredClone(currentAckNormalizeClaim()) as any;

describe("cockpit-ack-normalize-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckNormalizeClaim();
    expect(validateAckNormalizeClaim(c).ok).toBe(true);
    expect(ackNormalizeLayout(c)).toEqual([["overview"]]);
    expect(ackNormalizeEnabledPct(c)).toBeNull();
    expect(ackNormalizeSummary(c)).toContain("暂无规范化记录");
    expect(ackNormalizeSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckNormalizeClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckNormalizeClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckNormalizeClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckNormalizeClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckNormalizeClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckNormalizeClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckNormalizeClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckNormalizeClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckNormalizeClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckNormalizeClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckNormalizeClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.normalize_count = 1;
    c.system_normalize_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckNormalizeClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.normalize_active = true;
    expect(validateAckNormalizeClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.normalize_count = 9; c.system_normalize_count = 0;
    c.team_normalize_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckNormalizeClaim(c);
    expect(v.defects).toContain("normalize-counts-mismatch");
    expect(v.defects).toContain("normalize-kind-counts-mismatch");
    const m = clone(); m.retained_normalize_count = 1;
    expect(validateAckNormalizeClaim(m).defects)
      .toContain("verified-normalize-exceeds-key");
    const d = clone(); d.max_normalize = 0;
    expect(validateAckNormalizeClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckNormalizeClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckNormalizeClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_normalize_opened", "export_normalize_opened", "delete_normalize_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "normalize_opened", "normalize_renormalize_opened", "normalize_fork_ignored_opened", "auto_normalize_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckNormalizeClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "normalize_trail_required", "normalize_immutable", "commander_notification_required", "commander_ack_required", "normalize_reference_required", "normalize_required", "remind_before_escalation_required", "normalize_append_only_required", "normalize_pagination_required", "normalize_masked_preview_only", "normalize_retention_guardrail_required", "normalize_source_retained_required", "normalize_check_required", "normalize_count_match_required", "normalize_compare_required", "normalize_mismatch_blocks_required", "normalize_form_pinned_required", "normalize_zero_width_stripped_required", "normalize_idempotent_required", "normalize_continuous_required", "normalize_order_required", "normalize_anchor_required", "normalize_prev_hash_required", "normalize_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckNormalizeClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckNormalizeClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckNormalizeClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_normalize = 1;
    expect(validateAckNormalizeClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckNormalizeClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckNormalizeClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckNormalizeClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckNormalizeClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckNormalizeClaim(entry).ok).toBe(false);
  });

  it("section normalize/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckNormalizeClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckNormalizeClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckNormalizeClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckNormalizeClaim(f).defects)
      .toContain("normalize-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckNormalizeClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckNormalizeClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackNormalizeLayout(c)).toEqual([]);
    expect(ackNormalizeSummary(c)).toBe("");
    const d = clone(); d.show_normalize = false;
    expect(ackNormalizeLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckNormalizeClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckNormalizeClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckNormalizeClaim(e).ok).toBe(false);
    expect(ackNormalizeSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackNormalizeSummary(c)).toContain("规范化只追加不改删");
    expect(ackNormalizeSummary(c)).toContain("规范化分页查看");
    expect(ackNormalizeSummary(c)).toContain("仅掩码预览");
    expect(ackNormalizeSummary(c)).toContain("保留护栏防误删对账证据");
    expect(ackNormalizeSummary(c)).toContain("形式钉死NFKC");
    expect(ackNormalizeSummary(c)).toContain("零宽须剥离");
    expect(ackNormalizeSummary(c)).toContain("规范化须幂等");
    expect(ackNormalizeSummary(c)).toContain("只供比对");
    expect(ackNormalizeSummary(c)).toContain("首尾空白须修剪");
    expect(ackNormalizeSummary(c)).toContain("同形字须折叠");
    expect(ackNormalizeSummary(c)).toContain("大小写须保留");
    expect(ackNormalizeSummary(c)).toContain("不许空白同形字自由形式");
    expect(ackNormalizeSummary(c)).toContain("原值须保留不改写");
    expect(ackNormalizeSummary(c)).toContain("不是秘密不能单独鉴权");
        const f = clone(); f.normalize_append_only_required = false;
    expect(validateAckNormalizeClaim(f).defects)
      .toContain("normalize-append-only-required-denied");
    const g = clone(); g.normalize_pagination_required = false;
    expect(validateAckNormalizeClaim(g).defects)
      .toContain("normalize-pagination-required-denied");
    const h = clone(); h.normalize_masked_preview_only = false;
    expect(validateAckNormalizeClaim(h).defects)
      .toContain("normalize-masked-preview-only-denied");
    const i = clone(); i.normalize_retention_guardrail_required = false;
    expect(validateAckNormalizeClaim(i).defects)
      .toContain("normalize-retention-guardrail-required-denied");
    const j = clone(); j.edit_normalize_opened = true;
    expect(validateAckNormalizeClaim(j).defects)
      .toContain("edit-normalize-opened-claimed");
    expect(ackNormalizeSummary(c)).toContain("规范化源数据保留不删");
    expect(ackNormalizeSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.normalize_source_retained_required = false;
    expect(validateAckNormalizeClaim(k).defects)
      .toContain("normalize-source-retained-required-denied");
    const l = clone(); l.auto_normalize_delete_opened = true;
    expect(validateAckNormalizeClaim(l).defects)
      .toContain("auto-normalize-delete-opened-claimed");
    expect(ackNormalizeSummary(c)).toContain("规范化须逐文件比对规范化");
    expect(ackNormalizeSummary(c)).toContain("算法须钉死");
    expect(ackNormalizeSummary(c)).toContain("不符须阻断不放行");
    expect(ackNormalizeSummary(c)).toContain("不许跳过校验");
    expect(ackNormalizeSummary(c)).toContain("规范化须连续不断");
    expect(ackNormalizeSummary(c)).toContain("顺序不可乱·首项须钉锚点·每项须引用前项规范化·断规范化须阻断");
    expect(ackNormalizeSummary(c)).toContain("缺口不许忽略放行");
    expect(ackNormalizeSummary(c)).toContain("不许改规范化");
    expect(ackNormalizeSummary(c)).toContain("错规范化不许忽略放行");
    expect(ackNormalizeSummary(c)).toContain("首项须钉锚点");
    expect(ackNormalizeSummary(c)).toContain("每项须引用前项规范化");
    expect(ackNormalizeSummary(c)).toContain("断规范化须阻断");
    expect(ackNormalizeSummary(c)).toContain("不自动改规范化");
    const m = clone(); m.normalize_check_required = false;
    expect(validateAckNormalizeClaim(m).defects)
      .toContain("normalize-check-required-denied");
    const n = clone(); n.normalize_count_match_required = false;
    expect(validateAckNormalizeClaim(n).defects)
      .toContain("normalize-count-match-required-denied");
    const o = clone(); o.normalize_mismatch_ignored_opened = true;
    expect(validateAckNormalizeClaim(o).defects)
      .toContain("normalize-mismatch-ignored-opened-claimed");
    const q = clone(); q.normalize_compare_required = false;
    expect(validateAckNormalizeClaim(q).defects)
      .toContain("normalize-compare-required-denied");
    const r2 = clone(); r2.normalize_mismatch_blocks_required = false;
    expect(validateAckNormalizeClaim(r2).defects)
      .toContain("normalize-mismatch-blocks-required-denied");
    const s2 = clone(); s2.normalize_form_pinned_required = false;
    expect(validateAckNormalizeClaim(s2).defects)
      .toContain("normalize-form-pinned-required-denied");
    const s3 = clone(); s3.normalize_zero_width_stripped_required = false;
    expect(validateAckNormalizeClaim(s3).defects)
      .toContain("normalize-zero-width-stripped-required-denied");
    const s4 = clone(); s4.normalize_idempotent_required = false;
    expect(validateAckNormalizeClaim(s4).defects)
      .toContain("normalize-idempotent-required-denied");
    const s5 = clone(); s5.normalize_whitespace_allowed_opened = true;
    expect(validateAckNormalizeClaim(s5).defects)
      .toContain("normalize-whitespace-allowed-opened-claimed");
    const t = clone(); t.normalize_skip_opened = true;
    expect(validateAckNormalizeClaim(t).defects)
      .toContain("normalize-skip-opened-claimed");
    const u = clone(); u.normalize_continuous_required = false;
    expect(validateAckNormalizeClaim(u).defects)
      .toContain("normalize-continuous-required-denied");
    const v = clone(); v.normalize_order_required = false;
    expect(validateAckNormalizeClaim(v).defects)
      .toContain("normalize-order-required-denied");
    const w = clone(); w.normalize_gap_ignored_opened = true;
    expect(validateAckNormalizeClaim(w).defects)
      .toContain("normalize-gap-ignored-opened-claimed");
    const x = clone(); x.normalize_renormalize_opened = true;
    expect(validateAckNormalizeClaim(x).defects)
      .toContain("normalize-renormalize-opened-claimed");
    const y = clone(); y.normalize_fork_ignored_opened = true;
    expect(validateAckNormalizeClaim(y).defects)
      .toContain("normalize-fork-ignored-opened-claimed");
    const z1 = clone(); z1.normalize_anchor_required = false;
    expect(validateAckNormalizeClaim(z1).defects)
      .toContain("normalize-anchor-required-denied");
    const z2 = clone(); z2.normalize_prev_hash_required = false;
    expect(validateAckNormalizeClaim(z2).defects)
      .toContain("normalize-prev-hash-required-denied");
    const z3 = clone(); z3.normalize_break_blocks_required = false;
    expect(validateAckNormalizeClaim(z3).defects)
      .toContain("normalize-break-blocks-required-denied");
    const z4 = clone(); z4.auto_normalize_opened = true;
    expect(validateAckNormalizeClaim(z4).defects)
      .toContain("auto-normalize-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckNormalize({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckNormalize({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckNormalize({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckNormalize({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});

describe("cockpit-ack-normalize-core key pins", () => {
  it("key stability pins denied/opened rejected", () => {
    for (const k of ["normalize_unique_required",
      "normalize_range_required", "normalize_no_duplicate_required",
      "normalize_monotonic_required", "normalize_no_gap_required",
      "normalize_no_dangling_required",
      "normalize_points_to_source_required", "normalize_compare_only_required",
      "normalize_whitespace_trimmed_required",
      "normalize_no_reuse_after_revoke_required", "normalize_homoglyph_folded_required", "normalize_case_preserved_required", "normalize_not_secret_required", "normalize_original_preserved_required", "normalize_form_pinned_required", "normalize_zero_width_stripped_required", "normalize_idempotent_required"]) {
      const c = clone(); c[k] = false;
      expect(validateAckNormalizeClaim(c).ok).toBe(false);
    }
    for (const k of ["normalize_queue_jump_opened",
      "normalize_random_opened", "normalize_reverse_opened",
      "auto_renormalize_opened", "silent_renormalize_opened",
      "normalize_dangling_ignored_opened", "normalize_value_export_opened",
      "normalize_freeform_opened", "normalize_whitespace_allowed_opened", "normalize_homoglyph_allowed_opened", "normalize_reuse_after_revoke_opened", "normalize_value_mutated_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateAckNormalizeClaim(c).ok).toBe(false);
    }
    const a = clone(); a.normalize_base = 0;
    expect(validateAckNormalizeClaim(a).defects)
      .toContain("normalize-start-not-one");
    const b = clone(); b.normalize_stride = 2;
    expect(validateAckNormalizeClaim(b).defects)
      .toContain("normalize-stride-not-one");
    const d = clone(); d.normalize_base = "1";
    expect(validateAckNormalizeClaim(d).ok).toBe(false);
    expect(ackNormalizeSummary(clone())).toContain("规范化须唯一");
    expect(ackNormalizeSummary(clone())).toContain("不许跳规范化");
    expect(ackNormalizeSummary(clone())).toContain("规范化不许悬空");
    expect(ackNormalizeSummary(clone())).toContain("规范化须指向原记录");
    expect(ackNormalizeSummary(clone())).toContain("形式钉死NFKC·零宽须剥离·首尾空白须修剪·同形字须折叠·大小写须保留·规范化须幂等·原值须保留不改写·只供比对·不是秘密不能单独鉴权·不许空白同形字自由形式");
    expect(ackNormalizeSummary(clone())).toContain("撤销后不复用");
    expect(ackNormalizeSummary(clone())).toContain("不匹配须阻断·不许跳过核对");
  });
});
