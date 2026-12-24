import { describe, expect, it } from "vitest";
import {
  currentAckAnchorClaim,
  planCockpitAckAnchor,
  ackAnchorEnabledPct,
  ackAnchorLayout,
  ackAnchorSummary,
  validateAckAnchorClaim,
} from "../../src/lib/cockpit-ack-anchor-core";

const clone = () => structuredClone(currentAckAnchorClaim()) as any;

describe("cockpit-ack-anchor-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckAnchorClaim();
    expect(validateAckAnchorClaim(c).ok).toBe(true);
    expect(ackAnchorLayout(c)).toEqual([["overview"]]);
    expect(ackAnchorEnabledPct(c)).toBeNull();
    expect(ackAnchorSummary(c)).toContain("暂无锚点记录");
    expect(ackAnchorSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckAnchorClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckAnchorClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckAnchorClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckAnchorClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckAnchorClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckAnchorClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckAnchorClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckAnchorClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckAnchorClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckAnchorClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckAnchorClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.anchor_count = 1;
    c.system_anchor_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckAnchorClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.anchor_active = true;
    expect(validateAckAnchorClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.anchor_count = 9; c.system_anchor_count = 0;
    c.team_anchor_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckAnchorClaim(c);
    expect(v.defects).toContain("anchor-counts-mismatch");
    expect(v.defects).toContain("anchor-kind-counts-mismatch");
    const m = clone(); m.retained_anchor_count = 1;
    expect(validateAckAnchorClaim(m).defects)
      .toContain("verified-anchor-exceeds-anchor");
    const d = clone(); d.max_anchor = 0;
    expect(validateAckAnchorClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckAnchorClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckAnchorClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_anchor_opened", "export_anchor_opened", "delete_anchor_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "anchor_opened", "anchor_replace_opened", "anchor_fork_ignored_opened", "auto_anchor_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckAnchorClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "anchor_trail_required", "anchor_immutable", "commander_notification_required", "commander_ack_required", "anchor_reference_required", "anchor_required", "remind_before_escalation_required", "anchor_append_only_required", "anchor_pagination_required", "anchor_masked_preview_only", "anchor_retention_guardrail_required", "anchor_source_retained_required", "anchor_hash_required", "anchor_count_match_required", "anchor_compare_required", "anchor_mismatch_blocks_required", "anchor_algorithm_pinned_required", "anchor_genesis_required", "anchor_trusted_source_required", "anchor_pinned_required", "anchor_prev_hash_required", "anchor_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckAnchorClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckAnchorClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckAnchorClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckAnchorClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckAnchorClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckAnchorClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckAnchorClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckAnchorClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckAnchorClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckAnchorClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckAnchorClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckAnchorClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckAnchorClaim(f).defects)
      .toContain("anchor-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckAnchorClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckAnchorClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackAnchorLayout(c)).toEqual([]);
    expect(ackAnchorSummary(c)).toBe("");
    const d = clone(); d.show_anchor = false;
    expect(ackAnchorLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckAnchorClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckAnchorClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckAnchorClaim(e).ok).toBe(false);
    expect(ackAnchorSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackAnchorSummary(c)).toContain("锚点只追加不改删");
    expect(ackAnchorSummary(c)).toContain("锚点分页查看");
    expect(ackAnchorSummary(c)).toContain("仅掩码预览");
    expect(ackAnchorSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.anchor_append_only_required = false;
    expect(validateAckAnchorClaim(f).defects)
      .toContain("anchor-append-only-required-denied");
    const g = clone(); g.anchor_pagination_required = false;
    expect(validateAckAnchorClaim(g).defects)
      .toContain("anchor-pagination-required-denied");
    const h = clone(); h.anchor_masked_preview_only = false;
    expect(validateAckAnchorClaim(h).defects)
      .toContain("anchor-masked-preview-only-denied");
    const i = clone(); i.anchor_retention_guardrail_required = false;
    expect(validateAckAnchorClaim(i).defects)
      .toContain("anchor-retention-guardrail-required-denied");
    const j = clone(); j.edit_anchor_opened = true;
    expect(validateAckAnchorClaim(j).defects)
      .toContain("edit-anchor-opened-claimed");
    expect(ackAnchorSummary(c)).toContain("锚点源数据保留不删");
    expect(ackAnchorSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.anchor_source_retained_required = false;
    expect(validateAckAnchorClaim(k).defects)
      .toContain("anchor-source-retained-required-denied");
    const l = clone(); l.auto_anchor_delete_opened = true;
    expect(validateAckAnchorClaim(l).defects)
      .toContain("auto-anchor-delete-opened-claimed");
    expect(ackAnchorSummary(c)).toContain("锚点须逐文件比对哈希");
    expect(ackAnchorSummary(c)).toContain("算法须钉死");
    expect(ackAnchorSummary(c)).toContain("不符须阻断不放行");
    expect(ackAnchorSummary(c)).toContain("不许跳过校验");
    expect(ackAnchorSummary(c)).toContain("锚点须为链首创世锚点");
    expect(ackAnchorSummary(c)).toContain("锚点来源须可信·锚点须钉死不可替换·每环须引用前环哈希·断链须阻断");
    expect(ackAnchorSummary(c)).toContain("缺口不许忽略放行");
    expect(ackAnchorSummary(c)).toContain("不许替换锚点");
    expect(ackAnchorSummary(c)).toContain("分叉不许忽略放行");
    expect(ackAnchorSummary(c)).toContain("锚点须钉死不可替换");
    expect(ackAnchorSummary(c)).toContain("每环须引用前环哈希");
    expect(ackAnchorSummary(c)).toContain("断链须阻断");
    expect(ackAnchorSummary(c)).toContain("不自动建锚点");
    const m = clone(); m.anchor_hash_required = false;
    expect(validateAckAnchorClaim(m).defects)
      .toContain("anchor-hash-required-denied");
    const n = clone(); n.anchor_count_match_required = false;
    expect(validateAckAnchorClaim(n).defects)
      .toContain("anchor-count-match-required-denied");
    const o = clone(); o.anchor_mismatch_ignored_opened = true;
    expect(validateAckAnchorClaim(o).defects)
      .toContain("anchor-mismatch-ignored-opened-claimed");
    const q = clone(); q.anchor_compare_required = false;
    expect(validateAckAnchorClaim(q).defects)
      .toContain("anchor-compare-required-denied");
    const r2 = clone(); r2.anchor_mismatch_blocks_required = false;
    expect(validateAckAnchorClaim(r2).defects)
      .toContain("anchor-mismatch-blocks-required-denied");
    const s2 = clone(); s2.anchor_algorithm_pinned_required = false;
    expect(validateAckAnchorClaim(s2).defects)
      .toContain("anchor-algorithm-pinned-required-denied");
    const t = clone(); t.anchor_skip_opened = true;
    expect(validateAckAnchorClaim(t).defects)
      .toContain("anchor-skip-opened-claimed");
    const u = clone(); u.anchor_genesis_required = false;
    expect(validateAckAnchorClaim(u).defects)
      .toContain("anchor-genesis-required-denied");
    const v = clone(); v.anchor_trusted_source_required = false;
    expect(validateAckAnchorClaim(v).defects)
      .toContain("anchor-trusted-source-required-denied");
    const w = clone(); w.anchor_gap_ignored_opened = true;
    expect(validateAckAnchorClaim(w).defects)
      .toContain("anchor-gap-ignored-opened-claimed");
    const x = clone(); x.anchor_replace_opened = true;
    expect(validateAckAnchorClaim(x).defects)
      .toContain("anchor-replace-opened-claimed");
    const y = clone(); y.anchor_fork_ignored_opened = true;
    expect(validateAckAnchorClaim(y).defects)
      .toContain("anchor-fork-ignored-opened-claimed");
    const z1 = clone(); z1.anchor_pinned_required = false;
    expect(validateAckAnchorClaim(z1).defects)
      .toContain("anchor-pinned-required-denied");
    const z2 = clone(); z2.anchor_prev_hash_required = false;
    expect(validateAckAnchorClaim(z2).defects)
      .toContain("anchor-prev-hash-required-denied");
    const z3 = clone(); z3.anchor_break_blocks_required = false;
    expect(validateAckAnchorClaim(z3).defects)
      .toContain("anchor-break-blocks-required-denied");
    const z4 = clone(); z4.auto_anchor_opened = true;
    expect(validateAckAnchorClaim(z4).defects)
      .toContain("auto-anchor-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckAnchor({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckAnchor({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckAnchor({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckAnchor({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
