import { describe, expect, it } from "vitest";
import {
  currentAckPrevHashClaim,
  planCockpitAckPrevHash,
  ackPrevHashEnabledPct,
  ackPrevHashLayout,
  ackPrevHashSummary,
  validateAckPrevHashClaim,
} from "../../src/lib/cockpit-ack-prev-hash-core";

const clone = () => structuredClone(currentAckPrevHashClaim()) as any;

describe("cockpit-ack-prev-hash-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckPrevHashClaim();
    expect(validateAckPrevHashClaim(c).ok).toBe(true);
    expect(ackPrevHashLayout(c)).toEqual([["overview"]]);
    expect(ackPrevHashEnabledPct(c)).toBeNull();
    expect(ackPrevHashSummary(c)).toContain("暂无前环哈希记录");
    expect(ackPrevHashSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckPrevHashClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckPrevHashClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckPrevHashClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckPrevHashClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckPrevHashClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckPrevHashClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckPrevHashClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckPrevHashClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckPrevHashClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckPrevHashClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckPrevHashClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.prev_hash_count = 1;
    c.system_prev_hash_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckPrevHashClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.prev_hash_active = true;
    expect(validateAckPrevHashClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.prev_hash_count = 9; c.system_prev_hash_count = 0;
    c.team_prev_hash_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckPrevHashClaim(c);
    expect(v.defects).toContain("prev_hash-counts-mismatch");
    expect(v.defects).toContain("prev_hash-kind-counts-mismatch");
    const m = clone(); m.retained_prev_hash_count = 1;
    expect(validateAckPrevHashClaim(m).defects)
      .toContain("verified-prev_hash-exceeds-prev_hash");
    const d = clone(); d.max_prev_hash = 0;
    expect(validateAckPrevHashClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckPrevHashClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckPrevHashClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_prev_hash_opened", "export_prev_hash_opened", "delete_prev_hash_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "prev_hash_opened", "prev_hash_reorder_opened", "prev_hash_fork_ignored_opened", "auto_prev_hash_opened", "prev_hash_missing_ignored_opened", "prev_hash_self_reference_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckPrevHashClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "prev_hash_trail_required", "prev_hash_immutable", "commander_notification_required", "commander_ack_required", "prev_hash_reference_required", "prev_hash_required", "remind_before_escalation_required", "prev_hash_append_only_required", "prev_hash_pagination_required", "prev_hash_masked_preview_only", "prev_hash_retention_guardrail_required", "prev_hash_source_retained_required", "prev_hash_hash_required", "prev_hash_count_match_required", "prev_hash_compare_required", "prev_hash_mismatch_blocks_required", "prev_hash_algorithm_pinned_required", "prev_hash_continuous_required", "prev_hash_order_required", "prev_hash_anchor_required", "prev_hash_link_required", "prev_hash_break_blocks_required", "prev_hash_genesis_zero_required", "prev_hash_recompute_required", "prev_hash_value_not_shown_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckPrevHashClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckPrevHashClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckPrevHashClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckPrevHashClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckPrevHashClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckPrevHashClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckPrevHashClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckPrevHashClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckPrevHashClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckPrevHashClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckPrevHashClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckPrevHashClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckPrevHashClaim(f).defects)
      .toContain("prev_hash-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckPrevHashClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckPrevHashClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackPrevHashLayout(c)).toEqual([]);
    expect(ackPrevHashSummary(c)).toBe("");
    const d = clone(); d.show_prev_hash = false;
    expect(ackPrevHashLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckPrevHashClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckPrevHashClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckPrevHashClaim(e).ok).toBe(false);
    expect(ackPrevHashSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackPrevHashSummary(c)).toContain("前环哈希只追加不改删");
    expect(ackPrevHashSummary(c)).toContain("前环哈希分页查看");
    expect(ackPrevHashSummary(c)).toContain("仅掩码预览");
    expect(ackPrevHashSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.prev_hash_append_only_required = false;
    expect(validateAckPrevHashClaim(f).defects)
      .toContain("prev_hash-append-only-required-denied");
    const g = clone(); g.prev_hash_pagination_required = false;
    expect(validateAckPrevHashClaim(g).defects)
      .toContain("prev_hash-pagination-required-denied");
    const h = clone(); h.prev_hash_masked_preview_only = false;
    expect(validateAckPrevHashClaim(h).defects)
      .toContain("prev_hash-masked-preview-only-denied");
    const i = clone(); i.prev_hash_retention_guardrail_required = false;
    expect(validateAckPrevHashClaim(i).defects)
      .toContain("prev_hash-retention-guardrail-required-denied");
    const j = clone(); j.edit_prev_hash_opened = true;
    expect(validateAckPrevHashClaim(j).defects)
      .toContain("edit-prev_hash-opened-claimed");
    expect(ackPrevHashSummary(c)).toContain("前环哈希源数据保留不删");
    expect(ackPrevHashSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.prev_hash_source_retained_required = false;
    expect(validateAckPrevHashClaim(k).defects)
      .toContain("prev_hash-source-retained-required-denied");
    const l = clone(); l.auto_prev_hash_delete_opened = true;
    expect(validateAckPrevHashClaim(l).defects)
      .toContain("auto-prev_hash-delete-opened-claimed");
    expect(ackPrevHashSummary(c)).toContain("前环哈希须逐文件比对哈希");
    expect(ackPrevHashSummary(c)).toContain("算法须钉死");
    expect(ackPrevHashSummary(c)).toContain("不符须阻断不放行");
    expect(ackPrevHashSummary(c)).toContain("不许跳过校验");
    expect(ackPrevHashSummary(c)).toContain("前环哈希须连续不断");
    expect(ackPrevHashSummary(c)).toContain("顺序不可乱·链首须钉锚点·每环须引用前环哈希·断链须阻断");
    expect(ackPrevHashSummary(c)).toContain("缺口不许忽略放行");
    expect(ackPrevHashSummary(c)).toContain("不许重排前环哈希");
    expect(ackPrevHashSummary(c)).toContain("分叉不许忽略放行");
    expect(ackPrevHashSummary(c)).toContain("链首须钉锚点");
    expect(ackPrevHashSummary(c)).toContain("每环须引用前环哈希");
    expect(ackPrevHashSummary(c)).toContain("断链须阻断");
    expect(ackPrevHashSummary(c)).toContain("不自动建前环哈希");
    expect(ackPrevHashSummary(c)).toContain("创世环前环哈希须为零哈希");
    expect(ackPrevHashSummary(c)).toContain("须重算比对");
    expect(ackPrevHashSummary(c)).toContain("哈希值不显");
    expect(ackPrevHashSummary(c)).toContain("缺失不许忽略放行");
    expect(ackPrevHashSummary(c)).toContain("不许自引用");
    const gz = clone(); gz.prev_hash_genesis_zero_required = false;
    expect(validateAckPrevHashClaim(gz).defects)
      .toContain("prev_hash-genesis-zero-required-denied");
    const mi = clone(); mi.prev_hash_missing_ignored_opened = true;
    expect(validateAckPrevHashClaim(mi).defects)
      .toContain("prev_hash-missing-ignored-opened-claimed");
    const sr = clone(); sr.prev_hash_self_reference_opened = true;
    expect(validateAckPrevHashClaim(sr).defects)
      .toContain("prev_hash-self-reference-opened-claimed");
    const m = clone(); m.prev_hash_hash_required = false;
    expect(validateAckPrevHashClaim(m).defects)
      .toContain("prev_hash-hash-required-denied");
    const n = clone(); n.prev_hash_count_match_required = false;
    expect(validateAckPrevHashClaim(n).defects)
      .toContain("prev_hash-count-match-required-denied");
    const o = clone(); o.prev_hash_mismatch_ignored_opened = true;
    expect(validateAckPrevHashClaim(o).defects)
      .toContain("prev_hash-mismatch-ignored-opened-claimed");
    const q = clone(); q.prev_hash_compare_required = false;
    expect(validateAckPrevHashClaim(q).defects)
      .toContain("prev_hash-compare-required-denied");
    const r2 = clone(); r2.prev_hash_mismatch_blocks_required = false;
    expect(validateAckPrevHashClaim(r2).defects)
      .toContain("prev_hash-mismatch-blocks-required-denied");
    const s2 = clone(); s2.prev_hash_algorithm_pinned_required = false;
    expect(validateAckPrevHashClaim(s2).defects)
      .toContain("prev_hash-algorithm-pinned-required-denied");
    const t = clone(); t.prev_hash_skip_opened = true;
    expect(validateAckPrevHashClaim(t).defects)
      .toContain("prev_hash-skip-opened-claimed");
    const u = clone(); u.prev_hash_continuous_required = false;
    expect(validateAckPrevHashClaim(u).defects)
      .toContain("prev_hash-continuous-required-denied");
    const v = clone(); v.prev_hash_order_required = false;
    expect(validateAckPrevHashClaim(v).defects)
      .toContain("prev_hash-order-required-denied");
    const w = clone(); w.prev_hash_gap_ignored_opened = true;
    expect(validateAckPrevHashClaim(w).defects)
      .toContain("prev_hash-gap-ignored-opened-claimed");
    const x = clone(); x.prev_hash_reorder_opened = true;
    expect(validateAckPrevHashClaim(x).defects)
      .toContain("prev_hash-reorder-opened-claimed");
    const y = clone(); y.prev_hash_fork_ignored_opened = true;
    expect(validateAckPrevHashClaim(y).defects)
      .toContain("prev_hash-fork-ignored-opened-claimed");
    const z1 = clone(); z1.prev_hash_anchor_required = false;
    expect(validateAckPrevHashClaim(z1).defects)
      .toContain("prev_hash-anchor-required-denied");
    const z2 = clone(); z2.prev_hash_link_required = false;
    expect(validateAckPrevHashClaim(z2).defects)
      .toContain("prev-hash-link-required-denied");
    const z3 = clone(); z3.prev_hash_break_blocks_required = false;
    expect(validateAckPrevHashClaim(z3).defects)
      .toContain("prev_hash-break-blocks-required-denied");
    const z4 = clone(); z4.auto_prev_hash_opened = true;
    expect(validateAckPrevHashClaim(z4).defects)
      .toContain("auto-prev_hash-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckPrevHash({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckPrevHash({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckPrevHash({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckPrevHash({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
