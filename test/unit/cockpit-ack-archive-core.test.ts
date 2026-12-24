import { describe, expect, it } from "vitest";
import {
  currentAckArchiveClaim,
  planCockpitAckArchive,
  ackArchiveEnabledPct,
  ackArchiveLayout,
  ackArchiveSummary,
  validateAckArchiveClaim,
} from "../../src/lib/cockpit-ack-archive-core";

const clone = () => structuredClone(currentAckArchiveClaim()) as any;

describe("cockpit-ack-archive-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckArchiveClaim();
    expect(validateAckArchiveClaim(c).ok).toBe(true);
    expect(ackArchiveLayout(c)).toEqual([["overview"]]);
    expect(ackArchiveEnabledPct(c)).toBeNull();
    expect(ackArchiveSummary(c)).toContain("暂无归档记录");
    expect(ackArchiveSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckArchiveClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckArchiveClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckArchiveClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckArchiveClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckArchiveClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckArchiveClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckArchiveClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.archived_done_count = v;
      expect(validateAckArchiveClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckArchiveClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckArchiveClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckArchiveClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.archived_done_count = 1; c.archive_count = 1;
    c.system_archive_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckArchiveClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.archive_active = true;
    expect(validateAckArchiveClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.archived_done_count = 2; c.pending_count = 1;
    c.archive_count = 9; c.system_archive_count = 0;
    c.team_archive_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckArchiveClaim(c);
    expect(v.defects).toContain("archive-counts-mismatch");
    expect(v.defects).toContain("archive-kind-counts-mismatch");
    const m = clone(); m.retained_archive_count = 1;
    expect(validateAckArchiveClaim(m).defects)
      .toContain("archived-archive-exceeds-archive");
    const d = clone(); d.max_archive = 0;
    expect(validateAckArchiveClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckArchiveClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckArchiveClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_archive_opened", "export_archive_opened", "delete_archive_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "archive_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckArchiveClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "archive_trail_required", "archive_immutable", "commander_notification_required", "commander_ack_required", "archive_reference_required", "archive_required", "remind_before_escalation_required", "archive_append_only_required", "archive_pagination_required", "archive_masked_preview_only", "archive_retention_guardrail_required", "archive_source_retained_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckArchiveClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckArchiveClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckArchiveClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckArchiveClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckArchiveClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckArchiveClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckArchiveClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckArchiveClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckArchiveClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckArchiveClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckArchiveClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckArchiveClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckArchiveClaim(f).defects)
      .toContain("archive-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckArchiveClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckArchiveClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackArchiveLayout(c)).toEqual([]);
    expect(ackArchiveSummary(c)).toBe("");
    const d = clone(); d.show_archive = false;
    expect(ackArchiveLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckArchiveClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckArchiveClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckArchiveClaim(e).ok).toBe(false);
    expect(ackArchiveSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackArchiveSummary(c)).toContain("归档只追加不改删");
    expect(ackArchiveSummary(c)).toContain("归档分页查看");
    expect(ackArchiveSummary(c)).toContain("仅掩码预览");
    expect(ackArchiveSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.archive_append_only_required = false;
    expect(validateAckArchiveClaim(f).defects)
      .toContain("archive-append-only-required-denied");
    const g = clone(); g.archive_pagination_required = false;
    expect(validateAckArchiveClaim(g).defects)
      .toContain("archive-pagination-required-denied");
    const h = clone(); h.archive_masked_preview_only = false;
    expect(validateAckArchiveClaim(h).defects)
      .toContain("archive-masked-preview-only-denied");
    const i = clone(); i.archive_retention_guardrail_required = false;
    expect(validateAckArchiveClaim(i).defects)
      .toContain("archive-retention-guardrail-required-denied");
    const j = clone(); j.edit_archive_opened = true;
    expect(validateAckArchiveClaim(j).defects)
      .toContain("edit-archive-opened-claimed");
    expect(ackArchiveSummary(c)).toContain("归档源数据保留不删");
    expect(ackArchiveSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.archive_source_retained_required = false;
    expect(validateAckArchiveClaim(k).defects)
      .toContain("archive-source-retained-required-denied");
    const l = clone(); l.auto_archive_delete_opened = true;
    expect(validateAckArchiveClaim(l).defects)
      .toContain("auto-archive-delete-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckArchive({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckArchive({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckArchive({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckArchive({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
