import { describe, expect, it } from "vitest";
import {
  currentAckChainClaim,
  planCockpitAckChain,
  ackChainEnabledPct,
  ackChainLayout,
  ackChainSummary,
  validateAckChainClaim,
} from "../../src/lib/cockpit-ack-chain-core";

const clone = () => structuredClone(currentAckChainClaim()) as any;

describe("cockpit-ack-chain-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckChainClaim();
    expect(validateAckChainClaim(c).ok).toBe(true);
    expect(ackChainLayout(c)).toEqual([["overview"]]);
    expect(ackChainEnabledPct(c)).toBeNull();
    expect(ackChainSummary(c)).toContain("暂无链条记录");
    expect(ackChainSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckChainClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckChainClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckChainClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckChainClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckChainClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckChainClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckChainClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckChainClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckChainClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckChainClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckChainClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.chain_count = 1;
    c.system_chain_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckChainClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.chain_active = true;
    expect(validateAckChainClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.chain_count = 9; c.system_chain_count = 0;
    c.team_chain_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckChainClaim(c);
    expect(v.defects).toContain("chain-counts-mismatch");
    expect(v.defects).toContain("chain-kind-counts-mismatch");
    const m = clone(); m.retained_chain_count = 1;
    expect(validateAckChainClaim(m).defects)
      .toContain("verified-chain-exceeds-chain");
    const d = clone(); d.max_chain = 0;
    expect(validateAckChainClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckChainClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckChainClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_chain_opened", "export_chain_opened", "delete_chain_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "chain_opened", "chain_reorder_opened", "chain_fork_ignored_opened", "auto_chain_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckChainClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "chain_trail_required", "chain_immutable", "commander_notification_required", "commander_ack_required", "chain_reference_required", "chain_required", "remind_before_escalation_required", "chain_append_only_required", "chain_pagination_required", "chain_masked_preview_only", "chain_retention_guardrail_required", "chain_source_retained_required", "chain_hash_required", "chain_count_match_required", "chain_compare_required", "chain_mismatch_blocks_required", "chain_algorithm_pinned_required", "chain_continuous_required", "chain_order_required", "chain_anchor_required", "chain_prev_hash_required", "chain_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckChainClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckChainClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckChainClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckChainClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckChainClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckChainClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckChainClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckChainClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckChainClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckChainClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckChainClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckChainClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckChainClaim(f).defects)
      .toContain("chain-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckChainClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckChainClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackChainLayout(c)).toEqual([]);
    expect(ackChainSummary(c)).toBe("");
    const d = clone(); d.show_chain = false;
    expect(ackChainLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckChainClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckChainClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckChainClaim(e).ok).toBe(false);
    expect(ackChainSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackChainSummary(c)).toContain("链条只追加不改删");
    expect(ackChainSummary(c)).toContain("链条分页查看");
    expect(ackChainSummary(c)).toContain("仅掩码预览");
    expect(ackChainSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.chain_append_only_required = false;
    expect(validateAckChainClaim(f).defects)
      .toContain("chain-append-only-required-denied");
    const g = clone(); g.chain_pagination_required = false;
    expect(validateAckChainClaim(g).defects)
      .toContain("chain-pagination-required-denied");
    const h = clone(); h.chain_masked_preview_only = false;
    expect(validateAckChainClaim(h).defects)
      .toContain("chain-masked-preview-only-denied");
    const i = clone(); i.chain_retention_guardrail_required = false;
    expect(validateAckChainClaim(i).defects)
      .toContain("chain-retention-guardrail-required-denied");
    const j = clone(); j.edit_chain_opened = true;
    expect(validateAckChainClaim(j).defects)
      .toContain("edit-chain-opened-claimed");
    expect(ackChainSummary(c)).toContain("链条源数据保留不删");
    expect(ackChainSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.chain_source_retained_required = false;
    expect(validateAckChainClaim(k).defects)
      .toContain("chain-source-retained-required-denied");
    const l = clone(); l.auto_chain_delete_opened = true;
    expect(validateAckChainClaim(l).defects)
      .toContain("auto-chain-delete-opened-claimed");
    expect(ackChainSummary(c)).toContain("链条须逐文件比对哈希");
    expect(ackChainSummary(c)).toContain("算法须钉死");
    expect(ackChainSummary(c)).toContain("不符须阻断不放行");
    expect(ackChainSummary(c)).toContain("不许跳过校验");
    expect(ackChainSummary(c)).toContain("链条须连续不断");
    expect(ackChainSummary(c)).toContain("顺序不可乱·链首须钉锚点·每环须引用前环哈希·断链须阻断");
    expect(ackChainSummary(c)).toContain("缺口不许忽略放行");
    expect(ackChainSummary(c)).toContain("不许重排链条");
    expect(ackChainSummary(c)).toContain("分叉不许忽略放行");
    expect(ackChainSummary(c)).toContain("链首须钉锚点");
    expect(ackChainSummary(c)).toContain("每环须引用前环哈希");
    expect(ackChainSummary(c)).toContain("断链须阻断");
    expect(ackChainSummary(c)).toContain("不自动建链");
    const m = clone(); m.chain_hash_required = false;
    expect(validateAckChainClaim(m).defects)
      .toContain("chain-hash-required-denied");
    const n = clone(); n.chain_count_match_required = false;
    expect(validateAckChainClaim(n).defects)
      .toContain("chain-count-match-required-denied");
    const o = clone(); o.chain_mismatch_ignored_opened = true;
    expect(validateAckChainClaim(o).defects)
      .toContain("chain-mismatch-ignored-opened-claimed");
    const q = clone(); q.chain_compare_required = false;
    expect(validateAckChainClaim(q).defects)
      .toContain("chain-compare-required-denied");
    const r2 = clone(); r2.chain_mismatch_blocks_required = false;
    expect(validateAckChainClaim(r2).defects)
      .toContain("chain-mismatch-blocks-required-denied");
    const s2 = clone(); s2.chain_algorithm_pinned_required = false;
    expect(validateAckChainClaim(s2).defects)
      .toContain("chain-algorithm-pinned-required-denied");
    const t = clone(); t.chain_skip_opened = true;
    expect(validateAckChainClaim(t).defects)
      .toContain("chain-skip-opened-claimed");
    const u = clone(); u.chain_continuous_required = false;
    expect(validateAckChainClaim(u).defects)
      .toContain("chain-continuous-required-denied");
    const v = clone(); v.chain_order_required = false;
    expect(validateAckChainClaim(v).defects)
      .toContain("chain-order-required-denied");
    const w = clone(); w.chain_gap_ignored_opened = true;
    expect(validateAckChainClaim(w).defects)
      .toContain("chain-gap-ignored-opened-claimed");
    const x = clone(); x.chain_reorder_opened = true;
    expect(validateAckChainClaim(x).defects)
      .toContain("chain-reorder-opened-claimed");
    const y = clone(); y.chain_fork_ignored_opened = true;
    expect(validateAckChainClaim(y).defects)
      .toContain("chain-fork-ignored-opened-claimed");
    const z1 = clone(); z1.chain_anchor_required = false;
    expect(validateAckChainClaim(z1).defects)
      .toContain("chain-anchor-required-denied");
    const z2 = clone(); z2.chain_prev_hash_required = false;
    expect(validateAckChainClaim(z2).defects)
      .toContain("chain-prev-hash-required-denied");
    const z3 = clone(); z3.chain_break_blocks_required = false;
    expect(validateAckChainClaim(z3).defects)
      .toContain("chain-break-blocks-required-denied");
    const z4 = clone(); z4.auto_chain_opened = true;
    expect(validateAckChainClaim(z4).defects)
      .toContain("auto-chain-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckChain({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckChain({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckChain({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckChain({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
