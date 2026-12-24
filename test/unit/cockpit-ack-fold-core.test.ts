import { describe, expect, it } from "vitest";
import {
  currentAckFoldClaim,
  planCockpitAckFold,
  ackFoldEnabledPct,
  ackFoldLayout,
  ackFoldSummary,
  validateAckFoldClaim,
} from "../../src/lib/cockpit-ack-fold-core";

const clone = () => structuredClone(currentAckFoldClaim()) as any;

describe("cockpit-ack-fold-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckFoldClaim();
    expect(validateAckFoldClaim(c).ok).toBe(true);
    expect(ackFoldLayout(c)).toEqual([["overview"]]);
    expect(ackFoldEnabledPct(c)).toBeNull();
    expect(ackFoldSummary(c)).toContain("暂无折叠记录");
    expect(ackFoldSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckFoldClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckFoldClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckFoldClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckFoldClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckFoldClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckFoldClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckFoldClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckFoldClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckFoldClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckFoldClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckFoldClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.fold_count = 1;
    c.system_fold_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckFoldClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.fold_active = true;
    expect(validateAckFoldClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.fold_count = 9; c.system_fold_count = 0;
    c.team_fold_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckFoldClaim(c);
    expect(v.defects).toContain("fold-counts-mismatch");
    expect(v.defects).toContain("fold-kind-counts-mismatch");
    const m = clone(); m.retained_fold_count = 1;
    expect(validateAckFoldClaim(m).defects)
      .toContain("verified-fold-exceeds-key");
    const d = clone(); d.max_fold = 0;
    expect(validateAckFoldClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckFoldClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckFoldClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_fold_opened", "export_fold_opened", "delete_fold_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "fold_opened", "fold_refold_opened", "fold_fork_ignored_opened", "auto_fold_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckFoldClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "fold_trail_required", "fold_immutable", "commander_notification_required", "commander_ack_required", "fold_reference_required", "fold_required", "remind_before_escalation_required", "fold_append_only_required", "fold_pagination_required", "fold_masked_preview_only", "fold_retention_guardrail_required", "fold_source_retained_required", "fold_check_required", "fold_count_match_required", "fold_compare_required", "fold_mismatch_blocks_required", "fold_table_pinned_required", "fold_collision_not_ignored_required", "fold_form_pinned_required", "fold_zero_width_stripped_required", "fold_idempotent_required", "fold_continuous_required", "fold_order_required", "fold_anchor_required", "fold_prev_hash_required", "fold_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckFoldClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckFoldClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckFoldClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_fold = 1;
    expect(validateAckFoldClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckFoldClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckFoldClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckFoldClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckFoldClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckFoldClaim(entry).ok).toBe(false);
  });

  it("section fold/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckFoldClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckFoldClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckFoldClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckFoldClaim(f).defects)
      .toContain("fold-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckFoldClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckFoldClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackFoldLayout(c)).toEqual([]);
    expect(ackFoldSummary(c)).toBe("");
    const d = clone(); d.show_fold = false;
    expect(ackFoldLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckFoldClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckFoldClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckFoldClaim(e).ok).toBe(false);
    expect(ackFoldSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackFoldSummary(c)).toContain("折叠只追加不改删");
    expect(ackFoldSummary(c)).toContain("折叠分页查看");
    expect(ackFoldSummary(c)).toContain("仅掩码预览");
    expect(ackFoldSummary(c)).toContain("保留护栏防误删对账证据");
    expect(ackFoldSummary(c)).toContain("折叠表须钉死");
    expect(ackFoldSummary(c)).toContain("多对一碰撞不许忽略放行");
    expect(ackFoldSummary(c)).toContain("形式钉死NFKC");
    expect(ackFoldSummary(c)).toContain("零宽须剥离");
    expect(ackFoldSummary(c)).toContain("折叠须幂等");
    expect(ackFoldSummary(c)).toContain("只供比对");
    expect(ackFoldSummary(c)).toContain("首尾空白须修剪");
    expect(ackFoldSummary(c)).toContain("同形字全角须折叠");
    expect(ackFoldSummary(c)).toContain("大小写须折叠");
    expect(ackFoldSummary(c)).toContain("不许空白同形字自由形式");
    expect(ackFoldSummary(c)).toContain("原值须保留不改写");
    expect(ackFoldSummary(c)).toContain("不是秘密不能单独鉴权");
        const f = clone(); f.fold_append_only_required = false;
    expect(validateAckFoldClaim(f).defects)
      .toContain("fold-append-only-required-denied");
    const g = clone(); g.fold_pagination_required = false;
    expect(validateAckFoldClaim(g).defects)
      .toContain("fold-pagination-required-denied");
    const h = clone(); h.fold_masked_preview_only = false;
    expect(validateAckFoldClaim(h).defects)
      .toContain("fold-masked-preview-only-denied");
    const i = clone(); i.fold_retention_guardrail_required = false;
    expect(validateAckFoldClaim(i).defects)
      .toContain("fold-retention-guardrail-required-denied");
    const j = clone(); j.edit_fold_opened = true;
    expect(validateAckFoldClaim(j).defects)
      .toContain("edit-fold-opened-claimed");
    expect(ackFoldSummary(c)).toContain("折叠源数据保留不删");
    expect(ackFoldSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.fold_source_retained_required = false;
    expect(validateAckFoldClaim(k).defects)
      .toContain("fold-source-retained-required-denied");
    const l = clone(); l.auto_fold_delete_opened = true;
    expect(validateAckFoldClaim(l).defects)
      .toContain("auto-fold-delete-opened-claimed");
    expect(ackFoldSummary(c)).toContain("折叠须逐文件比对折叠");
    expect(ackFoldSummary(c)).toContain("算法须钉死");
    expect(ackFoldSummary(c)).toContain("不符须阻断不放行");
    expect(ackFoldSummary(c)).toContain("不许跳过校验");
    expect(ackFoldSummary(c)).toContain("折叠须连续不断");
    expect(ackFoldSummary(c)).toContain("顺序不可乱·首项须钉锚点·每项须引用前项折叠·断折叠须阻断");
    expect(ackFoldSummary(c)).toContain("缺口不许忽略放行");
    expect(ackFoldSummary(c)).toContain("不许改折叠");
    expect(ackFoldSummary(c)).toContain("错折叠不许忽略放行");
    expect(ackFoldSummary(c)).toContain("首项须钉锚点");
    expect(ackFoldSummary(c)).toContain("每项须引用前项折叠");
    expect(ackFoldSummary(c)).toContain("断折叠须阻断");
    expect(ackFoldSummary(c)).toContain("不自动改折叠");
    const m = clone(); m.fold_check_required = false;
    expect(validateAckFoldClaim(m).defects)
      .toContain("fold-check-required-denied");
    const n = clone(); n.fold_count_match_required = false;
    expect(validateAckFoldClaim(n).defects)
      .toContain("fold-count-match-required-denied");
    const o = clone(); o.fold_mismatch_ignored_opened = true;
    expect(validateAckFoldClaim(o).defects)
      .toContain("fold-mismatch-ignored-opened-claimed");
    const q = clone(); q.fold_compare_required = false;
    expect(validateAckFoldClaim(q).defects)
      .toContain("fold-compare-required-denied");
    const r2 = clone(); r2.fold_mismatch_blocks_required = false;
    expect(validateAckFoldClaim(r2).defects)
      .toContain("fold-mismatch-blocks-required-denied");
    const s2 = clone(); s2.fold_form_pinned_required = false;
    expect(validateAckFoldClaim(s2).defects)
      .toContain("fold-form-pinned-required-denied");
    const s3 = clone(); s3.fold_zero_width_stripped_required = false;
    expect(validateAckFoldClaim(s3).defects)
      .toContain("fold-zero-width-stripped-required-denied");
    const s4 = clone(); s4.fold_idempotent_required = false;
    expect(validateAckFoldClaim(s4).defects)
      .toContain("fold-idempotent-required-denied");
    const s5 = clone(); s5.fold_whitespace_allowed_opened = true;
    expect(validateAckFoldClaim(s5).defects)
      .toContain("fold-whitespace-allowed-opened-claimed");
    const t = clone(); t.fold_skip_opened = true;
    expect(validateAckFoldClaim(t).defects)
      .toContain("fold-skip-opened-claimed");
    const u = clone(); u.fold_continuous_required = false;
    expect(validateAckFoldClaim(u).defects)
      .toContain("fold-continuous-required-denied");
    const v = clone(); v.fold_order_required = false;
    expect(validateAckFoldClaim(v).defects)
      .toContain("fold-order-required-denied");
    const w = clone(); w.fold_gap_ignored_opened = true;
    expect(validateAckFoldClaim(w).defects)
      .toContain("fold-gap-ignored-opened-claimed");
    const x = clone(); x.fold_refold_opened = true;
    expect(validateAckFoldClaim(x).defects)
      .toContain("fold-refold-opened-claimed");
    const y = clone(); y.fold_fork_ignored_opened = true;
    expect(validateAckFoldClaim(y).defects)
      .toContain("fold-fork-ignored-opened-claimed");
    const z1 = clone(); z1.fold_anchor_required = false;
    expect(validateAckFoldClaim(z1).defects)
      .toContain("fold-anchor-required-denied");
    const z2 = clone(); z2.fold_prev_hash_required = false;
    expect(validateAckFoldClaim(z2).defects)
      .toContain("fold-prev-hash-required-denied");
    const z3 = clone(); z3.fold_break_blocks_required = false;
    expect(validateAckFoldClaim(z3).defects)
      .toContain("fold-break-blocks-required-denied");
    const z4 = clone(); z4.auto_fold_opened = true;
    expect(validateAckFoldClaim(z4).defects)
      .toContain("auto-fold-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckFold({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckFold({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckFold({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckFold({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});

describe("cockpit-ack-fold-core key pins", () => {
  it("key stability pins denied/opened rejected", () => {
    for (const k of ["fold_unique_required",
      "fold_range_required", "fold_no_duplicate_required",
      "fold_monotonic_required", "fold_no_gap_required",
      "fold_no_dangling_required",
      "fold_points_to_source_required", "fold_compare_only_required",
      "fold_whitespace_trimmed_required",
      "fold_no_reuse_after_revoke_required", "fold_homoglyph_folded_required", "fold_case_folded_required", "fold_not_secret_required", "fold_original_preserved_required", "fold_form_pinned_required", "fold_zero_width_stripped_required", "fold_idempotent_required"]) {
      const c = clone(); c[k] = false;
      expect(validateAckFoldClaim(c).ok).toBe(false);
    }
    for (const k of ["fold_queue_jump_opened",
      "fold_random_opened", "fold_reverse_opened",
      "auto_refold_opened", "silent_refold_opened",
      "fold_dangling_ignored_opened", "fold_value_export_opened",
      "fold_collision_ignored_opened", "fold_freeform_opened", "fold_whitespace_allowed_opened", "fold_homoglyph_allowed_opened", "fold_reuse_after_revoke_opened", "fold_value_mutated_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateAckFoldClaim(c).ok).toBe(false);
    }
    const a = clone(); a.fold_base = 0;
    expect(validateAckFoldClaim(a).defects)
      .toContain("fold-start-not-one");
    const b = clone(); b.fold_stride = 2;
    expect(validateAckFoldClaim(b).defects)
      .toContain("fold-stride-not-one");
    const d = clone(); d.fold_base = "1";
    expect(validateAckFoldClaim(d).ok).toBe(false);
    expect(ackFoldSummary(clone())).toContain("折叠须唯一");
    expect(ackFoldSummary(clone())).toContain("不许跳折叠");
    expect(ackFoldSummary(clone())).toContain("折叠不许悬空");
    expect(ackFoldSummary(clone())).toContain("折叠须指向原记录");
    expect(ackFoldSummary(clone())).toContain("形式钉死NFKC·零宽须剥离·首尾空白须修剪·同形字全角须折叠·大小写须折叠·折叠须幂等·原值须保留不改写·只供比对·不是秘密不能单独鉴权·不许空白同形字自由形式");
    expect(ackFoldSummary(clone())).toContain("撤销后不复用");
    expect(ackFoldSummary(clone())).toContain("不匹配须阻断·不许跳过核对");
  });
});
