import { describe, expect, it } from "vitest";
import {
  currentAckLinkClaim,
  planCockpitAckLink,
  ackLinkEnabledPct,
  ackLinkLayout,
  ackLinkSummary,
  validateAckLinkClaim,
} from "../../src/lib/cockpit-ack-link-core";

const clone = () => structuredClone(currentAckLinkClaim()) as any;

describe("cockpit-ack-link-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckLinkClaim();
    expect(validateAckLinkClaim(c).ok).toBe(true);
    expect(ackLinkLayout(c)).toEqual([["overview"]]);
    expect(ackLinkEnabledPct(c)).toBeNull();
    expect(ackLinkSummary(c)).toContain("暂无链接记录");
    expect(ackLinkSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckLinkClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckLinkClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckLinkClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckLinkClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckLinkClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckLinkClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckLinkClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckLinkClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckLinkClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckLinkClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckLinkClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.link_count = 1;
    c.system_link_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckLinkClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.link_active = true;
    expect(validateAckLinkClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.link_count = 9; c.system_link_count = 0;
    c.team_link_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckLinkClaim(c);
    expect(v.defects).toContain("link-counts-mismatch");
    expect(v.defects).toContain("link-kind-counts-mismatch");
    const m = clone(); m.retained_link_count = 1;
    expect(validateAckLinkClaim(m).defects)
      .toContain("verified-link-exceeds-link");
    const d = clone(); d.max_link = 0;
    expect(validateAckLinkClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckLinkClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckLinkClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_link_opened", "export_link_opened", "delete_link_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "link_opened", "link_reorder_opened", "link_fork_ignored_opened", "auto_link_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckLinkClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "link_trail_required", "link_immutable", "commander_notification_required", "commander_ack_required", "link_reference_required", "link_required", "remind_before_escalation_required", "link_append_only_required", "link_pagination_required", "link_masked_preview_only", "link_retention_guardrail_required", "link_source_retained_required", "link_hash_required", "link_count_match_required", "link_compare_required", "link_mismatch_blocks_required", "link_algorithm_pinned_required", "link_continuous_required", "link_order_required", "link_anchor_required", "link_prev_hash_required", "link_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckLinkClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckLinkClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckLinkClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckLinkClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckLinkClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckLinkClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckLinkClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckLinkClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckLinkClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckLinkClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckLinkClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckLinkClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckLinkClaim(f).defects)
      .toContain("link-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckLinkClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckLinkClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackLinkLayout(c)).toEqual([]);
    expect(ackLinkSummary(c)).toBe("");
    const d = clone(); d.show_link = false;
    expect(ackLinkLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckLinkClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckLinkClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckLinkClaim(e).ok).toBe(false);
    expect(ackLinkSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackLinkSummary(c)).toContain("链接只追加不改删");
    expect(ackLinkSummary(c)).toContain("链接分页查看");
    expect(ackLinkSummary(c)).toContain("仅掩码预览");
    expect(ackLinkSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.link_append_only_required = false;
    expect(validateAckLinkClaim(f).defects)
      .toContain("link-append-only-required-denied");
    const g = clone(); g.link_pagination_required = false;
    expect(validateAckLinkClaim(g).defects)
      .toContain("link-pagination-required-denied");
    const h = clone(); h.link_masked_preview_only = false;
    expect(validateAckLinkClaim(h).defects)
      .toContain("link-masked-preview-only-denied");
    const i = clone(); i.link_retention_guardrail_required = false;
    expect(validateAckLinkClaim(i).defects)
      .toContain("link-retention-guardrail-required-denied");
    const j = clone(); j.edit_link_opened = true;
    expect(validateAckLinkClaim(j).defects)
      .toContain("edit-link-opened-claimed");
    expect(ackLinkSummary(c)).toContain("链接源数据保留不删");
    expect(ackLinkSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.link_source_retained_required = false;
    expect(validateAckLinkClaim(k).defects)
      .toContain("link-source-retained-required-denied");
    const l = clone(); l.auto_link_delete_opened = true;
    expect(validateAckLinkClaim(l).defects)
      .toContain("auto-link-delete-opened-claimed");
    expect(ackLinkSummary(c)).toContain("链接须逐文件比对哈希");
    expect(ackLinkSummary(c)).toContain("算法须钉死");
    expect(ackLinkSummary(c)).toContain("不符须阻断不放行");
    expect(ackLinkSummary(c)).toContain("不许跳过校验");
    expect(ackLinkSummary(c)).toContain("链接目标须可达");
    expect(ackLinkSummary(c)).toContain("指向不可乱·链接目标须存在·每条链接须引用原通知·断链须阻断");
    expect(ackLinkSummary(c)).toContain("缺口不许忽略放行");
    expect(ackLinkSummary(c)).toContain("不许重定向链接");
    expect(ackLinkSummary(c)).toContain("孤儿链接不许忽略放行");
    expect(ackLinkSummary(c)).toContain("链接目标须存在");
    expect(ackLinkSummary(c)).toContain("每条链接须引用原通知");
    expect(ackLinkSummary(c)).toContain("断链须阻断");
    expect(ackLinkSummary(c)).toContain("不自动建链接");
    const m = clone(); m.link_hash_required = false;
    expect(validateAckLinkClaim(m).defects)
      .toContain("link-hash-required-denied");
    const n = clone(); n.link_count_match_required = false;
    expect(validateAckLinkClaim(n).defects)
      .toContain("link-count-match-required-denied");
    const o = clone(); o.link_mismatch_ignored_opened = true;
    expect(validateAckLinkClaim(o).defects)
      .toContain("link-mismatch-ignored-opened-claimed");
    const q = clone(); q.link_compare_required = false;
    expect(validateAckLinkClaim(q).defects)
      .toContain("link-compare-required-denied");
    const r2 = clone(); r2.link_mismatch_blocks_required = false;
    expect(validateAckLinkClaim(r2).defects)
      .toContain("link-mismatch-blocks-required-denied");
    const s2 = clone(); s2.link_algorithm_pinned_required = false;
    expect(validateAckLinkClaim(s2).defects)
      .toContain("link-algorithm-pinned-required-denied");
    const t = clone(); t.link_skip_opened = true;
    expect(validateAckLinkClaim(t).defects)
      .toContain("link-skip-opened-claimed");
    const u = clone(); u.link_continuous_required = false;
    expect(validateAckLinkClaim(u).defects)
      .toContain("link-continuous-required-denied");
    const v = clone(); v.link_order_required = false;
    expect(validateAckLinkClaim(v).defects)
      .toContain("link-order-required-denied");
    const w = clone(); w.link_gap_ignored_opened = true;
    expect(validateAckLinkClaim(w).defects)
      .toContain("link-gap-ignored-opened-claimed");
    const x = clone(); x.link_reorder_opened = true;
    expect(validateAckLinkClaim(x).defects)
      .toContain("link-reorder-opened-claimed");
    const y = clone(); y.link_fork_ignored_opened = true;
    expect(validateAckLinkClaim(y).defects)
      .toContain("link-fork-ignored-opened-claimed");
    const z1 = clone(); z1.link_anchor_required = false;
    expect(validateAckLinkClaim(z1).defects)
      .toContain("link-anchor-required-denied");
    const z2 = clone(); z2.link_prev_hash_required = false;
    expect(validateAckLinkClaim(z2).defects)
      .toContain("link-prev-hash-required-denied");
    const z3 = clone(); z3.link_break_blocks_required = false;
    expect(validateAckLinkClaim(z3).defects)
      .toContain("link-break-blocks-required-denied");
    const z4 = clone(); z4.auto_link_opened = true;
    expect(validateAckLinkClaim(z4).defects)
      .toContain("auto-link-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckLink({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckLink({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckLink({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckLink({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });

  it("link-specific pinned guards", () => {
    for (const k of ["link_target_required","link_bidirectional_required","link_reachable_required"]) {
      const c = clone(); c[k] = false;
      expect(validateAckLinkClaim(c).ok).toBe(false);
    }
    for (const k of ["link_orphan_ignored_opened","link_dangling_ignored_opened","link_redirect_opened","auto_relink_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateAckLinkClaim(c).ok).toBe(false);
    }
    expect(ackLinkSummary(currentAckLinkClaim())).toContain("链接目标须存在");
    expect(ackLinkSummary(currentAckLinkClaim())).toContain("孤儿/悬空链接不许忽略放行");
  });
});
