import { describe, expect, it } from "vitest";
import {
  currentAckFingerprintClaim,
  planCockpitAckFingerprint,
  ackFingerprintEnabledPct,
  ackFingerprintLayout,
  ackFingerprintSummary,
  validateAckFingerprintClaim,
} from "../../src/lib/cockpit-ack-fingerprint-core";

const clone = () => structuredClone(currentAckFingerprintClaim()) as any;

describe("cockpit-ack-fingerprint-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckFingerprintClaim();
    expect(validateAckFingerprintClaim(c).ok).toBe(true);
    expect(ackFingerprintLayout(c)).toEqual([["overview"]]);
    expect(ackFingerprintEnabledPct(c)).toBeNull();
    expect(ackFingerprintSummary(c)).toContain("暂无指纹记录");
    expect(ackFingerprintSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckFingerprintClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckFingerprintClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckFingerprintClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckFingerprintClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckFingerprintClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckFingerprintClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckFingerprintClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckFingerprintClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckFingerprintClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckFingerprintClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckFingerprintClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.fingerprint_count = 1;
    c.system_fingerprint_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckFingerprintClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.fingerprint_active = true;
    expect(validateAckFingerprintClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.fingerprint_count = 9; c.system_fingerprint_count = 0;
    c.team_fingerprint_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckFingerprintClaim(c);
    expect(v.defects).toContain("fingerprint-counts-mismatch");
    expect(v.defects).toContain("fingerprint-kind-counts-mismatch");
    const m = clone(); m.retained_fingerprint_count = 1;
    expect(validateAckFingerprintClaim(m).defects)
      .toContain("verified-fingerprint-exceeds-key");
    const d = clone(); d.max_fingerprint = 0;
    expect(validateAckFingerprintClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckFingerprintClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckFingerprintClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_fingerprint_opened", "export_fingerprint_opened", "delete_fingerprint_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "fingerprint_opened", "fingerprint_refingerprint_opened", "fingerprint_fork_ignored_opened", "auto_fingerprint_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckFingerprintClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "fingerprint_trail_required", "fingerprint_immutable", "commander_notification_required", "commander_ack_required", "fingerprint_reference_required", "fingerprint_required", "remind_before_escalation_required", "fingerprint_append_only_required", "fingerprint_pagination_required", "fingerprint_masked_preview_only", "fingerprint_retention_guardrail_required", "fingerprint_source_retained_required", "fingerprint_hash_required", "fingerprint_count_match_required", "fingerprint_compare_required", "fingerprint_mismatch_blocks_required", "fingerprint_algorithm_pinned_required", "fingerprint_continuous_required", "fingerprint_order_required", "fingerprint_anchor_required", "fingerprint_prev_hash_required", "fingerprint_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckFingerprintClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckFingerprintClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckFingerprintClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_fingerprint = 1;
    expect(validateAckFingerprintClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckFingerprintClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckFingerprintClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckFingerprintClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckFingerprintClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckFingerprintClaim(entry).ok).toBe(false);
  });

  it("section fingerprint/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckFingerprintClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckFingerprintClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckFingerprintClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckFingerprintClaim(f).defects)
      .toContain("fingerprint-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckFingerprintClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckFingerprintClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackFingerprintLayout(c)).toEqual([]);
    expect(ackFingerprintSummary(c)).toBe("");
    const d = clone(); d.show_fingerprint = false;
    expect(ackFingerprintLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckFingerprintClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckFingerprintClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckFingerprintClaim(e).ok).toBe(false);
    expect(ackFingerprintSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackFingerprintSummary(c)).toContain("指纹只追加不改删");
    expect(ackFingerprintSummary(c)).toContain("指纹分页查看");
    expect(ackFingerprintSummary(c)).toContain("仅掩码预览");
    expect(ackFingerprintSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.fingerprint_append_only_required = false;
    expect(validateAckFingerprintClaim(f).defects)
      .toContain("fingerprint-append-only-required-denied");
    const g = clone(); g.fingerprint_pagination_required = false;
    expect(validateAckFingerprintClaim(g).defects)
      .toContain("fingerprint-pagination-required-denied");
    const h = clone(); h.fingerprint_masked_preview_only = false;
    expect(validateAckFingerprintClaim(h).defects)
      .toContain("fingerprint-masked-preview-only-denied");
    const i = clone(); i.fingerprint_retention_guardrail_required = false;
    expect(validateAckFingerprintClaim(i).defects)
      .toContain("fingerprint-retention-guardrail-required-denied");
    const j = clone(); j.edit_fingerprint_opened = true;
    expect(validateAckFingerprintClaim(j).defects)
      .toContain("edit-fingerprint-opened-claimed");
    expect(ackFingerprintSummary(c)).toContain("指纹源数据保留不删");
    expect(ackFingerprintSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.fingerprint_source_retained_required = false;
    expect(validateAckFingerprintClaim(k).defects)
      .toContain("fingerprint-source-retained-required-denied");
    const l = clone(); l.auto_fingerprint_delete_opened = true;
    expect(validateAckFingerprintClaim(l).defects)
      .toContain("auto-fingerprint-delete-opened-claimed");
    expect(ackFingerprintSummary(c)).toContain("指纹须逐文件比对哈希");
    expect(ackFingerprintSummary(c)).toContain("算法须钉死");
    expect(ackFingerprintSummary(c)).toContain("不符须阻断不放行");
    expect(ackFingerprintSummary(c)).toContain("不许跳过校验");
    expect(ackFingerprintSummary(c)).toContain("指纹须连续不断");
    expect(ackFingerprintSummary(c)).toContain("顺序不可乱·首项须钉锚点·每项须引用前项哈希·断指纹须阻断");
    expect(ackFingerprintSummary(c)).toContain("缺口不许忽略放行");
    expect(ackFingerprintSummary(c)).toContain("不许改指纹");
    expect(ackFingerprintSummary(c)).toContain("错指纹不许忽略放行");
    expect(ackFingerprintSummary(c)).toContain("首项须钉锚点");
    expect(ackFingerprintSummary(c)).toContain("每项须引用前项哈希");
    expect(ackFingerprintSummary(c)).toContain("断指纹须阻断");
    expect(ackFingerprintSummary(c)).toContain("不自动改指纹");
    const m = clone(); m.fingerprint_hash_required = false;
    expect(validateAckFingerprintClaim(m).defects)
      .toContain("fingerprint-hash-required-denied");
    const n = clone(); n.fingerprint_count_match_required = false;
    expect(validateAckFingerprintClaim(n).defects)
      .toContain("fingerprint-count-match-required-denied");
    const o = clone(); o.fingerprint_mismatch_ignored_opened = true;
    expect(validateAckFingerprintClaim(o).defects)
      .toContain("fingerprint-mismatch-ignored-opened-claimed");
    const q = clone(); q.fingerprint_compare_required = false;
    expect(validateAckFingerprintClaim(q).defects)
      .toContain("fingerprint-compare-required-denied");
    const r2 = clone(); r2.fingerprint_mismatch_blocks_required = false;
    expect(validateAckFingerprintClaim(r2).defects)
      .toContain("fingerprint-mismatch-blocks-required-denied");
    const s2 = clone(); s2.fingerprint_algorithm_pinned_required = false;
    expect(validateAckFingerprintClaim(s2).defects)
      .toContain("fingerprint-algorithm-pinned-required-denied");
    const t = clone(); t.fingerprint_skip_opened = true;
    expect(validateAckFingerprintClaim(t).defects)
      .toContain("fingerprint-skip-opened-claimed");
    const u = clone(); u.fingerprint_continuous_required = false;
    expect(validateAckFingerprintClaim(u).defects)
      .toContain("fingerprint-continuous-required-denied");
    const v = clone(); v.fingerprint_order_required = false;
    expect(validateAckFingerprintClaim(v).defects)
      .toContain("fingerprint-order-required-denied");
    const w = clone(); w.fingerprint_gap_ignored_opened = true;
    expect(validateAckFingerprintClaim(w).defects)
      .toContain("fingerprint-gap-ignored-opened-claimed");
    const x = clone(); x.fingerprint_refingerprint_opened = true;
    expect(validateAckFingerprintClaim(x).defects)
      .toContain("fingerprint-refingerprint-opened-claimed");
    const y = clone(); y.fingerprint_fork_ignored_opened = true;
    expect(validateAckFingerprintClaim(y).defects)
      .toContain("fingerprint-fork-ignored-opened-claimed");
    const z1 = clone(); z1.fingerprint_anchor_required = false;
    expect(validateAckFingerprintClaim(z1).defects)
      .toContain("fingerprint-anchor-required-denied");
    const z2 = clone(); z2.fingerprint_prev_hash_required = false;
    expect(validateAckFingerprintClaim(z2).defects)
      .toContain("fingerprint-prev-hash-required-denied");
    const z3 = clone(); z3.fingerprint_break_blocks_required = false;
    expect(validateAckFingerprintClaim(z3).defects)
      .toContain("fingerprint-break-blocks-required-denied");
    const z4 = clone(); z4.auto_fingerprint_opened = true;
    expect(validateAckFingerprintClaim(z4).defects)
      .toContain("auto-fingerprint-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckFingerprint({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckFingerprint({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckFingerprint({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckFingerprint({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});

describe("cockpit-ack-fingerprint-core key pins", () => {
  it("key stability pins denied/opened rejected", () => {
    for (const k of ["fingerprint_unique_required",
      "fingerprint_range_required", "fingerprint_no_duplicate_required",
      "fingerprint_monotonic_required", "fingerprint_no_gap_required",
      "fingerprint_no_dangling_required",
      "fingerprint_points_to_source_required", "fingerprint_value_not_shown_required",
      "fingerprint_recompute_required",
      "fingerprint_no_reuse_after_revoke_required"]) {
      const c = clone(); c[k] = false;
      expect(validateAckFingerprintClaim(c).ok).toBe(false);
    }
    for (const k of ["fingerprint_queue_jump_opened",
      "fingerprint_random_opened", "fingerprint_reverse_opened",
      "auto_refingerprint_opened", "silent_refingerprint_opened",
      "fingerprint_dangling_ignored_opened", "fingerprint_value_export_opened",
      "fingerprint_collision_ignored_opened", "fingerprint_reuse_after_revoke_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateAckFingerprintClaim(c).ok).toBe(false);
    }
    const a = clone(); a.fingerprint_base = 0;
    expect(validateAckFingerprintClaim(a).defects)
      .toContain("fingerprint-start-not-one");
    const b = clone(); b.fingerprint_stride = 2;
    expect(validateAckFingerprintClaim(b).defects)
      .toContain("fingerprint-stride-not-one");
    const d = clone(); d.fingerprint_base = "1";
    expect(validateAckFingerprintClaim(d).ok).toBe(false);
    expect(ackFingerprintSummary(clone())).toContain("指纹须唯一");
    expect(ackFingerprintSummary(clone())).toContain("不许跳指纹");
    expect(ackFingerprintSummary(clone())).toContain("指纹不许悬空");
    expect(ackFingerprintSummary(clone())).toContain("指纹须指向原记录");
    expect(ackFingerprintSummary(clone())).toContain("指纹算法须钉死·须重算比对·指纹值不显");
    expect(ackFingerprintSummary(clone())).toContain("撤销后不复用");
    expect(ackFingerprintSummary(clone())).toContain("碰撞不许忽略放行·不许跳过核对");
  });
});
