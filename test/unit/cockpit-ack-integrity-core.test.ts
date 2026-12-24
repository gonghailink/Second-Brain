import { describe, expect, it } from "vitest";
import {
  currentAckIntegrityClaim,
  planCockpitAckIntegrity,
  ackIntegrityEnabledPct,
  ackIntegrityLayout,
  ackIntegritySummary,
  validateAckIntegrityClaim,
} from "../../src/lib/cockpit-ack-integrity-core";

const clone = () => structuredClone(currentAckIntegrityClaim()) as any;

describe("cockpit-ack-integrity-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckIntegrityClaim();
    expect(validateAckIntegrityClaim(c).ok).toBe(true);
    expect(ackIntegrityLayout(c)).toEqual([["overview"]]);
    expect(ackIntegrityEnabledPct(c)).toBeNull();
    expect(ackIntegritySummary(c)).toContain("暂无完整性记录");
    expect(ackIntegritySummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckIntegrityClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckIntegrityClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckIntegrityClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckIntegrityClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckIntegrityClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckIntegrityClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckIntegrityClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckIntegrityClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckIntegrityClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckIntegrityClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckIntegrityClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.integrity_count = 1;
    c.system_integrity_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckIntegrityClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.integrity_active = true;
    expect(validateAckIntegrityClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.integrity_count = 9; c.system_integrity_count = 0;
    c.team_integrity_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckIntegrityClaim(c);
    expect(v.defects).toContain("integrity-counts-mismatch");
    expect(v.defects).toContain("integrity-kind-counts-mismatch");
    const m = clone(); m.retained_integrity_count = 1;
    expect(validateAckIntegrityClaim(m).defects)
      .toContain("verified-integrity-exceeds-integrity");
    const d = clone(); d.max_integrity = 0;
    expect(validateAckIntegrityClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckIntegrityClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckIntegrityClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_integrity_opened", "export_integrity_opened", "delete_integrity_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "integrity_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckIntegrityClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "integrity_trail_required", "integrity_immutable", "commander_notification_required", "commander_ack_required", "integrity_reference_required", "integrity_required", "remind_before_escalation_required", "integrity_append_only_required", "integrity_pagination_required", "integrity_masked_preview_only", "integrity_retention_guardrail_required", "integrity_source_retained_required", "integrity_hash_required", "integrity_count_match_required", "integrity_compare_required", "integrity_mismatch_blocks_required", "integrity_algorithm_pinned_required", "integrity_full_scan_required", "integrity_chain_continuous_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckIntegrityClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckIntegrityClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckIntegrityClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckIntegrityClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckIntegrityClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckIntegrityClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckIntegrityClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckIntegrityClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckIntegrityClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckIntegrityClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckIntegrityClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckIntegrityClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckIntegrityClaim(f).defects)
      .toContain("integrity-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckIntegrityClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckIntegrityClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackIntegrityLayout(c)).toEqual([]);
    expect(ackIntegritySummary(c)).toBe("");
    const d = clone(); d.show_integrity = false;
    expect(ackIntegrityLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckIntegrityClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckIntegrityClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckIntegrityClaim(e).ok).toBe(false);
    expect(ackIntegritySummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackIntegritySummary(c)).toContain("完整性只追加不改删");
    expect(ackIntegritySummary(c)).toContain("完整性分页查看");
    expect(ackIntegritySummary(c)).toContain("仅掩码预览");
    expect(ackIntegritySummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.integrity_append_only_required = false;
    expect(validateAckIntegrityClaim(f).defects)
      .toContain("integrity-append-only-required-denied");
    const g = clone(); g.integrity_pagination_required = false;
    expect(validateAckIntegrityClaim(g).defects)
      .toContain("integrity-pagination-required-denied");
    const h = clone(); h.integrity_masked_preview_only = false;
    expect(validateAckIntegrityClaim(h).defects)
      .toContain("integrity-masked-preview-only-denied");
    const i = clone(); i.integrity_retention_guardrail_required = false;
    expect(validateAckIntegrityClaim(i).defects)
      .toContain("integrity-retention-guardrail-required-denied");
    const j = clone(); j.edit_integrity_opened = true;
    expect(validateAckIntegrityClaim(j).defects)
      .toContain("edit-integrity-opened-claimed");
    expect(ackIntegritySummary(c)).toContain("完整性源数据保留不删");
    expect(ackIntegritySummary(c)).toContain("到期不自动删除");
    const k = clone(); k.integrity_source_retained_required = false;
    expect(validateAckIntegrityClaim(k).defects)
      .toContain("integrity-source-retained-required-denied");
    const l = clone(); l.auto_integrity_delete_opened = true;
    expect(validateAckIntegrityClaim(l).defects)
      .toContain("auto-integrity-delete-opened-claimed");
    expect(ackIntegritySummary(c)).toContain("完整性须逐文件比对哈希");
    expect(ackIntegritySummary(c)).toContain("算法须钉死");
    expect(ackIntegritySummary(c)).toContain("不符须阻断不放行");
    expect(ackIntegritySummary(c)).toContain("不许跳过校验");
    expect(ackIntegritySummary(c)).toContain("完整性须全量扫描");
    expect(ackIntegritySummary(c)).toContain("链条须连续不断");
    expect(ackIntegritySummary(c)).toContain("缺口不许忽略放行");
    const m = clone(); m.integrity_hash_required = false;
    expect(validateAckIntegrityClaim(m).defects)
      .toContain("integrity-hash-required-denied");
    const n = clone(); n.integrity_count_match_required = false;
    expect(validateAckIntegrityClaim(n).defects)
      .toContain("integrity-count-match-required-denied");
    const o = clone(); o.integrity_mismatch_ignored_opened = true;
    expect(validateAckIntegrityClaim(o).defects)
      .toContain("integrity-mismatch-ignored-opened-claimed");
    const q = clone(); q.integrity_compare_required = false;
    expect(validateAckIntegrityClaim(q).defects)
      .toContain("integrity-compare-required-denied");
    const r2 = clone(); r2.integrity_mismatch_blocks_required = false;
    expect(validateAckIntegrityClaim(r2).defects)
      .toContain("integrity-mismatch-blocks-required-denied");
    const s2 = clone(); s2.integrity_algorithm_pinned_required = false;
    expect(validateAckIntegrityClaim(s2).defects)
      .toContain("integrity-algorithm-pinned-required-denied");
    const t = clone(); t.integrity_skip_opened = true;
    expect(validateAckIntegrityClaim(t).defects)
      .toContain("integrity-skip-opened-claimed");
    const u = clone(); u.integrity_full_scan_required = false;
    expect(validateAckIntegrityClaim(u).defects)
      .toContain("integrity-full-scan-required-denied");
    const v = clone(); v.integrity_chain_continuous_required = false;
    expect(validateAckIntegrityClaim(v).defects)
      .toContain("integrity-chain-continuous-required-denied");
    const w = clone(); w.integrity_gap_ignored_opened = true;
    expect(validateAckIntegrityClaim(w).defects)
      .toContain("integrity-gap-ignored-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckIntegrity({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckIntegrity({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckIntegrity({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckIntegrity({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
