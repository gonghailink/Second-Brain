import { describe, expect, it } from "vitest";
import {
  currentAckHashClaim,
  planCockpitAckHash,
  ackHashEnabledPct,
  ackHashLayout,
  ackHashSummary,
  validateAckHashClaim,
} from "../../src/lib/cockpit-ack-hash-core";

const clone = () => structuredClone(currentAckHashClaim()) as any;

describe("cockpit-ack-hash-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckHashClaim();
    expect(validateAckHashClaim(c).ok).toBe(true);
    expect(ackHashLayout(c)).toEqual([["overview"]]);
    expect(ackHashEnabledPct(c)).toBeNull();
    expect(ackHashSummary(c)).toContain("暂无哈希记录");
    expect(ackHashSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckHashClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckHashClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckHashClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckHashClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckHashClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckHashClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckHashClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckHashClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckHashClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckHashClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckHashClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.hash_count = 1;
    c.system_hash_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckHashClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.hash_active = true;
    expect(validateAckHashClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.hash_count = 9; c.system_hash_count = 0;
    c.team_hash_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckHashClaim(c);
    expect(v.defects).toContain("hash-counts-mismatch");
    expect(v.defects).toContain("hash-kind-counts-mismatch");
    const m = clone(); m.retained_hash_count = 1;
    expect(validateAckHashClaim(m).defects)
      .toContain("verified-hash-exceeds-key");
    const d = clone(); d.max_hash = 0;
    expect(validateAckHashClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckHashClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckHashClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_hash_opened", "export_hash_opened", "delete_hash_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "hash_opened", "hash_rehash_opened", "hash_fork_ignored_opened", "auto_hash_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckHashClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "hash_trail_required", "hash_immutable", "commander_notification_required", "commander_ack_required", "hash_reference_required", "hash_required", "remind_before_escalation_required", "hash_append_only_required", "hash_pagination_required", "hash_masked_preview_only", "hash_retention_guardrail_required", "hash_source_retained_required", "hash_check_required", "hash_count_match_required", "hash_compare_required", "hash_mismatch_blocks_required", "hash_algorithm_pinned_required", "hash_length_pinned_required", "hash_full_length_required", "hash_continuous_required", "hash_order_required", "hash_anchor_required", "hash_prev_hash_required", "hash_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckHashClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckHashClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckHashClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_hash = 1;
    expect(validateAckHashClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckHashClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckHashClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckHashClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckHashClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckHashClaim(entry).ok).toBe(false);
  });

  it("section hash/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckHashClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckHashClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckHashClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckHashClaim(f).defects)
      .toContain("hash-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckHashClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckHashClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackHashLayout(c)).toEqual([]);
    expect(ackHashSummary(c)).toBe("");
    const d = clone(); d.show_hash = false;
    expect(ackHashLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckHashClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckHashClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckHashClaim(e).ok).toBe(false);
    expect(ackHashSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackHashSummary(c)).toContain("哈希只追加不改删");
    expect(ackHashSummary(c)).toContain("哈希分页查看");
    expect(ackHashSummary(c)).toContain("仅掩码预览");
    expect(ackHashSummary(c)).toContain("保留护栏防误删对账证据");
    expect(ackHashSummary(c)).toContain("输入须规范化");
    expect(ackHashSummary(c)).toContain("哈希不是凭证不能单独鉴权");
    expect(ackHashSummary(c)).toContain("不许冒充凭证");
    const f = clone(); f.hash_append_only_required = false;
    expect(validateAckHashClaim(f).defects)
      .toContain("hash-append-only-required-denied");
    const g = clone(); g.hash_pagination_required = false;
    expect(validateAckHashClaim(g).defects)
      .toContain("hash-pagination-required-denied");
    const h = clone(); h.hash_masked_preview_only = false;
    expect(validateAckHashClaim(h).defects)
      .toContain("hash-masked-preview-only-denied");
    const i = clone(); i.hash_retention_guardrail_required = false;
    expect(validateAckHashClaim(i).defects)
      .toContain("hash-retention-guardrail-required-denied");
    const j = clone(); j.edit_hash_opened = true;
    expect(validateAckHashClaim(j).defects)
      .toContain("edit-hash-opened-claimed");
    expect(ackHashSummary(c)).toContain("哈希源数据保留不删");
    expect(ackHashSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.hash_source_retained_required = false;
    expect(validateAckHashClaim(k).defects)
      .toContain("hash-source-retained-required-denied");
    const l = clone(); l.auto_hash_delete_opened = true;
    expect(validateAckHashClaim(l).defects)
      .toContain("auto-hash-delete-opened-claimed");
    expect(ackHashSummary(c)).toContain("哈希须逐文件比对哈希");
    expect(ackHashSummary(c)).toContain("算法须钉死");
    expect(ackHashSummary(c)).toContain("不符须阻断不放行");
    expect(ackHashSummary(c)).toContain("不许跳过校验");
    expect(ackHashSummary(c)).toContain("哈希须连续不断");
    expect(ackHashSummary(c)).toContain("顺序不可乱·首项须钉锚点·每项须引用前项哈希·断哈希须阻断");
    expect(ackHashSummary(c)).toContain("缺口不许忽略放行");
    expect(ackHashSummary(c)).toContain("不许改哈希");
    expect(ackHashSummary(c)).toContain("错哈希不许忽略放行");
    expect(ackHashSummary(c)).toContain("首项须钉锚点");
    expect(ackHashSummary(c)).toContain("每项须引用前项哈希");
    expect(ackHashSummary(c)).toContain("断哈希须阻断");
    expect(ackHashSummary(c)).toContain("不自动改哈希");
    const m = clone(); m.hash_check_required = false;
    expect(validateAckHashClaim(m).defects)
      .toContain("hash-check-required-denied");
    const n = clone(); n.hash_count_match_required = false;
    expect(validateAckHashClaim(n).defects)
      .toContain("hash-count-match-required-denied");
    const o = clone(); o.hash_mismatch_ignored_opened = true;
    expect(validateAckHashClaim(o).defects)
      .toContain("hash-mismatch-ignored-opened-claimed");
    const q = clone(); q.hash_compare_required = false;
    expect(validateAckHashClaim(q).defects)
      .toContain("hash-compare-required-denied");
    const r2 = clone(); r2.hash_mismatch_blocks_required = false;
    expect(validateAckHashClaim(r2).defects)
      .toContain("hash-mismatch-blocks-required-denied");
    const s2 = clone(); s2.hash_algorithm_pinned_required = false;
    expect(validateAckHashClaim(s2).defects)
      .toContain("hash-algorithm-pinned-required-denied");
    const s3 = clone(); s3.hash_length_pinned_required = false;
    expect(validateAckHashClaim(s3).defects)
      .toContain("hash-length-pinned-required-denied");
    const s4 = clone(); s4.hash_full_length_required = false;
    expect(validateAckHashClaim(s4).defects)
      .toContain("hash-full-length-required-denied");
    const s5 = clone(); s5.hash_truncated_opened = true;
    expect(validateAckHashClaim(s5).defects)
      .toContain("hash-truncated-opened-claimed");
    const t = clone(); t.hash_skip_opened = true;
    expect(validateAckHashClaim(t).defects)
      .toContain("hash-skip-opened-claimed");
    const u = clone(); u.hash_continuous_required = false;
    expect(validateAckHashClaim(u).defects)
      .toContain("hash-continuous-required-denied");
    const v = clone(); v.hash_order_required = false;
    expect(validateAckHashClaim(v).defects)
      .toContain("hash-order-required-denied");
    const w = clone(); w.hash_gap_ignored_opened = true;
    expect(validateAckHashClaim(w).defects)
      .toContain("hash-gap-ignored-opened-claimed");
    const x = clone(); x.hash_rehash_opened = true;
    expect(validateAckHashClaim(x).defects)
      .toContain("hash-rehash-opened-claimed");
    const y = clone(); y.hash_fork_ignored_opened = true;
    expect(validateAckHashClaim(y).defects)
      .toContain("hash-fork-ignored-opened-claimed");
    const z1 = clone(); z1.hash_anchor_required = false;
    expect(validateAckHashClaim(z1).defects)
      .toContain("hash-anchor-required-denied");
    const z2 = clone(); z2.hash_prev_hash_required = false;
    expect(validateAckHashClaim(z2).defects)
      .toContain("hash-prev-hash-required-denied");
    const z3 = clone(); z3.hash_break_blocks_required = false;
    expect(validateAckHashClaim(z3).defects)
      .toContain("hash-break-blocks-required-denied");
    const z4 = clone(); z4.auto_hash_opened = true;
    expect(validateAckHashClaim(z4).defects)
      .toContain("auto-hash-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckHash({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckHash({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckHash({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckHash({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});

describe("cockpit-ack-hash-core key pins", () => {
  it("key stability pins denied/opened rejected", () => {
    for (const k of ["hash_unique_required",
      "hash_range_required", "hash_no_duplicate_required",
      "hash_monotonic_required", "hash_no_gap_required",
      "hash_no_dangling_required",
      "hash_points_to_source_required", "hash_value_not_shown_required",
      "hash_recompute_required",
      "hash_no_reuse_after_revoke_required", "hash_input_canonical_required", "hash_not_credential_required"]) {
      const c = clone(); c[k] = false;
      expect(validateAckHashClaim(c).ok).toBe(false);
    }
    for (const k of ["hash_queue_jump_opened",
      "hash_random_opened", "hash_reverse_opened",
      "auto_rehash_opened", "silent_rehash_opened",
      "hash_dangling_ignored_opened", "hash_value_export_opened",
      "hash_collision_ignored_opened", "hash_truncated_opened", "hash_reuse_after_revoke_opened", "hash_as_credential_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateAckHashClaim(c).ok).toBe(false);
    }
    const a = clone(); a.hash_base = 0;
    expect(validateAckHashClaim(a).defects)
      .toContain("hash-start-not-one");
    const b = clone(); b.hash_stride = 2;
    expect(validateAckHashClaim(b).defects)
      .toContain("hash-stride-not-one");
    const d = clone(); d.hash_base = "1";
    expect(validateAckHashClaim(d).ok).toBe(false);
    expect(ackHashSummary(clone())).toContain("哈希须唯一");
    expect(ackHashSummary(clone())).toContain("不许跳哈希");
    expect(ackHashSummary(clone())).toContain("哈希不许悬空");
    expect(ackHashSummary(clone())).toContain("哈希须指向原记录");
    expect(ackHashSummary(clone())).toContain("哈希算法须钉死·哈希长度须钉死·须全长比对不许截断·须重算比对·哈希值不显");
    expect(ackHashSummary(clone())).toContain("撤销后不复用");
    expect(ackHashSummary(clone())).toContain("碰撞不许忽略放行·不许跳过核对");
  });
});
