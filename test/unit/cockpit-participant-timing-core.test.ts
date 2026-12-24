import { describe, expect, it } from "vitest";
import {
  currentParticipantTimingClaim,
  participantTimingLayout,
  participantTimingSummary,
  planCockpitParticipantTiming,
  validateParticipantTimingClaim,
} from "../../src/lib/cockpit-participant-timing-core";

const good = () => structuredClone(currentParticipantTimingClaim());

describe("cockpit-participant-timing-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantTimingClaim(good()).ok).toBe(true);
    expect(participantTimingLayout(good())).toEqual([
      ["timing-overview", "participant-timing"], ["timing-permission"],
    ]);
    expect(participantTimingSummary(good())).toContain("暂无参与人时序记录");
    expect(participantTimingSummary(good())).toContain("确认未开通参与人时序须提前提醒不罚不静默续期");
    expect(participantTimingSummary(good())).toContain("仅掩码预览身份须验证时序不可篡改只追加不改删时序分页查看保留护栏防误删对账证据须引用原记录时序须提前通知时序须确认不清空不编辑不删时序不导出名单时序不等于删除时序可检索找回源数据保留不自动时序不永久删除时序须带时序核对条目数须与参与人数对版不符须阻断不自动生成时序时序须钉算法须重算核对不许跳过校验时序须逐文件比对时序规则须钉死非规范形式须拒只比对规范形式");
    expect(participantTimingSummary(good())).toContain("原值须保留不改写时序不是秘密不能单独鉴权不许宽松比较");
    expect(participantTimingSummary(good())).toContain("未定价未开卖");
    expect(participantTimingSummary(good())).toContain("时序须恒定时间防时序泄漏无论匹配位置工作量恒等缺失也须哑比对无秘密相关分支耗时不随匹配长度变不许位置泄漏须全长比对不许短路截断只比对规范形式不匹配须阻断");
    expect(validateParticipantTimingClaim({...good(),timing_length_independent_required:false}).ok).toBe(false);
    expect(validateParticipantTimingClaim({...good(),timing_no_position_leak_required:false}).ok).toBe(false);
    expect(validateParticipantTimingClaim({...good(),timing_leak_opened:true}).ok).toBe(false);
    expect(validateParticipantTimingClaim({...good(),timing_position_leak_opened:true}).ok).toBe(false);
    expect(validateParticipantTimingClaim({...good(),timing_secret_branch_opened:true}).ok).toBe(false);
    expect(participantTimingSummary(good())).toContain("时序须恒定时间防时序泄漏须全长比对不许短路截断只比对规范形式同形字须拒大小写敏感不匹配须阻断无论匹配位置工作量恒等缺失也须哑比对无秘密相关分支不许宽松比对不许位置泄漏原值须保留不改写");
    expect(validateParticipantTimingClaim({...good(),timing_constant_time_required:false}).ok).toBe(false);
    expect(validateParticipantTimingClaim({...good(),timing_loose_opened:true}).ok).toBe(false);
    expect(validateParticipantTimingClaim({...good(),timing_truncated_opened:true}).ok).toBe(false);
    expect(participantTimingSummary(good())).toContain("时序规则须钉死不许短路截断工作量须恒等只比对规范形式非规范形式须拒仅掩码预览时序须唯一不匹配须阻断大小写分隔符字段顺序须钉死不许跳过核对撤销后不复用不许替代形式");
    for (const k of ["timing_branchless_required", "timing_length_independent_required", "timing_no_position_leak_required","timing_case_separator_order_pinned_required","timing_no_short_circuit_required","timing_no_reuse_after_revoke_required","timing_equal_work_required","timing_source_bound_required","timing_original_preserved_required","timing_not_secret_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateParticipantTimingClaim(c).ok).toBe(false);
    }
    for (const k of ["timing_loose_opened","timing_truncated_opened","timing_value_mutated_opened","timing_reuse_after_revoke_opened","timing_homoglyph_allowed_opened"] as const) {
      const c = good(); c[k] = true;
      expect(validateParticipantTimingClaim(c).ok).toBe(false);
    }
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantTimingClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantTimingClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantTimingClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantTimingLayout(d)).toEqual([
      ["timing-overview"], ["participant-timing"], ["timing-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantTimingClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_timing_count", "notice_participant_timing_count", "aggregate_participant_timing_count", "pending_participant_timing_count", "completed_participant_timing_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantTimingClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantTimingClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantTimingClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantTimingClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantTimingClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantTimingClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantTimingClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantTimingClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantTimingClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-timing-x";
    expect(validateParticipantTimingClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-timing rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantTimingClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-timing";
    expect(validateParticipantTimingClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "timing-permission";
    expect(validateParticipantTimingClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantTimingClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_timing_count", "notice_participant_timing_count", "aggregate_participant_timing_count",
      "pending_participant_timing_count", "completed_participant_timing_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantTimingClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_timing_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_timing",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_timing_notice_required", "timing_immutable_required",
      "timing_append_only_required", "timing_confirmation_required",
      "timing_pagination_required", "timing_retention_guardrail_required",
      "timing_reference_required", "timing_not_delete_required",
      "timing_full_scan_required", "timing_count_match_required",
      "timing_mismatch_blocks_required", "timing_constant_time_required",
      "timing_dummy_compare_required", "timing_branchless_required", "timing_length_independent_required", "timing_no_position_leak_required",
      "timing_homoglyph_rejected_required", "timing_unique_required",
      "timing_monotonic_required", "timing_contiguous_required",
      "timing_no_reuse_after_remove_required",
      "timing_retrievable_required", "timing_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantTimingClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantTimingClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_timing_opened", "participant_timing_applied", "notice_participant_timing_applied",
      "aggregate_participant_timing_applied", "external_participant_timing_sent",
      "email_participant_timing_sent", "sms_participant_timing_sent", "push_participant_timing_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_timing_bypass_enabled", "auto_participant_timing_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_timing_opened", "delete_timing_opened",
      "export_timing_enabled", "edit_timing_opened",
      "auto_timing_opened", "delete_on_timing_opened",
      "permanent_delete_on_timing_opened", "timing_mismatch_ignored_opened",
      "timing_skip_opened", "timing_gap_ignored_opened",
      "timing_early_exit_opened", "timing_leak_opened", "timing_position_leak_opened", "timing_secret_branch_opened", "timing_duplicate_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantTimingClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantTimingClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantTimingClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantTimingClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantTimingClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_timing_count;
    expect(validateParticipantTimingClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantTimingClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_timing_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantTimingClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_timing_count"] = 0;
    expect(validateParticipantTimingClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantTimingClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantTimingClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantTimingClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantTimingClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantTimingClaim(i).ok).toBe(false);
  });

  it("section key/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantTimingClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人时序数据";
    expect(validateParticipantTimingClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantTimingClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantTimingClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantTimingClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantTimingClaim(c).ok).toBe(true);
    expect(participantTimingLayout(c)).toEqual([]);
    expect(participantTimingSummary(c)).toBe("");
    expect(participantTimingLayout(null)).toEqual([]);
    expect(participantTimingSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantTiming({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantTiming({ participantTimingCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantTiming({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantTiming({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantTiming({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantTiming(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantTiming(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantTiming({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("key专有: 时序不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantTimingClaim();
    expect(validateParticipantTimingClaim({ ...c, timing_pagination_required: false }).defects)
      .toContain("timing-pagination-not-required");
    expect(validateParticipantTimingClaim({ ...c, timing_retention_guardrail_required: false }).defects)
      .toContain("timing-retention-guardrail-not-required");
    expect(validateParticipantTimingClaim({ ...c, timing_reference_required: false }).defects)
      .toContain("timing-reference-not-required");
    expect(validateParticipantTimingClaim({ ...c, edit_timing_opened: true }).defects)
      .toContain("edit-timing-claimed-opened");
    expect(participantTimingSummary(c)).toContain("时序不可篡改");
    expect(participantTimingSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantTimingClaim({ ...c, timing_not_delete_required: false }).defects)
      .toContain("timing-is-delete-allowed");
    expect(validateParticipantTimingClaim({ ...c, timing_retrievable_required: false }).defects)
      .toContain("timing-not-retrievable");
    expect(validateParticipantTimingClaim({ ...c, timing_source_retained_required: false }).defects)
      .toContain("timing-source-not-retained");
    expect(validateParticipantTimingClaim({ ...c, auto_timing_opened: true }).defects)
      .toContain("auto-timing-claimed-opened");
    expect(validateParticipantTimingClaim({ ...c, delete_on_timing_opened: true }).defects)
      .toContain("delete-on-timing-claimed-opened");
    expect(validateParticipantTimingClaim({ ...c, permanent_delete_on_timing_opened: true }).defects)
      .toContain("permanent-delete-on-timing-claimed-opened");
    expect(participantTimingSummary(c)).toContain("时序不等于删除");
    expect(validateParticipantTimingClaim({ ...c, timing_full_scan_required: false }).defects)
      .toContain("timing-full-scan-not-required");
    expect(validateParticipantTimingClaim({ ...c, timing_branchless_required: false }).defects)
      .toContain("timing-branchless-not-required");
    expect(validateParticipantTimingClaim({ ...c, timing_constant_time_required: false }).defects)
      .toContain("timing-constant-time-not-required");
    expect(participantTimingSummary(c)).toContain("时序须逐文件比对时序规则须钉死非规范形式须拒只比对规范形式");
    expect(participantTimingSummary(c)).toContain("时序可检索找回");
    expect(validateParticipantTimingClaim({ ...c, timing_full_scan_required: false }).defects)
      .toContain("timing-full-scan-not-required");
    expect(validateParticipantTimingClaim({ ...c, timing_count_match_required: false }).defects)
      .toContain("timing-count-not-matched");
    expect(validateParticipantTimingClaim({ ...c, timing_mismatch_blocks_required: false }).defects)
      .toContain("timing-mismatch-not-blocking");
    expect(validateParticipantTimingClaim({ ...c, timing_mismatch_ignored_opened: true }).defects)
      .toContain("timing-mismatch-ignored-claimed-opened");
    expect(participantTimingSummary(c)).toContain("时序须带时序核对");
    expect(participantTimingSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantTimingClaim({ ...c, timing_constant_time_required: false }).defects)
      .toContain("timing-constant-time-not-required");
    expect(validateParticipantTimingClaim({ ...c, timing_dummy_compare_required: false }).defects)
      .toContain("timing-dummy-compare-not-required");
    expect(validateParticipantTimingClaim({ ...c, timing_skip_opened: true }).defects)
      .toContain("timing-skip-claimed-opened");
    expect(participantTimingSummary(c)).toContain("时序须钉算法须重算核对不许跳过校验");
    expect(validateParticipantTimingClaim({ ...c, timing_homoglyph_rejected_required: false }).defects)
      .toContain("timing-homoglyph-not-rejected");
    expect(validateParticipantTimingClaim({ ...c, timing_unique_required: false }).defects)
      .toContain("timing-not-unique");
    expect(validateParticipantTimingClaim({ ...c, timing_monotonic_required: false }).defects)
      .toContain("timing-not-monotonic");
    expect(validateParticipantTimingClaim({ ...c, timing_contiguous_required: false }).defects)
      .toContain("timing-not-contiguous");
    expect(validateParticipantTimingClaim({ ...c, timing_no_reuse_after_remove_required: false }).defects)
      .toContain("timing-reuse-after-remove-allowed");
    expect(validateParticipantTimingClaim({ ...c, timing_gap_ignored_opened: true }).defects)
      .toContain("timing-gap-ignored-claimed-opened");
    expect(validateParticipantTimingClaim({ ...c, timing_early_exit_opened: true }).defects)
      .toContain("timing-early-exit-claimed-opened");
    expect(validateParticipantTimingClaim({ ...c, timing_duplicate_opened: true }).defects)
      .toContain("timing-duplicate-claimed-opened");
    expect(participantTimingSummary(c)).toContain("时序须从一开始不许短路截断比对须单调递增时序须连续无缺口删除后时序不许复用缺口不许忽略放行不许重排时序重复时序不许忽略放行不自动编排时序");
  });
  it("timing-specific stable total tie-breaker ascending deterministic pinned", () => {
    const c = good();
    for (const k of ["timing_case_sensitive_required","timing_full_length_required","timing_not_secret_required","timing_one_based_required","timing_canonical_only_required"]) {
      expect(validateParticipantTimingClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["timing_queue_jump_opened","timing_random_opened","timing_reverse_opened"]) {
      expect(validateParticipantTimingClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(participantTimingSummary(c)).toContain("时序须在范围内时序不许重复时序不许有缺口时序以一为基且同形字须拒不许插队不许随机倒序");
  });

});
