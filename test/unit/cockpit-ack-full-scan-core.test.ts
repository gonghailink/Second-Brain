import { describe, expect, it } from "vitest";
import {
  currentAckFullScanClaim,
  planCockpitAckFullScan,
  ackFullScanEnabledPct,
  ackFullScanLayout,
  ackFullScanSummary,
  validateAckFullScanClaim,
} from "../../src/lib/cockpit-ack-full-scan-core";

const clone = () => structuredClone(currentAckFullScanClaim()) as any;

describe("cockpit-ack-full-scan-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckFullScanClaim();
    expect(validateAckFullScanClaim(c).ok).toBe(true);
    expect(ackFullScanLayout(c)).toEqual([["overview"]]);
    expect(ackFullScanEnabledPct(c)).toBeNull();
    expect(ackFullScanSummary(c)).toContain("暂无全量扫描记录");
    expect(ackFullScanSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckFullScanClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckFullScanClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckFullScanClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckFullScanClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckFullScanClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckFullScanClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckFullScanClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckFullScanClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckFullScanClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckFullScanClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckFullScanClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.full_scan_count = 1;
    c.system_full_scan_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckFullScanClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.full_scan_active = true;
    expect(validateAckFullScanClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.full_scan_count = 9; c.system_full_scan_count = 0;
    c.team_full_scan_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckFullScanClaim(c);
    expect(v.defects).toContain("full_scan-counts-mismatch");
    expect(v.defects).toContain("full_scan-kind-counts-mismatch");
    const m = clone(); m.retained_full_scan_count = 1;
    expect(validateAckFullScanClaim(m).defects)
      .toContain("verified-full_scan-exceeds-full_scan");
    const d = clone(); d.max_full_scan = 0;
    expect(validateAckFullScanClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckFullScanClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckFullScanClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_full_scan_opened", "export_full_scan_opened", "delete_full_scan_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "full_scan_opened", "full_scan_sampling_opened", "full_scan_incremental_only_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckFullScanClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "full_scan_trail_required", "full_scan_immutable", "commander_notification_required", "commander_ack_required", "full_scan_reference_required", "full_scan_required", "remind_before_escalation_required", "full_scan_append_only_required", "full_scan_pagination_required", "full_scan_masked_preview_only", "full_scan_retention_guardrail_required", "full_scan_source_retained_required", "full_scan_hash_required", "full_scan_count_match_required", "full_scan_compare_required", "full_scan_mismatch_blocks_required", "full_scan_algorithm_pinned_required", "full_scan_all_entries_required", "full_scan_coverage_complete_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckFullScanClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckFullScanClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckFullScanClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckFullScanClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckFullScanClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckFullScanClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckFullScanClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckFullScanClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckFullScanClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckFullScanClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckFullScanClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckFullScanClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckFullScanClaim(f).defects)
      .toContain("full_scan-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckFullScanClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckFullScanClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackFullScanLayout(c)).toEqual([]);
    expect(ackFullScanSummary(c)).toBe("");
    const d = clone(); d.show_full_scan = false;
    expect(ackFullScanLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckFullScanClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckFullScanClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckFullScanClaim(e).ok).toBe(false);
    expect(ackFullScanSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackFullScanSummary(c)).toContain("全量扫描只追加不改删");
    expect(ackFullScanSummary(c)).toContain("全量扫描分页查看");
    expect(ackFullScanSummary(c)).toContain("仅掩码预览");
    expect(ackFullScanSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.full_scan_append_only_required = false;
    expect(validateAckFullScanClaim(f).defects)
      .toContain("full_scan-append-only-required-denied");
    const g = clone(); g.full_scan_pagination_required = false;
    expect(validateAckFullScanClaim(g).defects)
      .toContain("full_scan-pagination-required-denied");
    const h = clone(); h.full_scan_masked_preview_only = false;
    expect(validateAckFullScanClaim(h).defects)
      .toContain("full_scan-masked-preview-only-denied");
    const i = clone(); i.full_scan_retention_guardrail_required = false;
    expect(validateAckFullScanClaim(i).defects)
      .toContain("full_scan-retention-guardrail-required-denied");
    const j = clone(); j.edit_full_scan_opened = true;
    expect(validateAckFullScanClaim(j).defects)
      .toContain("edit-full_scan-opened-claimed");
    expect(ackFullScanSummary(c)).toContain("全量扫描源数据保留不删");
    expect(ackFullScanSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.full_scan_source_retained_required = false;
    expect(validateAckFullScanClaim(k).defects)
      .toContain("full_scan-source-retained-required-denied");
    const l = clone(); l.auto_full_scan_delete_opened = true;
    expect(validateAckFullScanClaim(l).defects)
      .toContain("auto-full_scan-delete-opened-claimed");
    expect(ackFullScanSummary(c)).toContain("全量扫描须逐文件比对哈希");
    expect(ackFullScanSummary(c)).toContain("算法须钉死");
    expect(ackFullScanSummary(c)).toContain("不符须阻断不放行");
    expect(ackFullScanSummary(c)).toContain("不许跳过校验");
    expect(ackFullScanSummary(c)).toContain("全量扫描须扫全部条目");
    expect(ackFullScanSummary(c)).toContain("覆盖须完整不漏扫");
    expect(ackFullScanSummary(c)).toContain("缺口不许忽略放行");
    expect(ackFullScanSummary(c)).toContain("不许抽样冒充全量");
    expect(ackFullScanSummary(c)).toContain("不许只增量冒充全量");
    const m = clone(); m.full_scan_hash_required = false;
    expect(validateAckFullScanClaim(m).defects)
      .toContain("full_scan-hash-required-denied");
    const n = clone(); n.full_scan_count_match_required = false;
    expect(validateAckFullScanClaim(n).defects)
      .toContain("full_scan-count-match-required-denied");
    const o = clone(); o.full_scan_mismatch_ignored_opened = true;
    expect(validateAckFullScanClaim(o).defects)
      .toContain("full_scan-mismatch-ignored-opened-claimed");
    const q = clone(); q.full_scan_compare_required = false;
    expect(validateAckFullScanClaim(q).defects)
      .toContain("full_scan-compare-required-denied");
    const r2 = clone(); r2.full_scan_mismatch_blocks_required = false;
    expect(validateAckFullScanClaim(r2).defects)
      .toContain("full_scan-mismatch-blocks-required-denied");
    const s2 = clone(); s2.full_scan_algorithm_pinned_required = false;
    expect(validateAckFullScanClaim(s2).defects)
      .toContain("full_scan-algorithm-pinned-required-denied");
    const t = clone(); t.full_scan_skip_opened = true;
    expect(validateAckFullScanClaim(t).defects)
      .toContain("full_scan-skip-opened-claimed");
    const u = clone(); u.full_scan_all_entries_required = false;
    expect(validateAckFullScanClaim(u).defects)
      .toContain("full-scan-all-entries-required-denied");
    const v = clone(); v.full_scan_coverage_complete_required = false;
    expect(validateAckFullScanClaim(v).defects)
      .toContain("full-scan-coverage-complete-required-denied");
    const w = clone(); w.full_scan_gap_ignored_opened = true;
    expect(validateAckFullScanClaim(w).defects)
      .toContain("full-scan-gap-ignored-opened-claimed");
    const x = clone(); x.full_scan_sampling_opened = true;
    expect(validateAckFullScanClaim(x).defects)
      .toContain("full-scan-sampling-opened-claimed");
    const y = clone(); y.full_scan_incremental_only_opened = true;
    expect(validateAckFullScanClaim(y).defects)
      .toContain("full-scan-incremental-only-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckFullScan({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckFullScan({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckFullScan({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckFullScan({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
