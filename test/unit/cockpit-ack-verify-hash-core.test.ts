import { describe, expect, it } from "vitest";
import {
  currentAckVerifyHashClaim,
  planCockpitAckVerifyHash,
  ackVerifyHashEnabledPct,
  ackVerifyHashLayout,
  ackVerifyHashSummary,
  validateAckVerifyHashClaim,
} from "../../src/lib/cockpit-ack-verify-hash-core";

const clone = () => structuredClone(currentAckVerifyHashClaim()) as any;

describe("cockpit-ack-verify-hash-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckVerifyHashClaim();
    expect(validateAckVerifyHashClaim(c).ok).toBe(true);
    expect(ackVerifyHashLayout(c)).toEqual([["overview"]]);
    expect(ackVerifyHashEnabledPct(c)).toBeNull();
    expect(ackVerifyHashSummary(c)).toContain("暂无哈希核验记录");
    expect(ackVerifyHashSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckVerifyHashClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckVerifyHashClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckVerifyHashClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckVerifyHashClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckVerifyHashClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckVerifyHashClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckVerifyHashClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckVerifyHashClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckVerifyHashClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckVerifyHashClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckVerifyHashClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.verify_hash_count = 1;
    c.system_verify_hash_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckVerifyHashClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.verify_hash_active = true;
    expect(validateAckVerifyHashClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.verify_hash_count = 9; c.system_verify_hash_count = 0;
    c.team_verify_hash_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckVerifyHashClaim(c);
    expect(v.defects).toContain("verify-hash-counts-mismatch");
    expect(v.defects).toContain("verify-hash-kind-counts-mismatch");
    const m = clone(); m.retained_verify_hash_count = 1;
    expect(validateAckVerifyHashClaim(m).defects)
      .toContain("verified-verify-hash-exceeds-verify_hash");
    const d = clone(); d.max_verify_hash = 0;
    expect(validateAckVerifyHashClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckVerifyHashClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckVerifyHashClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_verify_hash_opened", "export_verify_hash_opened", "delete_verify_hash_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "verify_hash_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckVerifyHashClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "verify_hash_trail_required", "verify_hash_immutable", "commander_notification_required", "commander_ack_required", "verify_hash_reference_required", "verify_hash_required", "remind_before_escalation_required", "verify_hash_append_only_required", "verify_hash_pagination_required", "verify_hash_masked_preview_only", "verify_hash_retention_guardrail_required", "verify_hash_source_retained_required", "verify_hash_hash_required", "verify_hash_count_match_required", "verify_hash_compare_required", "verify_hash_mismatch_blocks_required", "verify_hash_algorithm_pinned_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckVerifyHashClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckVerifyHashClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckVerifyHashClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckVerifyHashClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckVerifyHashClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckVerifyHashClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckVerifyHashClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckVerifyHashClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckVerifyHashClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckVerifyHashClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckVerifyHashClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckVerifyHashClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckVerifyHashClaim(f).defects)
      .toContain("verify-hash-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckVerifyHashClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckVerifyHashClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackVerifyHashLayout(c)).toEqual([]);
    expect(ackVerifyHashSummary(c)).toBe("");
    const d = clone(); d.show_verify_hash = false;
    expect(ackVerifyHashLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckVerifyHashClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckVerifyHashClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckVerifyHashClaim(e).ok).toBe(false);
    expect(ackVerifyHashSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackVerifyHashSummary(c)).toContain("哈希核验只追加不改删");
    expect(ackVerifyHashSummary(c)).toContain("哈希核验分页查看");
    expect(ackVerifyHashSummary(c)).toContain("仅掩码预览");
    expect(ackVerifyHashSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.verify_hash_append_only_required = false;
    expect(validateAckVerifyHashClaim(f).defects)
      .toContain("verify-hash-append-only-required-denied");
    const g = clone(); g.verify_hash_pagination_required = false;
    expect(validateAckVerifyHashClaim(g).defects)
      .toContain("verify-hash-pagination-required-denied");
    const h = clone(); h.verify_hash_masked_preview_only = false;
    expect(validateAckVerifyHashClaim(h).defects)
      .toContain("verify-hash-masked-preview-only-denied");
    const i = clone(); i.verify_hash_retention_guardrail_required = false;
    expect(validateAckVerifyHashClaim(i).defects)
      .toContain("verify-hash-retention-guardrail-required-denied");
    const j = clone(); j.edit_verify_hash_opened = true;
    expect(validateAckVerifyHashClaim(j).defects)
      .toContain("edit-verify-hash-opened-claimed");
    expect(ackVerifyHashSummary(c)).toContain("哈希核验源数据保留不删");
    expect(ackVerifyHashSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.verify_hash_source_retained_required = false;
    expect(validateAckVerifyHashClaim(k).defects)
      .toContain("verify-hash-source-retained-required-denied");
    const l = clone(); l.auto_verify_hash_delete_opened = true;
    expect(validateAckVerifyHashClaim(l).defects)
      .toContain("auto-verify-hash-delete-opened-claimed");
    expect(ackVerifyHashSummary(c)).toContain("哈希核验须逐文件比对哈希");
    expect(ackVerifyHashSummary(c)).toContain("算法须钉死");
    expect(ackVerifyHashSummary(c)).toContain("不符须阻断不放行");
    expect(ackVerifyHashSummary(c)).toContain("不许跳过校验");
    const m = clone(); m.verify_hash_hash_required = false;
    expect(validateAckVerifyHashClaim(m).defects)
      .toContain("verify-hash-hash-required-denied");
    const n = clone(); n.verify_hash_count_match_required = false;
    expect(validateAckVerifyHashClaim(n).defects)
      .toContain("verify-hash-count-match-required-denied");
    const o = clone(); o.verify_hash_mismatch_ignored_opened = true;
    expect(validateAckVerifyHashClaim(o).defects)
      .toContain("verify-hash-mismatch-ignored-opened-claimed");
    const q = clone(); q.verify_hash_compare_required = false;
    expect(validateAckVerifyHashClaim(q).defects)
      .toContain("verify-hash-compare-required-denied");
    const r2 = clone(); r2.verify_hash_mismatch_blocks_required = false;
    expect(validateAckVerifyHashClaim(r2).defects)
      .toContain("verify-hash-mismatch-blocks-required-denied");
    const s2 = clone(); s2.verify_hash_algorithm_pinned_required = false;
    expect(validateAckVerifyHashClaim(s2).defects)
      .toContain("verify-hash-algorithm-pinned-required-denied");
    const t = clone(); t.verify_hash_skip_opened = true;
    expect(validateAckVerifyHashClaim(t).defects)
      .toContain("verify-hash-skip-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckVerifyHash({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckVerifyHash({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckVerifyHash({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckVerifyHash({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
