import { describe, expect, it } from "vitest";
import {
  currentAckDigestClaim,
  planCockpitAckDigest,
  ackDigestEnabledPct,
  ackDigestLayout,
  ackDigestSummary,
  validateAckDigestClaim,
} from "../../src/lib/cockpit-ack-digest-core";

const clone = () => structuredClone(currentAckDigestClaim()) as any;

describe("cockpit-ack-digest-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckDigestClaim();
    expect(validateAckDigestClaim(c).ok).toBe(true);
    expect(ackDigestLayout(c)).toEqual([["overview"]]);
    expect(ackDigestEnabledPct(c)).toBeNull();
    expect(ackDigestSummary(c)).toContain("暂无摘要记录");
    expect(ackDigestSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckDigestClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckDigestClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckDigestClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckDigestClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckDigestClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckDigestClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckDigestClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckDigestClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckDigestClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckDigestClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckDigestClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.digest_count = 1;
    c.system_digest_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckDigestClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.digest_active = true;
    expect(validateAckDigestClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.digest_count = 9; c.system_digest_count = 0;
    c.team_digest_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckDigestClaim(c);
    expect(v.defects).toContain("digest-counts-mismatch");
    expect(v.defects).toContain("digest-kind-counts-mismatch");
    const m = clone(); m.retained_digest_count = 1;
    expect(validateAckDigestClaim(m).defects)
      .toContain("verified-digest-exceeds-key");
    const d = clone(); d.max_digest = 0;
    expect(validateAckDigestClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckDigestClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckDigestClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_digest_opened", "export_digest_opened", "delete_digest_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "digest_opened", "digest_redigest_opened", "digest_fork_ignored_opened", "auto_digest_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckDigestClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "digest_trail_required", "digest_immutable", "commander_notification_required", "commander_ack_required", "digest_reference_required", "digest_required", "remind_before_escalation_required", "digest_append_only_required", "digest_pagination_required", "digest_masked_preview_only", "digest_retention_guardrail_required", "digest_source_retained_required", "digest_hash_required", "digest_count_match_required", "digest_compare_required", "digest_mismatch_blocks_required", "digest_algorithm_pinned_required", "digest_length_pinned_required", "digest_full_length_required", "digest_continuous_required", "digest_order_required", "digest_anchor_required", "digest_prev_hash_required", "digest_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckDigestClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckDigestClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckDigestClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_digest = 1;
    expect(validateAckDigestClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckDigestClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckDigestClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckDigestClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckDigestClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckDigestClaim(entry).ok).toBe(false);
  });

  it("section digest/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckDigestClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckDigestClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckDigestClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckDigestClaim(f).defects)
      .toContain("digest-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckDigestClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckDigestClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackDigestLayout(c)).toEqual([]);
    expect(ackDigestSummary(c)).toBe("");
    const d = clone(); d.show_digest = false;
    expect(ackDigestLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckDigestClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckDigestClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckDigestClaim(e).ok).toBe(false);
    expect(ackDigestSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackDigestSummary(c)).toContain("摘要只追加不改删");
    expect(ackDigestSummary(c)).toContain("摘要分页查看");
    expect(ackDigestSummary(c)).toContain("仅掩码预览");
    expect(ackDigestSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.digest_append_only_required = false;
    expect(validateAckDigestClaim(f).defects)
      .toContain("digest-append-only-required-denied");
    const g = clone(); g.digest_pagination_required = false;
    expect(validateAckDigestClaim(g).defects)
      .toContain("digest-pagination-required-denied");
    const h = clone(); h.digest_masked_preview_only = false;
    expect(validateAckDigestClaim(h).defects)
      .toContain("digest-masked-preview-only-denied");
    const i = clone(); i.digest_retention_guardrail_required = false;
    expect(validateAckDigestClaim(i).defects)
      .toContain("digest-retention-guardrail-required-denied");
    const j = clone(); j.edit_digest_opened = true;
    expect(validateAckDigestClaim(j).defects)
      .toContain("edit-digest-opened-claimed");
    expect(ackDigestSummary(c)).toContain("摘要源数据保留不删");
    expect(ackDigestSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.digest_source_retained_required = false;
    expect(validateAckDigestClaim(k).defects)
      .toContain("digest-source-retained-required-denied");
    const l = clone(); l.auto_digest_delete_opened = true;
    expect(validateAckDigestClaim(l).defects)
      .toContain("auto-digest-delete-opened-claimed");
    expect(ackDigestSummary(c)).toContain("摘要须逐文件比对哈希");
    expect(ackDigestSummary(c)).toContain("算法须钉死");
    expect(ackDigestSummary(c)).toContain("不符须阻断不放行");
    expect(ackDigestSummary(c)).toContain("不许跳过校验");
    expect(ackDigestSummary(c)).toContain("摘要须连续不断");
    expect(ackDigestSummary(c)).toContain("顺序不可乱·首项须钉锚点·每项须引用前项哈希·断摘要须阻断");
    expect(ackDigestSummary(c)).toContain("缺口不许忽略放行");
    expect(ackDigestSummary(c)).toContain("不许改摘要");
    expect(ackDigestSummary(c)).toContain("错摘要不许忽略放行");
    expect(ackDigestSummary(c)).toContain("首项须钉锚点");
    expect(ackDigestSummary(c)).toContain("每项须引用前项哈希");
    expect(ackDigestSummary(c)).toContain("断摘要须阻断");
    expect(ackDigestSummary(c)).toContain("不自动改摘要");
    const m = clone(); m.digest_hash_required = false;
    expect(validateAckDigestClaim(m).defects)
      .toContain("digest-hash-required-denied");
    const n = clone(); n.digest_count_match_required = false;
    expect(validateAckDigestClaim(n).defects)
      .toContain("digest-count-match-required-denied");
    const o = clone(); o.digest_mismatch_ignored_opened = true;
    expect(validateAckDigestClaim(o).defects)
      .toContain("digest-mismatch-ignored-opened-claimed");
    const q = clone(); q.digest_compare_required = false;
    expect(validateAckDigestClaim(q).defects)
      .toContain("digest-compare-required-denied");
    const r2 = clone(); r2.digest_mismatch_blocks_required = false;
    expect(validateAckDigestClaim(r2).defects)
      .toContain("digest-mismatch-blocks-required-denied");
    const s2 = clone(); s2.digest_algorithm_pinned_required = false;
    expect(validateAckDigestClaim(s2).defects)
      .toContain("digest-algorithm-pinned-required-denied");
    const s3 = clone(); s3.digest_length_pinned_required = false;
    expect(validateAckDigestClaim(s3).defects)
      .toContain("digest-length-pinned-required-denied");
    const s4 = clone(); s4.digest_full_length_required = false;
    expect(validateAckDigestClaim(s4).defects)
      .toContain("digest-full-length-required-denied");
    const s5 = clone(); s5.digest_truncated_opened = true;
    expect(validateAckDigestClaim(s5).defects)
      .toContain("digest-truncated-opened-claimed");
    const t = clone(); t.digest_skip_opened = true;
    expect(validateAckDigestClaim(t).defects)
      .toContain("digest-skip-opened-claimed");
    const u = clone(); u.digest_continuous_required = false;
    expect(validateAckDigestClaim(u).defects)
      .toContain("digest-continuous-required-denied");
    const v = clone(); v.digest_order_required = false;
    expect(validateAckDigestClaim(v).defects)
      .toContain("digest-order-required-denied");
    const w = clone(); w.digest_gap_ignored_opened = true;
    expect(validateAckDigestClaim(w).defects)
      .toContain("digest-gap-ignored-opened-claimed");
    const x = clone(); x.digest_redigest_opened = true;
    expect(validateAckDigestClaim(x).defects)
      .toContain("digest-redigest-opened-claimed");
    const y = clone(); y.digest_fork_ignored_opened = true;
    expect(validateAckDigestClaim(y).defects)
      .toContain("digest-fork-ignored-opened-claimed");
    const z1 = clone(); z1.digest_anchor_required = false;
    expect(validateAckDigestClaim(z1).defects)
      .toContain("digest-anchor-required-denied");
    const z2 = clone(); z2.digest_prev_hash_required = false;
    expect(validateAckDigestClaim(z2).defects)
      .toContain("digest-prev-hash-required-denied");
    const z3 = clone(); z3.digest_break_blocks_required = false;
    expect(validateAckDigestClaim(z3).defects)
      .toContain("digest-break-blocks-required-denied");
    const z4 = clone(); z4.auto_digest_opened = true;
    expect(validateAckDigestClaim(z4).defects)
      .toContain("auto-digest-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckDigest({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckDigest({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckDigest({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckDigest({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});

describe("cockpit-ack-digest-core key pins", () => {
  it("key stability pins denied/opened rejected", () => {
    for (const k of ["digest_unique_required",
      "digest_range_required", "digest_no_duplicate_required",
      "digest_monotonic_required", "digest_no_gap_required",
      "digest_no_dangling_required",
      "digest_points_to_source_required", "digest_value_not_shown_required",
      "digest_recompute_required",
      "digest_no_reuse_after_revoke_required"]) {
      const c = clone(); c[k] = false;
      expect(validateAckDigestClaim(c).ok).toBe(false);
    }
    for (const k of ["digest_queue_jump_opened",
      "digest_random_opened", "digest_reverse_opened",
      "auto_redigest_opened", "silent_redigest_opened",
      "digest_dangling_ignored_opened", "digest_value_export_opened",
      "digest_collision_ignored_opened", "digest_truncated_opened", "digest_reuse_after_revoke_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateAckDigestClaim(c).ok).toBe(false);
    }
    const a = clone(); a.digest_base = 0;
    expect(validateAckDigestClaim(a).defects)
      .toContain("digest-start-not-one");
    const b = clone(); b.digest_stride = 2;
    expect(validateAckDigestClaim(b).defects)
      .toContain("digest-stride-not-one");
    const d = clone(); d.digest_base = "1";
    expect(validateAckDigestClaim(d).ok).toBe(false);
    expect(ackDigestSummary(clone())).toContain("摘要须唯一");
    expect(ackDigestSummary(clone())).toContain("不许跳摘要");
    expect(ackDigestSummary(clone())).toContain("摘要不许悬空");
    expect(ackDigestSummary(clone())).toContain("摘要须指向原记录");
    expect(ackDigestSummary(clone())).toContain("摘要算法须钉死·摘要长度须钉死·须全长比对不许截断·须重算比对·摘要值不显");
    expect(ackDigestSummary(clone())).toContain("撤销后不复用");
    expect(ackDigestSummary(clone())).toContain("碰撞不许忽略放行·不许跳过核对");
  });
});
