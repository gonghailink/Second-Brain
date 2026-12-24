import { describe, expect, it } from "vitest";
import {
  currentAckPositionClaim,
  planCockpitAckPosition,
  ackPositionEnabledPct,
  ackPositionLayout,
  ackPositionSummary,
  validateAckPositionClaim,
} from "../../src/lib/cockpit-ack-position-core";

const clone = () => structuredClone(currentAckPositionClaim()) as any;

describe("cockpit-ack-position-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckPositionClaim();
    expect(validateAckPositionClaim(c).ok).toBe(true);
    expect(ackPositionLayout(c)).toEqual([["overview"]]);
    expect(ackPositionEnabledPct(c)).toBeNull();
    expect(ackPositionSummary(c)).toContain("暂无位置记录");
    expect(ackPositionSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckPositionClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckPositionClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckPositionClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckPositionClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckPositionClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckPositionClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckPositionClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckPositionClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckPositionClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckPositionClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckPositionClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.position_count = 1;
    c.system_position_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckPositionClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.position_active = true;
    expect(validateAckPositionClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.position_count = 9; c.system_position_count = 0;
    c.team_position_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckPositionClaim(c);
    expect(v.defects).toContain("position-counts-mismatch");
    expect(v.defects).toContain("position-kind-counts-mismatch");
    const m = clone(); m.retained_position_count = 1;
    expect(validateAckPositionClaim(m).defects)
      .toContain("verified-position-exceeds-position");
    const d = clone(); d.max_position = 0;
    expect(validateAckPositionClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckPositionClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckPositionClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_position_opened", "export_position_opened", "delete_position_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "position_opened", "position_reposition_opened", "position_fork_ignored_opened", "auto_position_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckPositionClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "position_trail_required", "position_immutable", "commander_notification_required", "commander_ack_required", "position_reference_required", "position_required", "remind_before_escalation_required", "position_append_only_required", "position_pagination_required", "position_masked_preview_only", "position_retention_guardrail_required", "position_source_retained_required", "position_hash_required", "position_count_match_required", "position_compare_required", "position_mismatch_blocks_required", "position_algorithm_pinned_required", "position_continuous_required", "position_position_required", "position_anchor_required", "position_prev_hash_required", "position_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckPositionClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckPositionClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckPositionClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckPositionClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckPositionClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckPositionClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckPositionClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckPositionClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckPositionClaim(entry).ok).toBe(false);
  });

  it("section position/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckPositionClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckPositionClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckPositionClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckPositionClaim(f).defects)
      .toContain("position-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckPositionClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckPositionClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackPositionLayout(c)).toEqual([]);
    expect(ackPositionSummary(c)).toBe("");
    const d = clone(); d.show_position = false;
    expect(ackPositionLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckPositionClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckPositionClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckPositionClaim(e).ok).toBe(false);
    expect(ackPositionSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackPositionSummary(c)).toContain("位置只追加不改删");
    expect(ackPositionSummary(c)).toContain("位置分页查看");
    expect(ackPositionSummary(c)).toContain("仅掩码预览");
    expect(ackPositionSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.position_append_only_required = false;
    expect(validateAckPositionClaim(f).defects)
      .toContain("position-append-only-required-denied");
    const g = clone(); g.position_pagination_required = false;
    expect(validateAckPositionClaim(g).defects)
      .toContain("position-pagination-required-denied");
    const h = clone(); h.position_masked_preview_only = false;
    expect(validateAckPositionClaim(h).defects)
      .toContain("position-masked-preview-only-denied");
    const i = clone(); i.position_retention_guardrail_required = false;
    expect(validateAckPositionClaim(i).defects)
      .toContain("position-retention-guardrail-required-denied");
    const j = clone(); j.edit_position_opened = true;
    expect(validateAckPositionClaim(j).defects)
      .toContain("edit-position-opened-claimed");
    expect(ackPositionSummary(c)).toContain("位置源数据保留不删");
    expect(ackPositionSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.position_source_retained_required = false;
    expect(validateAckPositionClaim(k).defects)
      .toContain("position-source-retained-required-denied");
    const l = clone(); l.auto_position_delete_opened = true;
    expect(validateAckPositionClaim(l).defects)
      .toContain("auto-position-delete-opened-claimed");
    expect(ackPositionSummary(c)).toContain("位置须逐文件比对哈希");
    expect(ackPositionSummary(c)).toContain("算法须钉死");
    expect(ackPositionSummary(c)).toContain("不符须阻断不放行");
    expect(ackPositionSummary(c)).toContain("不许跳过校验");
    expect(ackPositionSummary(c)).toContain("位置须连续不断");
    expect(ackPositionSummary(c)).toContain("顺序不可乱·首项须钉锚点·每项须引用前项哈希·断位须阻断");
    expect(ackPositionSummary(c)).toContain("缺口不许忽略放行");
    expect(ackPositionSummary(c)).toContain("不许移位");
    expect(ackPositionSummary(c)).toContain("错位不许忽略放行");
    expect(ackPositionSummary(c)).toContain("首项须钉锚点");
    expect(ackPositionSummary(c)).toContain("每项须引用前项哈希");
    expect(ackPositionSummary(c)).toContain("断位须阻断");
    expect(ackPositionSummary(c)).toContain("不自动移位");
    const m = clone(); m.position_hash_required = false;
    expect(validateAckPositionClaim(m).defects)
      .toContain("position-hash-required-denied");
    const n = clone(); n.position_count_match_required = false;
    expect(validateAckPositionClaim(n).defects)
      .toContain("position-count-match-required-denied");
    const o = clone(); o.position_mismatch_ignored_opened = true;
    expect(validateAckPositionClaim(o).defects)
      .toContain("position-mismatch-ignored-opened-claimed");
    const q = clone(); q.position_compare_required = false;
    expect(validateAckPositionClaim(q).defects)
      .toContain("position-compare-required-denied");
    const r2 = clone(); r2.position_mismatch_blocks_required = false;
    expect(validateAckPositionClaim(r2).defects)
      .toContain("position-mismatch-blocks-required-denied");
    const s2 = clone(); s2.position_algorithm_pinned_required = false;
    expect(validateAckPositionClaim(s2).defects)
      .toContain("position-algorithm-pinned-required-denied");
    const t = clone(); t.position_skip_opened = true;
    expect(validateAckPositionClaim(t).defects)
      .toContain("position-skip-opened-claimed");
    const u = clone(); u.position_continuous_required = false;
    expect(validateAckPositionClaim(u).defects)
      .toContain("position-continuous-required-denied");
    const v = clone(); v.position_position_required = false;
    expect(validateAckPositionClaim(v).defects)
      .toContain("position-position-required-denied");
    const w = clone(); w.position_gap_ignored_opened = true;
    expect(validateAckPositionClaim(w).defects)
      .toContain("position-gap-ignored-opened-claimed");
    const x = clone(); x.position_reposition_opened = true;
    expect(validateAckPositionClaim(x).defects)
      .toContain("position-reposition-opened-claimed");
    const y = clone(); y.position_fork_ignored_opened = true;
    expect(validateAckPositionClaim(y).defects)
      .toContain("position-fork-ignored-opened-claimed");
    const z1 = clone(); z1.position_anchor_required = false;
    expect(validateAckPositionClaim(z1).defects)
      .toContain("position-anchor-required-denied");
    const z2 = clone(); z2.position_prev_hash_required = false;
    expect(validateAckPositionClaim(z2).defects)
      .toContain("position-prev-hash-required-denied");
    const z3 = clone(); z3.position_break_blocks_required = false;
    expect(validateAckPositionClaim(z3).defects)
      .toContain("position-break-blocks-required-denied");
    const z4 = clone(); z4.auto_position_opened = true;
    expect(validateAckPositionClaim(z4).defects)
      .toContain("auto-position-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckPosition({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckPosition({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckPosition({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckPosition({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});

describe("cockpit-ack-position-core position pins", () => {
  it("position stability pins denied/opened rejected", () => {
    for (const k of ["position_unique_required",
      "position_range_required", "position_no_duplicate_required",
      "position_monotonic_required", "position_no_gap_required"]) {
      const c = clone(); c[k] = false;
      expect(validateAckPositionClaim(c).ok).toBe(false);
    }
    for (const k of ["position_queue_jump_opened",
      "position_random_opened", "position_reverse_opened",
      "auto_reposition_opened", "silent_reposition_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateAckPositionClaim(c).ok).toBe(false);
    }
    const a = clone(); a.position_base = 0;
    expect(validateAckPositionClaim(a).defects)
      .toContain("position-start-not-one");
    const b = clone(); b.position_stride = 2;
    expect(validateAckPositionClaim(b).defects)
      .toContain("position-stride-not-one");
    const d = clone(); d.position_base = "1";
    expect(validateAckPositionClaim(d).ok).toBe(false);
    expect(ackPositionSummary(clone())).toContain("位置须唯一");
    expect(ackPositionSummary(clone())).toContain("不许跳位");
  });
});
