import { describe, expect, it } from "vitest";
import {
  currentAckCanonicalClaim,
  planCockpitAckCanonical,
  ackCanonicalEnabledPct,
  ackCanonicalLayout,
  ackCanonicalSummary,
  validateAckCanonicalClaim,
} from "../../src/lib/cockpit-ack-canonical-core";

const clone = () => structuredClone(currentAckCanonicalClaim()) as any;

describe("cockpit-ack-canonical-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckCanonicalClaim();
    expect(validateAckCanonicalClaim(c).ok).toBe(true);
    expect(ackCanonicalLayout(c)).toEqual([["overview"]]);
    expect(ackCanonicalEnabledPct(c)).toBeNull();
    expect(ackCanonicalSummary(c)).toContain("暂无规范形式记录");
    expect(ackCanonicalSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckCanonicalClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckCanonicalClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckCanonicalClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckCanonicalClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckCanonicalClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckCanonicalClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckCanonicalClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckCanonicalClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckCanonicalClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckCanonicalClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckCanonicalClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.canonical_count = 1;
    c.system_canonical_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckCanonicalClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.canonical_active = true;
    expect(validateAckCanonicalClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.canonical_count = 9; c.system_canonical_count = 0;
    c.team_canonical_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckCanonicalClaim(c);
    expect(v.defects).toContain("canonical-counts-mismatch");
    expect(v.defects).toContain("canonical-kind-counts-mismatch");
    const m = clone(); m.retained_canonical_count = 1;
    expect(validateAckCanonicalClaim(m).defects)
      .toContain("verified-canonical-exceeds-key");
    const d = clone(); d.max_canonical = 0;
    expect(validateAckCanonicalClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckCanonicalClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckCanonicalClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_canonical_opened", "export_canonical_opened", "delete_canonical_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "canonical_opened", "canonical_recanonical_opened", "canonical_fork_ignored_opened", "auto_canonical_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckCanonicalClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "canonical_trail_required", "canonical_immutable", "commander_notification_required", "commander_ack_required", "canonical_reference_required", "canonical_required", "remind_before_escalation_required", "canonical_append_only_required", "canonical_pagination_required", "canonical_masked_preview_only", "canonical_retention_guardrail_required", "canonical_source_retained_required", "canonical_check_required", "canonical_count_match_required", "canonical_compare_required", "canonical_mismatch_blocks_required", "canonical_normalization_pinned_required", "canonical_single_form_required", "canonical_idempotent_required", "canonical_continuous_required", "canonical_order_required", "canonical_anchor_required", "canonical_prev_hash_required", "canonical_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckCanonicalClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckCanonicalClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckCanonicalClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_canonical = 1;
    expect(validateAckCanonicalClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckCanonicalClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckCanonicalClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckCanonicalClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckCanonicalClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckCanonicalClaim(entry).ok).toBe(false);
  });

  it("section canonical/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckCanonicalClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckCanonicalClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckCanonicalClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckCanonicalClaim(f).defects)
      .toContain("canonical-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckCanonicalClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckCanonicalClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackCanonicalLayout(c)).toEqual([]);
    expect(ackCanonicalSummary(c)).toBe("");
    const d = clone(); d.show_canonical = false;
    expect(ackCanonicalLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckCanonicalClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckCanonicalClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckCanonicalClaim(e).ok).toBe(false);
    expect(ackCanonicalSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackCanonicalSummary(c)).toContain("规范形式只追加不改删");
    expect(ackCanonicalSummary(c)).toContain("规范形式分页查看");
    expect(ackCanonicalSummary(c)).toContain("仅掩码预览");
    expect(ackCanonicalSummary(c)).toContain("保留护栏防误删对账证据");
    expect(ackCanonicalSummary(c)).toContain("规范化规则须钉死");
    expect(ackCanonicalSummary(c)).toContain("唯一规范形式");
    expect(ackCanonicalSummary(c)).toContain("规范化须幂等");
    expect(ackCanonicalSummary(c)).toContain("比较只认规范形式");
    expect(ackCanonicalSummary(c)).toContain("非规范形式须拒");
    expect(ackCanonicalSummary(c)).toContain("大小写分隔符字段顺序须钉死");
    expect(ackCanonicalSummary(c)).toContain("不许宽松比较");
    expect(ackCanonicalSummary(c)).toContain("不许替代形式");
    expect(ackCanonicalSummary(c)).toContain("原值须保留不改写");
    expect(ackCanonicalSummary(c)).toContain("规范形式不是秘密不能单独鉴权");
        const f = clone(); f.canonical_append_only_required = false;
    expect(validateAckCanonicalClaim(f).defects)
      .toContain("canonical-append-only-required-denied");
    const g = clone(); g.canonical_pagination_required = false;
    expect(validateAckCanonicalClaim(g).defects)
      .toContain("canonical-pagination-required-denied");
    const h = clone(); h.canonical_masked_preview_only = false;
    expect(validateAckCanonicalClaim(h).defects)
      .toContain("canonical-masked-preview-only-denied");
    const i = clone(); i.canonical_retention_guardrail_required = false;
    expect(validateAckCanonicalClaim(i).defects)
      .toContain("canonical-retention-guardrail-required-denied");
    const j = clone(); j.edit_canonical_opened = true;
    expect(validateAckCanonicalClaim(j).defects)
      .toContain("edit-canonical-opened-claimed");
    expect(ackCanonicalSummary(c)).toContain("规范形式源数据保留不删");
    expect(ackCanonicalSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.canonical_source_retained_required = false;
    expect(validateAckCanonicalClaim(k).defects)
      .toContain("canonical-source-retained-required-denied");
    const l = clone(); l.auto_canonical_delete_opened = true;
    expect(validateAckCanonicalClaim(l).defects)
      .toContain("auto-canonical-delete-opened-claimed");
    expect(ackCanonicalSummary(c)).toContain("规范形式须逐文件比对规范形式");
    expect(ackCanonicalSummary(c)).toContain("算法须钉死");
    expect(ackCanonicalSummary(c)).toContain("不符须阻断不放行");
    expect(ackCanonicalSummary(c)).toContain("不许跳过校验");
    expect(ackCanonicalSummary(c)).toContain("规范形式须连续不断");
    expect(ackCanonicalSummary(c)).toContain("顺序不可乱·首项须钉锚点·每项须引用前项规范形式·断规范形式须阻断");
    expect(ackCanonicalSummary(c)).toContain("缺口不许忽略放行");
    expect(ackCanonicalSummary(c)).toContain("不许改规范形式");
    expect(ackCanonicalSummary(c)).toContain("错规范形式不许忽略放行");
    expect(ackCanonicalSummary(c)).toContain("首项须钉锚点");
    expect(ackCanonicalSummary(c)).toContain("每项须引用前项规范形式");
    expect(ackCanonicalSummary(c)).toContain("断规范形式须阻断");
    expect(ackCanonicalSummary(c)).toContain("不自动改规范形式");
    const m = clone(); m.canonical_check_required = false;
    expect(validateAckCanonicalClaim(m).defects)
      .toContain("canonical-check-required-denied");
    const n = clone(); n.canonical_count_match_required = false;
    expect(validateAckCanonicalClaim(n).defects)
      .toContain("canonical-count-match-required-denied");
    const o = clone(); o.canonical_mismatch_ignored_opened = true;
    expect(validateAckCanonicalClaim(o).defects)
      .toContain("canonical-mismatch-ignored-opened-claimed");
    const q = clone(); q.canonical_compare_required = false;
    expect(validateAckCanonicalClaim(q).defects)
      .toContain("canonical-compare-required-denied");
    const r2 = clone(); r2.canonical_mismatch_blocks_required = false;
    expect(validateAckCanonicalClaim(r2).defects)
      .toContain("canonical-mismatch-blocks-required-denied");
    const s2 = clone(); s2.canonical_normalization_pinned_required = false;
    expect(validateAckCanonicalClaim(s2).defects)
      .toContain("canonical-normalization-pinned-required-denied");
    const s3 = clone(); s3.canonical_single_form_required = false;
    expect(validateAckCanonicalClaim(s3).defects)
      .toContain("canonical-single-form-required-denied");
    const s4 = clone(); s4.canonical_idempotent_required = false;
    expect(validateAckCanonicalClaim(s4).defects)
      .toContain("canonical-idempotent-required-denied");
    const s5 = clone(); s5.canonical_noncanonical_allowed_opened = true;
    expect(validateAckCanonicalClaim(s5).defects)
      .toContain("canonical-noncanonical-allowed-opened-claimed");
    const t = clone(); t.canonical_skip_opened = true;
    expect(validateAckCanonicalClaim(t).defects)
      .toContain("canonical-skip-opened-claimed");
    const u = clone(); u.canonical_continuous_required = false;
    expect(validateAckCanonicalClaim(u).defects)
      .toContain("canonical-continuous-required-denied");
    const v = clone(); v.canonical_order_required = false;
    expect(validateAckCanonicalClaim(v).defects)
      .toContain("canonical-order-required-denied");
    const w = clone(); w.canonical_gap_ignored_opened = true;
    expect(validateAckCanonicalClaim(w).defects)
      .toContain("canonical-gap-ignored-opened-claimed");
    const x = clone(); x.canonical_recanonical_opened = true;
    expect(validateAckCanonicalClaim(x).defects)
      .toContain("canonical-recanonical-opened-claimed");
    const y = clone(); y.canonical_fork_ignored_opened = true;
    expect(validateAckCanonicalClaim(y).defects)
      .toContain("canonical-fork-ignored-opened-claimed");
    const z1 = clone(); z1.canonical_anchor_required = false;
    expect(validateAckCanonicalClaim(z1).defects)
      .toContain("canonical-anchor-required-denied");
    const z2 = clone(); z2.canonical_prev_hash_required = false;
    expect(validateAckCanonicalClaim(z2).defects)
      .toContain("canonical-prev-hash-required-denied");
    const z3 = clone(); z3.canonical_break_blocks_required = false;
    expect(validateAckCanonicalClaim(z3).defects)
      .toContain("canonical-break-blocks-required-denied");
    const z4 = clone(); z4.auto_canonical_opened = true;
    expect(validateAckCanonicalClaim(z4).defects)
      .toContain("auto-canonical-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckCanonical({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckCanonical({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckCanonical({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckCanonical({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});

describe("cockpit-ack-canonical-core key pins", () => {
  it("key stability pins denied/opened rejected", () => {
    for (const k of ["canonical_unique_required",
      "canonical_range_required", "canonical_no_duplicate_required",
      "canonical_monotonic_required", "canonical_no_gap_required",
      "canonical_no_dangling_required",
      "canonical_points_to_source_required", "canonical_comparison_required",
      "canonical_noncanonical_rejected_required",
      "canonical_no_reuse_after_revoke_required", "canonical_case_separator_order_pinned_required", "canonical_not_secret_required", "canonical_original_preserved_required", "canonical_normalization_pinned_required", "canonical_single_form_required", "canonical_idempotent_required"]) {
      const c = clone(); c[k] = false;
      expect(validateAckCanonicalClaim(c).ok).toBe(false);
    }
    for (const k of ["canonical_queue_jump_opened",
      "canonical_random_opened", "canonical_reverse_opened",
      "auto_recanonical_opened", "silent_recanonical_opened",
      "canonical_dangling_ignored_opened", "canonical_value_export_opened",
      "canonical_loose_compare_opened", "canonical_noncanonical_allowed_opened", "canonical_reuse_after_revoke_opened", "canonical_value_mutated_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateAckCanonicalClaim(c).ok).toBe(false);
    }
    const a = clone(); a.canonical_base = 0;
    expect(validateAckCanonicalClaim(a).defects)
      .toContain("canonical-start-not-one");
    const b = clone(); b.canonical_stride = 2;
    expect(validateAckCanonicalClaim(b).defects)
      .toContain("canonical-stride-not-one");
    const d = clone(); d.canonical_base = "1";
    expect(validateAckCanonicalClaim(d).ok).toBe(false);
    expect(ackCanonicalSummary(clone())).toContain("规范形式须唯一");
    expect(ackCanonicalSummary(clone())).toContain("不许跳规范形式");
    expect(ackCanonicalSummary(clone())).toContain("规范形式不许悬空");
    expect(ackCanonicalSummary(clone())).toContain("规范形式须指向原记录");
    expect(ackCanonicalSummary(clone())).toContain("规范化规则须钉死·唯一规范形式·规范化须幂等·比较只认规范形式·非规范形式须拒·大小写分隔符字段顺序须钉死·不许宽松比较·不许替代形式·原值须保留不改写·规范形式不是秘密不能单独鉴权");
    expect(ackCanonicalSummary(clone())).toContain("撤销后不复用");
    expect(ackCanonicalSummary(clone())).toContain("不匹配须阻断·不许跳过核对");
  });
});
