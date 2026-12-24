import { describe, expect, it } from "vitest";
import {
  currentAckOrderClaim,
  planCockpitAckOrder,
  ackOrderEnabledPct,
  ackOrderLayout,
  ackOrderSummary,
  validateAckOrderClaim,
} from "../../src/lib/cockpit-ack-order-core";

const clone = () => structuredClone(currentAckOrderClaim()) as any;

describe("cockpit-ack-order-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckOrderClaim();
    expect(validateAckOrderClaim(c).ok).toBe(true);
    expect(ackOrderLayout(c)).toEqual([["overview"]]);
    expect(ackOrderEnabledPct(c)).toBeNull();
    expect(ackOrderSummary(c)).toContain("暂无排序记录");
    expect(ackOrderSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckOrderClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckOrderClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckOrderClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckOrderClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckOrderClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckOrderClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckOrderClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckOrderClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckOrderClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckOrderClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckOrderClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.order_count = 1;
    c.system_order_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckOrderClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.order_active = true;
    expect(validateAckOrderClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.order_count = 9; c.system_order_count = 0;
    c.team_order_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckOrderClaim(c);
    expect(v.defects).toContain("order-counts-mismatch");
    expect(v.defects).toContain("order-kind-counts-mismatch");
    const m = clone(); m.retained_order_count = 1;
    expect(validateAckOrderClaim(m).defects)
      .toContain("verified-order-exceeds-order");
    const d = clone(); d.max_order = 0;
    expect(validateAckOrderClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckOrderClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckOrderClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_order_opened", "export_order_opened", "delete_order_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "order_opened", "order_reorder_opened", "order_fork_ignored_opened", "auto_order_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckOrderClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "order_trail_required", "order_immutable", "commander_notification_required", "commander_ack_required", "order_reference_required", "order_required", "remind_before_escalation_required", "order_append_only_required", "order_pagination_required", "order_masked_preview_only", "order_retention_guardrail_required", "order_source_retained_required", "order_hash_required", "order_count_match_required", "order_compare_required", "order_mismatch_blocks_required", "order_algorithm_pinned_required", "order_continuous_required", "order_order_required", "order_anchor_required", "order_prev_hash_required", "order_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckOrderClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckOrderClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckOrderClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckOrderClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckOrderClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckOrderClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckOrderClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckOrderClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckOrderClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckOrderClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckOrderClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckOrderClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckOrderClaim(f).defects)
      .toContain("order-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckOrderClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckOrderClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackOrderLayout(c)).toEqual([]);
    expect(ackOrderSummary(c)).toBe("");
    const d = clone(); d.show_order = false;
    expect(ackOrderLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckOrderClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckOrderClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckOrderClaim(e).ok).toBe(false);
    expect(ackOrderSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackOrderSummary(c)).toContain("排序只追加不改删");
    expect(ackOrderSummary(c)).toContain("排序分页查看");
    expect(ackOrderSummary(c)).toContain("仅掩码预览");
    expect(ackOrderSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.order_append_only_required = false;
    expect(validateAckOrderClaim(f).defects)
      .toContain("order-append-only-required-denied");
    const g = clone(); g.order_pagination_required = false;
    expect(validateAckOrderClaim(g).defects)
      .toContain("order-pagination-required-denied");
    const h = clone(); h.order_masked_preview_only = false;
    expect(validateAckOrderClaim(h).defects)
      .toContain("order-masked-preview-only-denied");
    const i = clone(); i.order_retention_guardrail_required = false;
    expect(validateAckOrderClaim(i).defects)
      .toContain("order-retention-guardrail-required-denied");
    const j = clone(); j.edit_order_opened = true;
    expect(validateAckOrderClaim(j).defects)
      .toContain("edit-order-opened-claimed");
    expect(ackOrderSummary(c)).toContain("排序源数据保留不删");
    expect(ackOrderSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.order_source_retained_required = false;
    expect(validateAckOrderClaim(k).defects)
      .toContain("order-source-retained-required-denied");
    const l = clone(); l.auto_order_delete_opened = true;
    expect(validateAckOrderClaim(l).defects)
      .toContain("auto-order-delete-opened-claimed");
    expect(ackOrderSummary(c)).toContain("排序须逐文件比对哈希");
    expect(ackOrderSummary(c)).toContain("算法须钉死");
    expect(ackOrderSummary(c)).toContain("不符须阻断不放行");
    expect(ackOrderSummary(c)).toContain("不许跳过校验");
    expect(ackOrderSummary(c)).toContain("排序须连续不断");
    expect(ackOrderSummary(c)).toContain("顺序不可乱·首项须钉锚点·每项须引用前项哈希·断序须阻断");
    expect(ackOrderSummary(c)).toContain("缺口不许忽略放行");
    expect(ackOrderSummary(c)).toContain("不许重排排序");
    expect(ackOrderSummary(c)).toContain("乱序不许忽略放行");
    expect(ackOrderSummary(c)).toContain("首项须钉锚点");
    expect(ackOrderSummary(c)).toContain("每项须引用前项哈希");
    expect(ackOrderSummary(c)).toContain("断序须阻断");
    expect(ackOrderSummary(c)).toContain("不自动重排");
    const m = clone(); m.order_hash_required = false;
    expect(validateAckOrderClaim(m).defects)
      .toContain("order-hash-required-denied");
    const n = clone(); n.order_count_match_required = false;
    expect(validateAckOrderClaim(n).defects)
      .toContain("order-count-match-required-denied");
    const o = clone(); o.order_mismatch_ignored_opened = true;
    expect(validateAckOrderClaim(o).defects)
      .toContain("order-mismatch-ignored-opened-claimed");
    const q = clone(); q.order_compare_required = false;
    expect(validateAckOrderClaim(q).defects)
      .toContain("order-compare-required-denied");
    const r2 = clone(); r2.order_mismatch_blocks_required = false;
    expect(validateAckOrderClaim(r2).defects)
      .toContain("order-mismatch-blocks-required-denied");
    const s2 = clone(); s2.order_algorithm_pinned_required = false;
    expect(validateAckOrderClaim(s2).defects)
      .toContain("order-algorithm-pinned-required-denied");
    const t = clone(); t.order_skip_opened = true;
    expect(validateAckOrderClaim(t).defects)
      .toContain("order-skip-opened-claimed");
    const u = clone(); u.order_continuous_required = false;
    expect(validateAckOrderClaim(u).defects)
      .toContain("order-continuous-required-denied");
    const v = clone(); v.order_order_required = false;
    expect(validateAckOrderClaim(v).defects)
      .toContain("order-order-required-denied");
    const w = clone(); w.order_gap_ignored_opened = true;
    expect(validateAckOrderClaim(w).defects)
      .toContain("order-gap-ignored-opened-claimed");
    const x = clone(); x.order_reorder_opened = true;
    expect(validateAckOrderClaim(x).defects)
      .toContain("order-reorder-opened-claimed");
    const y = clone(); y.order_fork_ignored_opened = true;
    expect(validateAckOrderClaim(y).defects)
      .toContain("order-fork-ignored-opened-claimed");
    const z1 = clone(); z1.order_anchor_required = false;
    expect(validateAckOrderClaim(z1).defects)
      .toContain("order-anchor-required-denied");
    const z2 = clone(); z2.order_prev_hash_required = false;
    expect(validateAckOrderClaim(z2).defects)
      .toContain("order-prev-hash-required-denied");
    const z3 = clone(); z3.order_break_blocks_required = false;
    expect(validateAckOrderClaim(z3).defects)
      .toContain("order-break-blocks-required-denied");
    const z4 = clone(); z4.auto_order_opened = true;
    expect(validateAckOrderClaim(z4).defects)
      .toContain("auto-order-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckOrder({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckOrder({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckOrder({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckOrder({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});

describe("cockpit-ack-order-core order pins", () => {
  it("order stability pins denied/opened rejected", () => {
    for (const k of ["order_stable_required",
      "order_total_required", "order_tie_breaker_required",
      "order_ascending_required", "order_deterministic_required"]) {
      const c = clone(); c[k] = false;
      expect(validateAckOrderClaim(c).ok).toBe(false);
    }
    for (const k of ["order_queue_jump_opened",
      "order_random_opened", "order_reverse_opened",
      "auto_reorder_opened", "silent_reorder_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateAckOrderClaim(c).ok).toBe(false);
    }
    const a = clone(); a.order_base = 0;
    expect(validateAckOrderClaim(a).defects)
      .toContain("order-start-not-one");
    const b = clone(); b.order_stride = 2;
    expect(validateAckOrderClaim(b).defects)
      .toContain("order-stride-not-one");
    const d = clone(); d.order_base = "1";
    expect(validateAckOrderClaim(d).ok).toBe(false);
    expect(ackOrderSummary(clone())).toContain("排序须稳定全序");
    expect(ackOrderSummary(clone())).toContain("不许插队");
  });
});
