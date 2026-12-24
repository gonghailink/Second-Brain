import { describe, expect, it } from "vitest";
import {
  currentAckIndexClaim,
  planCockpitAckIndex,
  ackIndexEnabledPct,
  ackIndexLayout,
  ackIndexSummary,
  validateAckIndexClaim,
} from "../../src/lib/cockpit-ack-index-core";

const clone = () => structuredClone(currentAckIndexClaim()) as any;

describe("cockpit-ack-index-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckIndexClaim();
    expect(validateAckIndexClaim(c).ok).toBe(true);
    expect(ackIndexLayout(c)).toEqual([["overview"]]);
    expect(ackIndexEnabledPct(c)).toBeNull();
    expect(ackIndexSummary(c)).toContain("暂无索引记录");
    expect(ackIndexSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckIndexClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckIndexClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckIndexClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckIndexClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckIndexClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckIndexClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckIndexClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckIndexClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckIndexClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckIndexClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckIndexClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.index_count = 1;
    c.system_index_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckIndexClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.index_active = true;
    expect(validateAckIndexClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.index_count = 9; c.system_index_count = 0;
    c.team_index_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckIndexClaim(c);
    expect(v.defects).toContain("index-counts-mismatch");
    expect(v.defects).toContain("index-kind-counts-mismatch");
    const m = clone(); m.retained_index_count = 1;
    expect(validateAckIndexClaim(m).defects)
      .toContain("verified-index-exceeds-index");
    const d = clone(); d.max_index = 0;
    expect(validateAckIndexClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckIndexClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckIndexClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_index_opened", "export_index_opened", "delete_index_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "index_opened", "index_reindex_opened", "index_fork_ignored_opened", "auto_index_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckIndexClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "index_trail_required", "index_immutable", "commander_notification_required", "commander_ack_required", "index_reference_required", "index_required", "remind_before_escalation_required", "index_append_only_required", "index_pagination_required", "index_masked_preview_only", "index_retention_guardrail_required", "index_source_retained_required", "index_hash_required", "index_count_match_required", "index_compare_required", "index_mismatch_blocks_required", "index_algorithm_pinned_required", "index_continuous_required", "index_order_required", "index_anchor_required", "index_prev_hash_required", "index_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckIndexClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckIndexClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckIndexClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckIndexClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckIndexClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckIndexClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckIndexClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckIndexClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckIndexClaim(entry).ok).toBe(false);
  });

  it("section index/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckIndexClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckIndexClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckIndexClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckIndexClaim(f).defects)
      .toContain("index-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckIndexClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckIndexClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackIndexLayout(c)).toEqual([]);
    expect(ackIndexSummary(c)).toBe("");
    const d = clone(); d.show_index = false;
    expect(ackIndexLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckIndexClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckIndexClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckIndexClaim(e).ok).toBe(false);
    expect(ackIndexSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackIndexSummary(c)).toContain("索引只追加不改删");
    expect(ackIndexSummary(c)).toContain("索引分页查看");
    expect(ackIndexSummary(c)).toContain("仅掩码预览");
    expect(ackIndexSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.index_append_only_required = false;
    expect(validateAckIndexClaim(f).defects)
      .toContain("index-append-only-required-denied");
    const g = clone(); g.index_pagination_required = false;
    expect(validateAckIndexClaim(g).defects)
      .toContain("index-pagination-required-denied");
    const h = clone(); h.index_masked_preview_only = false;
    expect(validateAckIndexClaim(h).defects)
      .toContain("index-masked-preview-only-denied");
    const i = clone(); i.index_retention_guardrail_required = false;
    expect(validateAckIndexClaim(i).defects)
      .toContain("index-retention-guardrail-required-denied");
    const j = clone(); j.edit_index_opened = true;
    expect(validateAckIndexClaim(j).defects)
      .toContain("edit-index-opened-claimed");
    expect(ackIndexSummary(c)).toContain("索引源数据保留不删");
    expect(ackIndexSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.index_source_retained_required = false;
    expect(validateAckIndexClaim(k).defects)
      .toContain("index-source-retained-required-denied");
    const l = clone(); l.auto_index_delete_opened = true;
    expect(validateAckIndexClaim(l).defects)
      .toContain("auto-index-delete-opened-claimed");
    expect(ackIndexSummary(c)).toContain("索引须逐文件比对哈希");
    expect(ackIndexSummary(c)).toContain("算法须钉死");
    expect(ackIndexSummary(c)).toContain("不符须阻断不放行");
    expect(ackIndexSummary(c)).toContain("不许跳过校验");
    expect(ackIndexSummary(c)).toContain("索引须连续不断");
    expect(ackIndexSummary(c)).toContain("顺序不可乱·首项须钉锚点·每项须引用前项哈希·断索引须阻断");
    expect(ackIndexSummary(c)).toContain("缺口不许忽略放行");
    expect(ackIndexSummary(c)).toContain("不许改索引");
    expect(ackIndexSummary(c)).toContain("错索引不许忽略放行");
    expect(ackIndexSummary(c)).toContain("首项须钉锚点");
    expect(ackIndexSummary(c)).toContain("每项须引用前项哈希");
    expect(ackIndexSummary(c)).toContain("断索引须阻断");
    expect(ackIndexSummary(c)).toContain("不自动改索引");
    const m = clone(); m.index_hash_required = false;
    expect(validateAckIndexClaim(m).defects)
      .toContain("index-hash-required-denied");
    const n = clone(); n.index_count_match_required = false;
    expect(validateAckIndexClaim(n).defects)
      .toContain("index-count-match-required-denied");
    const o = clone(); o.index_mismatch_ignored_opened = true;
    expect(validateAckIndexClaim(o).defects)
      .toContain("index-mismatch-ignored-opened-claimed");
    const q = clone(); q.index_compare_required = false;
    expect(validateAckIndexClaim(q).defects)
      .toContain("index-compare-required-denied");
    const r2 = clone(); r2.index_mismatch_blocks_required = false;
    expect(validateAckIndexClaim(r2).defects)
      .toContain("index-mismatch-blocks-required-denied");
    const s2 = clone(); s2.index_algorithm_pinned_required = false;
    expect(validateAckIndexClaim(s2).defects)
      .toContain("index-algorithm-pinned-required-denied");
    const t = clone(); t.index_skip_opened = true;
    expect(validateAckIndexClaim(t).defects)
      .toContain("index-skip-opened-claimed");
    const u = clone(); u.index_continuous_required = false;
    expect(validateAckIndexClaim(u).defects)
      .toContain("index-continuous-required-denied");
    const v = clone(); v.index_order_required = false;
    expect(validateAckIndexClaim(v).defects)
      .toContain("index-order-required-denied");
    const w = clone(); w.index_gap_ignored_opened = true;
    expect(validateAckIndexClaim(w).defects)
      .toContain("index-gap-ignored-opened-claimed");
    const x = clone(); x.index_reindex_opened = true;
    expect(validateAckIndexClaim(x).defects)
      .toContain("index-reindex-opened-claimed");
    const y = clone(); y.index_fork_ignored_opened = true;
    expect(validateAckIndexClaim(y).defects)
      .toContain("index-fork-ignored-opened-claimed");
    const z1 = clone(); z1.index_anchor_required = false;
    expect(validateAckIndexClaim(z1).defects)
      .toContain("index-anchor-required-denied");
    const z2 = clone(); z2.index_prev_hash_required = false;
    expect(validateAckIndexClaim(z2).defects)
      .toContain("index-prev-hash-required-denied");
    const z3 = clone(); z3.index_break_blocks_required = false;
    expect(validateAckIndexClaim(z3).defects)
      .toContain("index-break-blocks-required-denied");
    const z4 = clone(); z4.auto_index_opened = true;
    expect(validateAckIndexClaim(z4).defects)
      .toContain("auto-index-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckIndex({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckIndex({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckIndex({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckIndex({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});

describe("cockpit-ack-index-core index pins", () => {
  it("index stability pins denied/opened rejected", () => {
    for (const k of ["index_unique_required",
      "index_range_required", "index_no_duplicate_required",
      "index_monotonic_required", "index_no_gap_required",
      "index_no_dangling_required",
      "index_points_to_source_required"]) {
      const c = clone(); c[k] = false;
      expect(validateAckIndexClaim(c).ok).toBe(false);
    }
    for (const k of ["index_queue_jump_opened",
      "index_random_opened", "index_reverse_opened",
      "auto_reindex_opened", "silent_reindex_opened",
      "index_dangling_ignored_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateAckIndexClaim(c).ok).toBe(false);
    }
    const a = clone(); a.index_base = 0;
    expect(validateAckIndexClaim(a).defects)
      .toContain("index-start-not-one");
    const b = clone(); b.index_stride = 2;
    expect(validateAckIndexClaim(b).defects)
      .toContain("index-stride-not-one");
    const d = clone(); d.index_base = "1";
    expect(validateAckIndexClaim(d).ok).toBe(false);
    expect(ackIndexSummary(clone())).toContain("索引须唯一");
    expect(ackIndexSummary(clone())).toContain("不许跳索引");
    expect(ackIndexSummary(clone())).toContain("索引不许悬空");
    expect(ackIndexSummary(clone())).toContain("索引须指向原记录");
  });
});
