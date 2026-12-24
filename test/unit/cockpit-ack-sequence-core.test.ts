import { describe, expect, it } from "vitest";
import {
  currentAckSequenceClaim,
  planCockpitAckSequence,
  ackSequenceEnabledPct,
  ackSequenceLayout,
  ackSequenceSummary,
  validateAckSequenceClaim,
} from "../../src/lib/cockpit-ack-sequence-core";

const clone = () => structuredClone(currentAckSequenceClaim()) as any;

describe("cockpit-ack-sequence-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckSequenceClaim();
    expect(validateAckSequenceClaim(c).ok).toBe(true);
    expect(ackSequenceLayout(c)).toEqual([["overview"]]);
    expect(ackSequenceEnabledPct(c)).toBeNull();
    expect(ackSequenceSummary(c)).toContain("暂无序号记录");
    expect(ackSequenceSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckSequenceClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckSequenceClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckSequenceClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckSequenceClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckSequenceClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckSequenceClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckSequenceClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckSequenceClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckSequenceClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckSequenceClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckSequenceClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.sequence_count = 1;
    c.system_sequence_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckSequenceClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.sequence_active = true;
    expect(validateAckSequenceClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.sequence_count = 9; c.system_sequence_count = 0;
    c.team_sequence_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckSequenceClaim(c);
    expect(v.defects).toContain("sequence-counts-mismatch");
    expect(v.defects).toContain("sequence-kind-counts-mismatch");
    const m = clone(); m.retained_sequence_count = 1;
    expect(validateAckSequenceClaim(m).defects)
      .toContain("verified-sequence-exceeds-sequence");
    const d = clone(); d.max_sequence = 0;
    expect(validateAckSequenceClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckSequenceClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckSequenceClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_sequence_opened", "export_sequence_opened", "delete_sequence_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "sequence_opened", "sequence_reorder_opened", "sequence_fork_ignored_opened", "auto_sequence_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckSequenceClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "sequence_trail_required", "sequence_immutable", "commander_notification_required", "commander_ack_required", "sequence_reference_required", "sequence_required", "remind_before_escalation_required", "sequence_append_only_required", "sequence_pagination_required", "sequence_masked_preview_only", "sequence_retention_guardrail_required", "sequence_source_retained_required", "sequence_hash_required", "sequence_count_match_required", "sequence_compare_required", "sequence_mismatch_blocks_required", "sequence_algorithm_pinned_required", "sequence_continuous_required", "sequence_order_required", "sequence_anchor_required", "sequence_prev_hash_required", "sequence_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckSequenceClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckSequenceClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckSequenceClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckSequenceClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckSequenceClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckSequenceClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckSequenceClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckSequenceClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckSequenceClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckSequenceClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckSequenceClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckSequenceClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckSequenceClaim(f).defects)
      .toContain("sequence-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckSequenceClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckSequenceClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackSequenceLayout(c)).toEqual([]);
    expect(ackSequenceSummary(c)).toBe("");
    const d = clone(); d.show_sequence = false;
    expect(ackSequenceLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckSequenceClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckSequenceClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckSequenceClaim(e).ok).toBe(false);
    expect(ackSequenceSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackSequenceSummary(c)).toContain("序号只追加不改删");
    expect(ackSequenceSummary(c)).toContain("序号分页查看");
    expect(ackSequenceSummary(c)).toContain("仅掩码预览");
    expect(ackSequenceSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.sequence_append_only_required = false;
    expect(validateAckSequenceClaim(f).defects)
      .toContain("sequence-append-only-required-denied");
    const g = clone(); g.sequence_pagination_required = false;
    expect(validateAckSequenceClaim(g).defects)
      .toContain("sequence-pagination-required-denied");
    const h = clone(); h.sequence_masked_preview_only = false;
    expect(validateAckSequenceClaim(h).defects)
      .toContain("sequence-masked-preview-only-denied");
    const i = clone(); i.sequence_retention_guardrail_required = false;
    expect(validateAckSequenceClaim(i).defects)
      .toContain("sequence-retention-guardrail-required-denied");
    const j = clone(); j.edit_sequence_opened = true;
    expect(validateAckSequenceClaim(j).defects)
      .toContain("edit-sequence-opened-claimed");
    expect(ackSequenceSummary(c)).toContain("序号源数据保留不删");
    expect(ackSequenceSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.sequence_source_retained_required = false;
    expect(validateAckSequenceClaim(k).defects)
      .toContain("sequence-source-retained-required-denied");
    const l = clone(); l.auto_sequence_delete_opened = true;
    expect(validateAckSequenceClaim(l).defects)
      .toContain("auto-sequence-delete-opened-claimed");
    expect(ackSequenceSummary(c)).toContain("序号须逐文件比对哈希");
    expect(ackSequenceSummary(c)).toContain("算法须钉死");
    expect(ackSequenceSummary(c)).toContain("不符须阻断不放行");
    expect(ackSequenceSummary(c)).toContain("不许跳过校验");
    expect(ackSequenceSummary(c)).toContain("序号须连续不断");
    expect(ackSequenceSummary(c)).toContain("顺序不可乱·首号须钉锚点·每号须引用前号哈希·断号须阻断");
    expect(ackSequenceSummary(c)).toContain("缺口不许忽略放行");
    expect(ackSequenceSummary(c)).toContain("不许重排序号");
    expect(ackSequenceSummary(c)).toContain("重号不许忽略放行");
    expect(ackSequenceSummary(c)).toContain("首号须钉锚点");
    expect(ackSequenceSummary(c)).toContain("每号须引用前号哈希");
    expect(ackSequenceSummary(c)).toContain("断号须阻断");
    expect(ackSequenceSummary(c)).toContain("不自动编号");
    const m = clone(); m.sequence_hash_required = false;
    expect(validateAckSequenceClaim(m).defects)
      .toContain("sequence-hash-required-denied");
    const n = clone(); n.sequence_count_match_required = false;
    expect(validateAckSequenceClaim(n).defects)
      .toContain("sequence-count-match-required-denied");
    const o = clone(); o.sequence_mismatch_ignored_opened = true;
    expect(validateAckSequenceClaim(o).defects)
      .toContain("sequence-mismatch-ignored-opened-claimed");
    const q = clone(); q.sequence_compare_required = false;
    expect(validateAckSequenceClaim(q).defects)
      .toContain("sequence-compare-required-denied");
    const r2 = clone(); r2.sequence_mismatch_blocks_required = false;
    expect(validateAckSequenceClaim(r2).defects)
      .toContain("sequence-mismatch-blocks-required-denied");
    const s2 = clone(); s2.sequence_algorithm_pinned_required = false;
    expect(validateAckSequenceClaim(s2).defects)
      .toContain("sequence-algorithm-pinned-required-denied");
    const t = clone(); t.sequence_skip_opened = true;
    expect(validateAckSequenceClaim(t).defects)
      .toContain("sequence-skip-opened-claimed");
    const u = clone(); u.sequence_continuous_required = false;
    expect(validateAckSequenceClaim(u).defects)
      .toContain("sequence-continuous-required-denied");
    const v = clone(); v.sequence_order_required = false;
    expect(validateAckSequenceClaim(v).defects)
      .toContain("sequence-order-required-denied");
    const w = clone(); w.sequence_gap_ignored_opened = true;
    expect(validateAckSequenceClaim(w).defects)
      .toContain("sequence-gap-ignored-opened-claimed");
    const x = clone(); x.sequence_reorder_opened = true;
    expect(validateAckSequenceClaim(x).defects)
      .toContain("sequence-reorder-opened-claimed");
    const y = clone(); y.sequence_fork_ignored_opened = true;
    expect(validateAckSequenceClaim(y).defects)
      .toContain("sequence-fork-ignored-opened-claimed");
    const z1 = clone(); z1.sequence_anchor_required = false;
    expect(validateAckSequenceClaim(z1).defects)
      .toContain("sequence-anchor-required-denied");
    const z2 = clone(); z2.sequence_prev_hash_required = false;
    expect(validateAckSequenceClaim(z2).defects)
      .toContain("sequence-prev-hash-required-denied");
    const z3 = clone(); z3.sequence_break_blocks_required = false;
    expect(validateAckSequenceClaim(z3).defects)
      .toContain("sequence-break-blocks-required-denied");
    const z4 = clone(); z4.auto_sequence_opened = true;
    expect(validateAckSequenceClaim(z4).defects)
      .toContain("auto-sequence-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckSequence({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckSequence({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckSequence({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckSequence({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});

describe("cockpit-ack-sequence-core sequence pins", () => {
  it("sequence numbering pins denied/opened rejected", () => {
    for (const k of ["sequence_start_at_one_required",
      "sequence_contiguous_required", "sequence_unique_required",
      "sequence_monotonic_required", "sequence_no_reuse_required"]) {
      const c = clone(); c[k] = false;
      expect(validateAckSequenceClaim(c).ok).toBe(false);
    }
    for (const k of ["sequence_gap_allowed_opened",
      "sequence_duplicate_allowed_opened", "sequence_reuse_opened",
      "auto_renumber_opened", "silent_renumber_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateAckSequenceClaim(c).ok).toBe(false);
    }
    const a = clone(); a.sequence_start = 0;
    expect(validateAckSequenceClaim(a).defects)
      .toContain("sequence-start-not-one");
    const b = clone(); b.sequence_step = 2;
    expect(validateAckSequenceClaim(b).defects)
      .toContain("sequence-step-not-one");
    const d = clone(); d.sequence_start = "1";
    expect(validateAckSequenceClaim(d).ok).toBe(false);
    expect(ackSequenceSummary(clone())).toContain("序号须从1起连续不断号");
    expect(ackSequenceSummary(clone())).toContain("撤销后不复用");
  });
});
