import { describe, expect, it } from "vitest";
import {
  currentAckKeyClaim,
  planCockpitAckKey,
  ackKeyEnabledPct,
  ackKeyLayout,
  ackKeySummary,
  validateAckKeyClaim,
} from "../../src/lib/cockpit-ack-key-core";

const clone = () => structuredClone(currentAckKeyClaim()) as any;

describe("cockpit-ack-key-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckKeyClaim();
    expect(validateAckKeyClaim(c).ok).toBe(true);
    expect(ackKeyLayout(c)).toEqual([["overview"]]);
    expect(ackKeyEnabledPct(c)).toBeNull();
    expect(ackKeySummary(c)).toContain("暂无键记录");
    expect(ackKeySummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckKeyClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckKeyClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckKeyClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckKeyClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckKeyClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckKeyClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckKeyClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckKeyClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckKeyClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckKeyClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckKeyClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.key_count = 1;
    c.system_key_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckKeyClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.key_active = true;
    expect(validateAckKeyClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.key_count = 9; c.system_key_count = 0;
    c.team_key_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckKeyClaim(c);
    expect(v.defects).toContain("key-counts-mismatch");
    expect(v.defects).toContain("key-kind-counts-mismatch");
    const m = clone(); m.retained_key_count = 1;
    expect(validateAckKeyClaim(m).defects)
      .toContain("verified-key-exceeds-key");
    const d = clone(); d.max_key = 0;
    expect(validateAckKeyClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckKeyClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckKeyClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_key_opened", "export_key_opened", "delete_key_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "key_opened", "key_rekey_opened", "key_fork_ignored_opened", "auto_key_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckKeyClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "key_trail_required", "key_immutable", "commander_notification_required", "commander_ack_required", "key_reference_required", "key_required", "remind_before_escalation_required", "key_append_only_required", "key_pagination_required", "key_masked_preview_only", "key_retention_guardrail_required", "key_source_retained_required", "key_hash_required", "key_count_match_required", "key_compare_required", "key_mismatch_blocks_required", "key_algorithm_pinned_required", "key_continuous_required", "key_order_required", "key_anchor_required", "key_prev_hash_required", "key_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckKeyClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckKeyClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckKeyClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckKeyClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckKeyClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckKeyClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckKeyClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckKeyClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckKeyClaim(entry).ok).toBe(false);
  });

  it("section key/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckKeyClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckKeyClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckKeyClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckKeyClaim(f).defects)
      .toContain("key-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckKeyClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckKeyClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackKeyLayout(c)).toEqual([]);
    expect(ackKeySummary(c)).toBe("");
    const d = clone(); d.show_key = false;
    expect(ackKeyLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckKeyClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckKeyClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckKeyClaim(e).ok).toBe(false);
    expect(ackKeySummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackKeySummary(c)).toContain("键只追加不改删");
    expect(ackKeySummary(c)).toContain("键分页查看");
    expect(ackKeySummary(c)).toContain("仅掩码预览");
    expect(ackKeySummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.key_append_only_required = false;
    expect(validateAckKeyClaim(f).defects)
      .toContain("key-append-only-required-denied");
    const g = clone(); g.key_pagination_required = false;
    expect(validateAckKeyClaim(g).defects)
      .toContain("key-pagination-required-denied");
    const h = clone(); h.key_masked_preview_only = false;
    expect(validateAckKeyClaim(h).defects)
      .toContain("key-masked-preview-only-denied");
    const i = clone(); i.key_retention_guardrail_required = false;
    expect(validateAckKeyClaim(i).defects)
      .toContain("key-retention-guardrail-required-denied");
    const j = clone(); j.edit_key_opened = true;
    expect(validateAckKeyClaim(j).defects)
      .toContain("edit-key-opened-claimed");
    expect(ackKeySummary(c)).toContain("键源数据保留不删");
    expect(ackKeySummary(c)).toContain("到期不自动删除");
    const k = clone(); k.key_source_retained_required = false;
    expect(validateAckKeyClaim(k).defects)
      .toContain("key-source-retained-required-denied");
    const l = clone(); l.auto_key_delete_opened = true;
    expect(validateAckKeyClaim(l).defects)
      .toContain("auto-key-delete-opened-claimed");
    expect(ackKeySummary(c)).toContain("键须逐文件比对哈希");
    expect(ackKeySummary(c)).toContain("算法须钉死");
    expect(ackKeySummary(c)).toContain("不符须阻断不放行");
    expect(ackKeySummary(c)).toContain("不许跳过校验");
    expect(ackKeySummary(c)).toContain("键须连续不断");
    expect(ackKeySummary(c)).toContain("顺序不可乱·首项须钉锚点·每项须引用前项哈希·断键须阻断");
    expect(ackKeySummary(c)).toContain("缺口不许忽略放行");
    expect(ackKeySummary(c)).toContain("不许改键");
    expect(ackKeySummary(c)).toContain("错键不许忽略放行");
    expect(ackKeySummary(c)).toContain("首项须钉锚点");
    expect(ackKeySummary(c)).toContain("每项须引用前项哈希");
    expect(ackKeySummary(c)).toContain("断键须阻断");
    expect(ackKeySummary(c)).toContain("不自动改键");
    const m = clone(); m.key_hash_required = false;
    expect(validateAckKeyClaim(m).defects)
      .toContain("key-hash-required-denied");
    const n = clone(); n.key_count_match_required = false;
    expect(validateAckKeyClaim(n).defects)
      .toContain("key-count-match-required-denied");
    const o = clone(); o.key_mismatch_ignored_opened = true;
    expect(validateAckKeyClaim(o).defects)
      .toContain("key-mismatch-ignored-opened-claimed");
    const q = clone(); q.key_compare_required = false;
    expect(validateAckKeyClaim(q).defects)
      .toContain("key-compare-required-denied");
    const r2 = clone(); r2.key_mismatch_blocks_required = false;
    expect(validateAckKeyClaim(r2).defects)
      .toContain("key-mismatch-blocks-required-denied");
    const s2 = clone(); s2.key_algorithm_pinned_required = false;
    expect(validateAckKeyClaim(s2).defects)
      .toContain("key-algorithm-pinned-required-denied");
    const t = clone(); t.key_skip_opened = true;
    expect(validateAckKeyClaim(t).defects)
      .toContain("key-skip-opened-claimed");
    const u = clone(); u.key_continuous_required = false;
    expect(validateAckKeyClaim(u).defects)
      .toContain("key-continuous-required-denied");
    const v = clone(); v.key_order_required = false;
    expect(validateAckKeyClaim(v).defects)
      .toContain("key-order-required-denied");
    const w = clone(); w.key_gap_ignored_opened = true;
    expect(validateAckKeyClaim(w).defects)
      .toContain("key-gap-ignored-opened-claimed");
    const x = clone(); x.key_rekey_opened = true;
    expect(validateAckKeyClaim(x).defects)
      .toContain("key-rekey-opened-claimed");
    const y = clone(); y.key_fork_ignored_opened = true;
    expect(validateAckKeyClaim(y).defects)
      .toContain("key-fork-ignored-opened-claimed");
    const z1 = clone(); z1.key_anchor_required = false;
    expect(validateAckKeyClaim(z1).defects)
      .toContain("key-anchor-required-denied");
    const z2 = clone(); z2.key_prev_hash_required = false;
    expect(validateAckKeyClaim(z2).defects)
      .toContain("key-prev-hash-required-denied");
    const z3 = clone(); z3.key_break_blocks_required = false;
    expect(validateAckKeyClaim(z3).defects)
      .toContain("key-break-blocks-required-denied");
    const z4 = clone(); z4.auto_key_opened = true;
    expect(validateAckKeyClaim(z4).defects)
      .toContain("auto-key-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckKey({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckKey({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckKey({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckKey({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});

describe("cockpit-ack-key-core key pins", () => {
  it("key stability pins denied/opened rejected", () => {
    for (const k of ["key_unique_required",
      "key_range_required", "key_no_duplicate_required",
      "key_monotonic_required", "key_no_gap_required",
      "key_no_dangling_required",
      "key_points_to_source_required", "key_value_not_shown_required",
      "key_value_not_stored_required",
      "key_no_reuse_after_revoke_required"]) {
      const c = clone(); c[k] = false;
      expect(validateAckKeyClaim(c).ok).toBe(false);
    }
    for (const k of ["key_queue_jump_opened",
      "key_random_opened", "key_reverse_opened",
      "auto_rekey_opened", "silent_rekey_opened",
      "key_dangling_ignored_opened", "key_value_export_opened",
      "key_shared_opened", "key_reuse_after_revoke_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateAckKeyClaim(c).ok).toBe(false);
    }
    const a = clone(); a.key_base = 0;
    expect(validateAckKeyClaim(a).defects)
      .toContain("key-start-not-one");
    const b = clone(); b.key_stride = 2;
    expect(validateAckKeyClaim(b).defects)
      .toContain("key-stride-not-one");
    const d = clone(); d.key_base = "1";
    expect(validateAckKeyClaim(d).ok).toBe(false);
    expect(ackKeySummary(clone())).toContain("键须唯一");
    expect(ackKeySummary(clone())).toContain("不许跳键");
    expect(ackKeySummary(clone())).toContain("键不许悬空");
    expect(ackKeySummary(clone())).toContain("键须指向原记录");
    expect(ackKeySummary(clone())).toContain("键值不存不显仅指纹掩码");
    expect(ackKeySummary(clone())).toContain("撤销后不复用");
    expect(ackKeySummary(clone())).toContain("不共享不导出键值");
  });
});
