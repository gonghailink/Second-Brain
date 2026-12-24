import { describe, expect, it } from "vitest";
import {
  currentAckFirstLinkClaim,
  planCockpitAckFirstLink,
  ackFirstLinkEnabledPct,
  ackFirstLinkLayout,
  ackFirstLinkSummary,
  validateAckFirstLinkClaim,
} from "../../src/lib/cockpit-ack-first-link-core";

const clone = () => structuredClone(currentAckFirstLinkClaim()) as any;

describe("cockpit-ack-first-link-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckFirstLinkClaim();
    expect(validateAckFirstLinkClaim(c).ok).toBe(true);
    expect(ackFirstLinkLayout(c)).toEqual([["overview"]]);
    expect(ackFirstLinkEnabledPct(c)).toBeNull();
    expect(ackFirstLinkSummary(c)).toContain("暂无首环记录");
    expect(ackFirstLinkSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckFirstLinkClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckFirstLinkClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckFirstLinkClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckFirstLinkClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckFirstLinkClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckFirstLinkClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckFirstLinkClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckFirstLinkClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckFirstLinkClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckFirstLinkClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckFirstLinkClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.first_link_count = 1;
    c.system_first_link_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckFirstLinkClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.first_link_active = true;
    expect(validateAckFirstLinkClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.first_link_count = 9; c.system_first_link_count = 0;
    c.team_first_link_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckFirstLinkClaim(c);
    expect(v.defects).toContain("first-link-counts-mismatch");
    expect(v.defects).toContain("first-link-kind-counts-mismatch");
    const m = clone(); m.retained_first_link_count = 1;
    expect(validateAckFirstLinkClaim(m).defects)
      .toContain("verified-first-link-exceeds-first_link");
    const d = clone(); d.max_first_link = 0;
    expect(validateAckFirstLinkClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckFirstLinkClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckFirstLinkClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_first_link_opened", "export_first_link_opened", "delete_first_link_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "first_link_opened", "first_link_replace_opened", "first_link_fork_ignored_opened", "auto_first_link_opened", "insert_fake_first_link_opened", "first_link_reorder_opened", "duplicate_first_link_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckFirstLinkClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "first_link_trail_required", "first_link_immutable", "commander_notification_required", "commander_ack_required", "first_link_reference_required", "first_link_required", "remind_before_escalation_required", "first_link_append_only_required", "first_link_pagination_required", "first_link_masked_preview_only", "first_link_retention_guardrail_required", "first_link_source_retained_required", "first_link_hash_required", "first_link_count_match_required", "first_link_compare_required", "first_link_mismatch_blocks_required", "first_link_algorithm_pinned_required", "first_link_first_required", "first_link_trusted_source_required", "first_link_pinned_required", "first_link_no_prev_hash_required", "first_link_break_blocks_required", "first_link_index_one_required", "first_link_unique_required", "first_link_second_references_first_required", "first_link_genesis_anchor_match_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckFirstLinkClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckFirstLinkClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckFirstLinkClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckFirstLinkClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckFirstLinkClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckFirstLinkClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckFirstLinkClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckFirstLinkClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckFirstLinkClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckFirstLinkClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckFirstLinkClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckFirstLinkClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckFirstLinkClaim(f).defects)
      .toContain("first-link-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckFirstLinkClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckFirstLinkClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackFirstLinkLayout(c)).toEqual([]);
    expect(ackFirstLinkSummary(c)).toBe("");
    const d = clone(); d.show_first_link = false;
    expect(ackFirstLinkLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckFirstLinkClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckFirstLinkClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckFirstLinkClaim(e).ok).toBe(false);
    expect(ackFirstLinkSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackFirstLinkSummary(c)).toContain("首环只追加不改删");
    expect(ackFirstLinkSummary(c)).toContain("首环分页查看");
    expect(ackFirstLinkSummary(c)).toContain("仅掩码预览");
    expect(ackFirstLinkSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.first_link_append_only_required = false;
    expect(validateAckFirstLinkClaim(f).defects)
      .toContain("first-link-append-only-required-denied");
    const g = clone(); g.first_link_pagination_required = false;
    expect(validateAckFirstLinkClaim(g).defects)
      .toContain("first-link-pagination-required-denied");
    const h = clone(); h.first_link_masked_preview_only = false;
    expect(validateAckFirstLinkClaim(h).defects)
      .toContain("first-link-masked-preview-only-denied");
    const i = clone(); i.first_link_retention_guardrail_required = false;
    expect(validateAckFirstLinkClaim(i).defects)
      .toContain("first-link-retention-guardrail-required-denied");
    const j = clone(); j.edit_first_link_opened = true;
    expect(validateAckFirstLinkClaim(j).defects)
      .toContain("edit-first-link-opened-claimed");
    expect(ackFirstLinkSummary(c)).toContain("首环源数据保留不删");
    expect(ackFirstLinkSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.first_link_source_retained_required = false;
    expect(validateAckFirstLinkClaim(k).defects)
      .toContain("first-link-source-retained-required-denied");
    const l = clone(); l.auto_first_link_delete_opened = true;
    expect(validateAckFirstLinkClaim(l).defects)
      .toContain("auto-first-link-delete-opened-claimed");
    expect(ackFirstLinkSummary(c)).toContain("首环须逐文件比对哈希");
    expect(ackFirstLinkSummary(c)).toContain("算法须钉死");
    expect(ackFirstLinkSummary(c)).toContain("不符须阻断不放行");
    expect(ackFirstLinkSummary(c)).toContain("不许跳过校验");
    expect(ackFirstLinkSummary(c)).toContain("首环须为链首且唯一");
    expect(ackFirstLinkSummary(c)).toContain("首环来源须可信·首环须钉死不可替换·首环无前环哈希·断链须阻断");
    expect(ackFirstLinkSummary(c)).toContain("缺口不许忽略放行");
    expect(ackFirstLinkSummary(c)).toContain("不许替换首环");
    expect(ackFirstLinkSummary(c)).toContain("分叉不许忽略放行");
    expect(ackFirstLinkSummary(c)).toContain("首环须钉死不可替换");
    expect(ackFirstLinkSummary(c)).toContain("首环无前环哈希");
    expect(ackFirstLinkSummary(c)).toContain("断链须阻断");
    expect(ackFirstLinkSummary(c)).toContain("不自动建首环");
    const m = clone(); m.first_link_hash_required = false;
    expect(validateAckFirstLinkClaim(m).defects)
      .toContain("first-link-hash-required-denied");
    const n = clone(); n.first_link_count_match_required = false;
    expect(validateAckFirstLinkClaim(n).defects)
      .toContain("first-link-count-match-required-denied");
    const o = clone(); o.first_link_mismatch_ignored_opened = true;
    expect(validateAckFirstLinkClaim(o).defects)
      .toContain("first-link-mismatch-ignored-opened-claimed");
    const q = clone(); q.first_link_compare_required = false;
    expect(validateAckFirstLinkClaim(q).defects)
      .toContain("first-link-compare-required-denied");
    const r2 = clone(); r2.first_link_mismatch_blocks_required = false;
    expect(validateAckFirstLinkClaim(r2).defects)
      .toContain("first-link-mismatch-blocks-required-denied");
    const s2 = clone(); s2.first_link_algorithm_pinned_required = false;
    expect(validateAckFirstLinkClaim(s2).defects)
      .toContain("first-link-algorithm-pinned-required-denied");
    const t = clone(); t.first_link_skip_opened = true;
    expect(validateAckFirstLinkClaim(t).defects)
      .toContain("first-link-skip-opened-claimed");
    const u = clone(); u.first_link_first_required = false;
    expect(validateAckFirstLinkClaim(u).defects)
      .toContain("first-link-first-required-denied");
    const v = clone(); v.first_link_trusted_source_required = false;
    expect(validateAckFirstLinkClaim(v).defects)
      .toContain("first-link-trusted-source-required-denied");
    const w = clone(); w.first_link_gap_ignored_opened = true;
    expect(validateAckFirstLinkClaim(w).defects)
      .toContain("first-link-gap-ignored-opened-claimed");
    const x = clone(); x.first_link_replace_opened = true;
    expect(validateAckFirstLinkClaim(x).defects)
      .toContain("first-link-replace-opened-claimed");
    const y = clone(); y.first_link_fork_ignored_opened = true;
    expect(validateAckFirstLinkClaim(y).defects)
      .toContain("first-link-fork-ignored-opened-claimed");
    const z1 = clone(); z1.first_link_pinned_required = false;
    expect(validateAckFirstLinkClaim(z1).defects)
      .toContain("first-link-pinned-required-denied");
    const z2 = clone(); z2.first_link_no_prev_hash_required = false;
    expect(validateAckFirstLinkClaim(z2).defects)
      .toContain("first-link-no-prev-hash-required-denied");
    const z3 = clone(); z3.first_link_break_blocks_required = false;
    expect(validateAckFirstLinkClaim(z3).defects)
      .toContain("first-link-break-blocks-required-denied");
    const z4 = clone(); z4.auto_first_link_opened = true;
    expect(validateAckFirstLinkClaim(z4).defects)
      .toContain("auto-first-link-opened-claimed");
    expect(ackFirstLinkSummary(c)).toContain("首环序号恒为1且全链唯一");
    expect(ackFirstLinkSummary(c)).toContain("第二环须引用首环哈希");
    expect(ackFirstLinkSummary(c)).toContain("首环须与创世锚点对版");
    expect(ackFirstLinkSummary(c)).toContain("不许插入伪首环");
    expect(ackFirstLinkSummary(c)).toContain("不许双首环");
    const z5 = clone(); z5.first_link_index_one_required = false;
    expect(validateAckFirstLinkClaim(z5).defects)
      .toContain("first-link-index-one-required-denied");
    const z6 = clone(); z6.first_link_unique_required = false;
    expect(validateAckFirstLinkClaim(z6).defects)
      .toContain("first-link-unique-required-denied");
    const z7 = clone();
    z7.first_link_second_references_first_required = false;
    expect(validateAckFirstLinkClaim(z7).defects)
      .toContain("first-link-second-references-first-required-denied");
    const z8 = clone();
    z8.first_link_genesis_anchor_match_required = false;
    expect(validateAckFirstLinkClaim(z8).defects)
      .toContain("first-link-genesis-anchor-match-required-denied");
    const z9 = clone(); z9.insert_fake_first_link_opened = true;
    expect(validateAckFirstLinkClaim(z9).defects)
      .toContain("insert-fake-first-link-opened-claimed");
    const z10 = clone(); z10.first_link_reorder_opened = true;
    expect(validateAckFirstLinkClaim(z10).defects)
      .toContain("first-link-reorder-opened-claimed");
    const z11 = clone(); z11.duplicate_first_link_opened = true;
    expect(validateAckFirstLinkClaim(z11).defects)
      .toContain("duplicate-first-link-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckFirstLink({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckFirstLink({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckFirstLink({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckFirstLink({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
