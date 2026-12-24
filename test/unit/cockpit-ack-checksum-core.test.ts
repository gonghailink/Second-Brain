import { describe, expect, it } from "vitest";
import {
  currentAckChecksumClaim,
  planCockpitAckChecksum,
  ackChecksumEnabledPct,
  ackChecksumLayout,
  ackChecksumSummary,
  validateAckChecksumClaim,
} from "../../src/lib/cockpit-ack-checksum-core";

const clone = () => structuredClone(currentAckChecksumClaim()) as any;

describe("cockpit-ack-checksum-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckChecksumClaim();
    expect(validateAckChecksumClaim(c).ok).toBe(true);
    expect(ackChecksumLayout(c)).toEqual([["overview"]]);
    expect(ackChecksumEnabledPct(c)).toBeNull();
    expect(ackChecksumSummary(c)).toContain("暂无校验和记录");
    expect(ackChecksumSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckChecksumClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckChecksumClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckChecksumClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckChecksumClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckChecksumClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckChecksumClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckChecksumClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckChecksumClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckChecksumClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckChecksumClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckChecksumClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.checksum_count = 1;
    c.system_checksum_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckChecksumClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.checksum_active = true;
    expect(validateAckChecksumClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.checksum_count = 9; c.system_checksum_count = 0;
    c.team_checksum_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckChecksumClaim(c);
    expect(v.defects).toContain("checksum-counts-mismatch");
    expect(v.defects).toContain("checksum-kind-counts-mismatch");
    const m = clone(); m.retained_checksum_count = 1;
    expect(validateAckChecksumClaim(m).defects)
      .toContain("verified-checksum-exceeds-checksum");
    const d = clone(); d.max_checksum = 0;
    expect(validateAckChecksumClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckChecksumClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckChecksumClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_checksum_opened", "export_checksum_opened", "delete_checksum_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "checksum_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckChecksumClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "checksum_trail_required", "checksum_immutable", "commander_notification_required", "commander_ack_required", "checksum_reference_required", "checksum_required", "remind_before_escalation_required", "checksum_append_only_required", "checksum_pagination_required", "checksum_masked_preview_only", "checksum_retention_guardrail_required", "checksum_source_retained_required", "checksum_checksum_required", "checksum_count_match_required", "checksum_recompute_required", "checksum_mismatch_blocks_required", "checksum_algorithm_pinned_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckChecksumClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckChecksumClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckChecksumClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckChecksumClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckChecksumClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckChecksumClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckChecksumClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckChecksumClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckChecksumClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckChecksumClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckChecksumClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckChecksumClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckChecksumClaim(f).defects)
      .toContain("checksum-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckChecksumClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckChecksumClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackChecksumLayout(c)).toEqual([]);
    expect(ackChecksumSummary(c)).toBe("");
    const d = clone(); d.show_checksum = false;
    expect(ackChecksumLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckChecksumClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckChecksumClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckChecksumClaim(e).ok).toBe(false);
    expect(ackChecksumSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackChecksumSummary(c)).toContain("校验和只追加不改删");
    expect(ackChecksumSummary(c)).toContain("校验和分页查看");
    expect(ackChecksumSummary(c)).toContain("仅掩码预览");
    expect(ackChecksumSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.checksum_append_only_required = false;
    expect(validateAckChecksumClaim(f).defects)
      .toContain("checksum-append-only-required-denied");
    const g = clone(); g.checksum_pagination_required = false;
    expect(validateAckChecksumClaim(g).defects)
      .toContain("checksum-pagination-required-denied");
    const h = clone(); h.checksum_masked_preview_only = false;
    expect(validateAckChecksumClaim(h).defects)
      .toContain("checksum-masked-preview-only-denied");
    const i = clone(); i.checksum_retention_guardrail_required = false;
    expect(validateAckChecksumClaim(i).defects)
      .toContain("checksum-retention-guardrail-required-denied");
    const j = clone(); j.edit_checksum_opened = true;
    expect(validateAckChecksumClaim(j).defects)
      .toContain("edit-checksum-opened-claimed");
    expect(ackChecksumSummary(c)).toContain("校验和源数据保留不删");
    expect(ackChecksumSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.checksum_source_retained_required = false;
    expect(validateAckChecksumClaim(k).defects)
      .toContain("checksum-source-retained-required-denied");
    const l = clone(); l.auto_checksum_delete_opened = true;
    expect(validateAckChecksumClaim(l).defects)
      .toContain("auto-checksum-delete-opened-claimed");
    expect(ackChecksumSummary(c)).toContain("校验和须重算核对");
    expect(ackChecksumSummary(c)).toContain("算法须钉死");
    expect(ackChecksumSummary(c)).toContain("不符须阻断不放行");
    expect(ackChecksumSummary(c)).toContain("不许跳过校验");
    const m = clone(); m.checksum_checksum_required = false;
    expect(validateAckChecksumClaim(m).defects)
      .toContain("checksum-checksum-required-denied");
    const n = clone(); n.checksum_count_match_required = false;
    expect(validateAckChecksumClaim(n).defects)
      .toContain("checksum-count-match-required-denied");
    const o = clone(); o.checksum_mismatch_ignored_opened = true;
    expect(validateAckChecksumClaim(o).defects)
      .toContain("checksum-mismatch-ignored-opened-claimed");
    const q = clone(); q.checksum_recompute_required = false;
    expect(validateAckChecksumClaim(q).defects)
      .toContain("checksum-recompute-required-denied");
    const r2 = clone(); r2.checksum_mismatch_blocks_required = false;
    expect(validateAckChecksumClaim(r2).defects)
      .toContain("checksum-mismatch-blocks-required-denied");
    const s2 = clone(); s2.checksum_algorithm_pinned_required = false;
    expect(validateAckChecksumClaim(s2).defects)
      .toContain("checksum-algorithm-pinned-required-denied");
    const t = clone(); t.checksum_skip_opened = true;
    expect(validateAckChecksumClaim(t).defects)
      .toContain("checksum-skip-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckChecksum({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckChecksum({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckChecksum({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckChecksum({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
