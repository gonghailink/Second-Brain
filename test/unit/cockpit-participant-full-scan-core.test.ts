import { describe, expect, it } from "vitest";
import {
  currentParticipantFullScanClaim,
  participantFullScanLayout,
  participantFullScanSummary,
  planCockpitParticipantFullScan,
  validateParticipantFullScanClaim,
} from "../../src/lib/cockpit-participant-full-scan-core";

const good = () => structuredClone(currentParticipantFullScanClaim());

describe("cockpit-participant-full-scan-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantFullScanClaim(good()).ok).toBe(true);
    expect(participantFullScanLayout(good())).toEqual([
      ["full-scan-overview", "participant-full-scan"], ["full-scan-permission"],
    ]);
    expect(participantFullScanSummary(good())).toContain("暂无参与人全量扫描记录");
    expect(participantFullScanSummary(good())).toContain("确认未开通参与人全量扫描须提前提醒不罚不静默续期");
    expect(participantFullScanSummary(good())).toContain("仅掩码预览身份须验证全量扫描不可篡改只追加不改删全量扫描分页查看保留护栏防误删对账证据须引用原记录全量扫描须提前通知全量扫描须确认不清空不编辑不删全量扫描不导出名单全量扫描不等于删除全量扫描可检索找回源数据保留不自动全量扫描不永久删除全量扫描须带哈希核对条目数须与参与人数对版不符须阻断不自动生成全量扫描全量扫描须钉算法须重算核对不许跳过校验全量扫描须逐文件比对哈希算法须钉死哈希值不显须重算比对全量扫描须扫全部参与人条目覆盖须完整不漏扫不许抽样冒充全量不许只增量冒充全量缺口不许忽略放行");
    expect(participantFullScanSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantFullScanClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantFullScanClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantFullScanClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantFullScanLayout(d)).toEqual([
      ["full-scan-overview"], ["participant-full-scan"], ["full-scan-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantFullScanClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_full_scan_count", "notice_participant_full_scan_count", "aggregate_participant_full_scan_count", "pending_participant_full_scan_count", "completed_participant_full_scan_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantFullScanClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantFullScanClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantFullScanClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantFullScanClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantFullScanClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantFullScanClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantFullScanClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantFullScanClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantFullScanClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-full-scan-x";
    expect(validateParticipantFullScanClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-full-scan rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantFullScanClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-full-scan";
    expect(validateParticipantFullScanClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "full-scan-permission";
    expect(validateParticipantFullScanClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantFullScanClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_full_scan_count", "notice_participant_full_scan_count", "aggregate_participant_full_scan_count",
      "pending_participant_full_scan_count", "completed_participant_full_scan_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantFullScanClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_full_scan_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_full_scan",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_full_scan_notice_required", "full_scan_immutable_required",
      "full_scan_append_only_required", "full_scan_confirmation_required",
      "full_scan_pagination_required", "full_scan_retention_guardrail_required",
      "full_scan_reference_required", "full_scan_not_delete_required",
      "full_scan_compare_required", "full_scan_count_match_required",
      "full_scan_mismatch_blocks_required", "full_scan_algorithm_pinned_required",
      "full_scan_recompute_required", "hash_value_not_shown_required",
      "full_scan_all_entries_required", "full_scan_coverage_complete_required",
      "full_scan_retrievable_required", "full_scan_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantFullScanClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantFullScanClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_full_scan_opened", "participant_full_scan_applied", "notice_participant_full_scan_applied",
      "aggregate_participant_full_scan_applied", "external_participant_full_scan_sent",
      "email_participant_full_scan_sent", "sms_participant_full_scan_sent", "push_participant_full_scan_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_full_scan_bypass_enabled", "auto_participant_full_scan_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_full_scan_opened", "delete_full_scan_opened",
      "export_full_scan_enabled", "edit_full_scan_opened",
      "auto_full_scan_opened", "delete_on_full_scan_opened",
      "permanent_delete_on_full_scan_opened", "full_scan_mismatch_ignored_opened",
      "full_scan_skip_opened", "full_scan_sampling_opened",
      "full_scan_incremental_only_opened", "full_scan_gap_ignored_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantFullScanClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantFullScanClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantFullScanClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantFullScanClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantFullScanClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_full_scan_count;
    expect(validateParticipantFullScanClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantFullScanClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_full_scan_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantFullScanClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_full_scan_count"] = 0;
    expect(validateParticipantFullScanClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantFullScanClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantFullScanClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantFullScanClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantFullScanClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantFullScanClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantFullScanClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人全量扫描数据";
    expect(validateParticipantFullScanClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantFullScanClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantFullScanClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantFullScanClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantFullScanClaim(c).ok).toBe(true);
    expect(participantFullScanLayout(c)).toEqual([]);
    expect(participantFullScanSummary(c)).toBe("");
    expect(participantFullScanLayout(null)).toEqual([]);
    expect(participantFullScanSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantFullScan({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantFullScan({ participantFullScanCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantFullScan({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantFullScan({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantFullScan({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantFullScan(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantFullScan(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantFullScan({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("full_scan专有: 全量扫描不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantFullScanClaim();
    expect(validateParticipantFullScanClaim({ ...c, full_scan_pagination_required: false }).defects)
      .toContain("full-scan-pagination-not-required");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_retention_guardrail_required: false }).defects)
      .toContain("full-scan-retention-guardrail-not-required");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_reference_required: false }).defects)
      .toContain("full-scan-reference-not-required");
    expect(validateParticipantFullScanClaim({ ...c, edit_full_scan_opened: true }).defects)
      .toContain("edit-full-scan-claimed-opened");
    expect(participantFullScanSummary(c)).toContain("全量扫描不可篡改");
    expect(participantFullScanSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_not_delete_required: false }).defects)
      .toContain("full-scan-is-delete-allowed");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_retrievable_required: false }).defects)
      .toContain("full-scan-not-retrievable");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_source_retained_required: false }).defects)
      .toContain("full-scan-source-not-retained");
    expect(validateParticipantFullScanClaim({ ...c, auto_full_scan_opened: true }).defects)
      .toContain("auto-full-scan-claimed-opened");
    expect(validateParticipantFullScanClaim({ ...c, delete_on_full_scan_opened: true }).defects)
      .toContain("delete-on-full-scan-claimed-opened");
    expect(validateParticipantFullScanClaim({ ...c, permanent_delete_on_full_scan_opened: true }).defects)
      .toContain("permanent-delete-on-full-scan-claimed-opened");
    expect(participantFullScanSummary(c)).toContain("全量扫描不等于删除");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_compare_required: false }).defects)
      .toContain("full-scan-compare-not-required");
    expect(validateParticipantFullScanClaim({ ...c, hash_value_not_shown_required: false }).defects)
      .toContain("hash-value-claimed-shown");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_algorithm_pinned_required: false }).defects)
      .toContain("full-scan-algorithm-not-pinned");
    expect(participantFullScanSummary(c)).toContain("全量扫描须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantFullScanSummary(c)).toContain("全量扫描可检索找回");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_compare_required: false }).defects)
      .toContain("full-scan-compare-not-required");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_count_match_required: false }).defects)
      .toContain("full-scan-count-not-matched");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_mismatch_blocks_required: false }).defects)
      .toContain("full-scan-mismatch-not-blocking");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_mismatch_ignored_opened: true }).defects)
      .toContain("full-scan-mismatch-ignored-claimed-opened");
    expect(participantFullScanSummary(c)).toContain("全量扫描须带哈希核对");
    expect(participantFullScanSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_algorithm_pinned_required: false }).defects)
      .toContain("full-scan-algorithm-not-pinned");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_recompute_required: false }).defects)
      .toContain("full-scan-recompute-not-required");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_skip_opened: true }).defects)
      .toContain("full-scan-skip-claimed-opened");
    expect(participantFullScanSummary(c)).toContain("全量扫描须钉算法须重算核对不许跳过校验");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_all_entries_required: false }).defects)
      .toContain("full-scan-not-all-entries");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_coverage_complete_required: false }).defects)
      .toContain("full-scan-coverage-incomplete");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_sampling_opened: true }).defects)
      .toContain("full-scan-sampling-claimed-opened");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_incremental_only_opened: true }).defects)
      .toContain("full-scan-incremental-only-claimed-opened");
    expect(validateParticipantFullScanClaim({ ...c, full_scan_gap_ignored_opened: true }).defects)
      .toContain("full-scan-gap-ignored-claimed-opened");
    expect(participantFullScanSummary(c)).toContain("全量扫描须扫全部参与人条目覆盖须完整不漏扫不许抽样冒充全量不许只增量冒充全量缺口不许忽略放行");
  });
});
