import { describe, expect, it } from "vitest";
import {
  currentAckManifestClaim,
  planCockpitAckManifest,
  ackManifestEnabledPct,
  ackManifestLayout,
  ackManifestSummary,
  validateAckManifestClaim,
} from "../../src/lib/cockpit-ack-manifest-core";

const clone = () => structuredClone(currentAckManifestClaim()) as any;

describe("cockpit-ack-manifest-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckManifestClaim();
    expect(validateAckManifestClaim(c).ok).toBe(true);
    expect(ackManifestLayout(c)).toEqual([["overview"]]);
    expect(ackManifestEnabledPct(c)).toBeNull();
    expect(ackManifestSummary(c)).toContain("暂无清单记录");
    expect(ackManifestSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckManifestClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckManifestClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckManifestClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckManifestClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckManifestClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckManifestClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckManifestClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.listed_done_count = v;
      expect(validateAckManifestClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckManifestClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckManifestClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckManifestClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.listed_done_count = 1; c.manifest_count = 1;
    c.system_manifest_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckManifestClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.manifest_active = true;
    expect(validateAckManifestClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.listed_done_count = 2; c.pending_count = 1;
    c.manifest_count = 9; c.system_manifest_count = 0;
    c.team_manifest_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckManifestClaim(c);
    expect(v.defects).toContain("manifest-counts-mismatch");
    expect(v.defects).toContain("manifest-kind-counts-mismatch");
    const m = clone(); m.retained_manifest_count = 1;
    expect(validateAckManifestClaim(m).defects)
      .toContain("listed-manifest-exceeds-manifest");
    const d = clone(); d.max_manifest = 0;
    expect(validateAckManifestClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckManifestClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckManifestClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_manifest_opened", "export_manifest_opened", "delete_manifest_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "manifest_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckManifestClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "manifest_trail_required", "manifest_immutable", "commander_notification_required", "commander_ack_required", "manifest_reference_required", "manifest_required", "remind_before_escalation_required", "manifest_append_only_required", "manifest_pagination_required", "manifest_masked_preview_only", "manifest_retention_guardrail_required", "manifest_source_retained_required", "manifest_checksum_required", "manifest_count_match_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckManifestClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckManifestClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckManifestClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckManifestClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckManifestClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckManifestClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckManifestClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckManifestClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckManifestClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckManifestClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckManifestClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckManifestClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckManifestClaim(f).defects)
      .toContain("manifest-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckManifestClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckManifestClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackManifestLayout(c)).toEqual([]);
    expect(ackManifestSummary(c)).toBe("");
    const d = clone(); d.show_manifest = false;
    expect(ackManifestLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckManifestClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckManifestClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckManifestClaim(e).ok).toBe(false);
    expect(ackManifestSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackManifestSummary(c)).toContain("清单只追加不改删");
    expect(ackManifestSummary(c)).toContain("清单分页查看");
    expect(ackManifestSummary(c)).toContain("仅掩码预览");
    expect(ackManifestSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.manifest_append_only_required = false;
    expect(validateAckManifestClaim(f).defects)
      .toContain("manifest-append-only-required-denied");
    const g = clone(); g.manifest_pagination_required = false;
    expect(validateAckManifestClaim(g).defects)
      .toContain("manifest-pagination-required-denied");
    const h = clone(); h.manifest_masked_preview_only = false;
    expect(validateAckManifestClaim(h).defects)
      .toContain("manifest-masked-preview-only-denied");
    const i = clone(); i.manifest_retention_guardrail_required = false;
    expect(validateAckManifestClaim(i).defects)
      .toContain("manifest-retention-guardrail-required-denied");
    const j = clone(); j.edit_manifest_opened = true;
    expect(validateAckManifestClaim(j).defects)
      .toContain("edit-manifest-opened-claimed");
    expect(ackManifestSummary(c)).toContain("清单源数据保留不删");
    expect(ackManifestSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.manifest_source_retained_required = false;
    expect(validateAckManifestClaim(k).defects)
      .toContain("manifest-source-retained-required-denied");
    const l = clone(); l.auto_manifest_delete_opened = true;
    expect(validateAckManifestClaim(l).defects)
      .toContain("auto-manifest-delete-opened-claimed");
    expect(ackManifestSummary(c)).toContain("清单须带校验和");
    expect(ackManifestSummary(c)).toContain("清单条目数须与回执数对版不符须阻断");
    const m = clone(); m.manifest_checksum_required = false;
    expect(validateAckManifestClaim(m).defects)
      .toContain("manifest-checksum-required-denied");
    const n = clone(); n.manifest_count_match_required = false;
    expect(validateAckManifestClaim(n).defects)
      .toContain("manifest-count-match-required-denied");
    const o = clone(); o.manifest_mismatch_ignored_opened = true;
    expect(validateAckManifestClaim(o).defects)
      .toContain("manifest-mismatch-ignored-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckManifest({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckManifest({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckManifest({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckManifest({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
