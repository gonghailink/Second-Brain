import { describe, expect, it } from "vitest";
import {
  currentParticipantCompareClaim,
  participantCompareLayout,
  participantCompareSummary,
  planCockpitParticipantCompare,
  validateParticipantCompareClaim,
} from "../../src/lib/cockpit-participant-compare-core";

const good = () => structuredClone(currentParticipantCompareClaim());

describe("cockpit-participant-compare-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantCompareClaim(good()).ok).toBe(true);
    expect(participantCompareLayout(good())).toEqual([
      ["compare-overview", "participant-compare"], ["compare-permission"],
    ]);
    expect(participantCompareSummary(good())).toContain("暂无参与人比对记录");
    expect(participantCompareSummary(good())).toContain("确认未开通参与人比对须提前提醒不罚不静默续期");
    expect(participantCompareSummary(good())).toContain("仅掩码预览身份须验证比对不可篡改只追加不改删比对分页查看保留护栏防误删对账证据须引用原记录比对须提前通知比对须确认不清空不编辑不删比对不导出名单比对不等于删除比对可检索找回源数据保留不自动比对不永久删除比对须带比对核对条目数须与参与人数对版不符须阻断不自动生成比对比对须钉算法须重算核对不许跳过校验比对须逐文件比对比对规则须钉死非规范形式须拒只比对规范形式");
    expect(participantCompareSummary(good())).toContain("原值须保留不改写比对不是秘密不能单独鉴权不许宽松比较");
    expect(participantCompareSummary(good())).toContain("未定价未开卖");
    expect(participantCompareSummary(good())).toContain("比对须恒定时间防时序泄漏须全长比对不许短路截断只比对规范形式同形字须拒大小写敏感不匹配须阻断无论匹配位置工作量恒等缺失也须哑比对无秘密相关分支不许宽松比对不许位置泄漏原值须保留不改写");
    expect(validateParticipantCompareClaim({...good(),compare_constant_time_required:false}).ok).toBe(false);
    expect(validateParticipantCompareClaim({...good(),compare_loose_opened:true}).ok).toBe(false);
    expect(validateParticipantCompareClaim({...good(),compare_truncated_opened:true}).ok).toBe(false);
    expect(participantCompareSummary(good())).toContain("比对规则须钉死不许短路截断工作量须恒等只比对规范形式非规范形式须拒仅掩码预览比对须唯一不匹配须阻断大小写分隔符字段顺序须钉死不许跳过核对撤销后不复用不许替代形式");
    for (const k of ["compare_branchless_required","compare_case_separator_order_pinned_required","compare_no_short_circuit_required","compare_no_reuse_after_revoke_required","compare_equal_work_required","compare_source_bound_required","compare_original_preserved_required","compare_not_secret_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateParticipantCompareClaim(c).ok).toBe(false);
    }
    for (const k of ["compare_loose_opened","compare_truncated_opened","compare_value_mutated_opened","compare_reuse_after_revoke_opened","compare_homoglyph_allowed_opened"] as const) {
      const c = good(); c[k] = true;
      expect(validateParticipantCompareClaim(c).ok).toBe(false);
    }
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantCompareClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantCompareClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantCompareClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantCompareLayout(d)).toEqual([
      ["compare-overview"], ["participant-compare"], ["compare-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantCompareClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_compare_count", "notice_participant_compare_count", "aggregate_participant_compare_count", "pending_participant_compare_count", "completed_participant_compare_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantCompareClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantCompareClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantCompareClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantCompareClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantCompareClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantCompareClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantCompareClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantCompareClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantCompareClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-compare-x";
    expect(validateParticipantCompareClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-compare rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantCompareClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-compare";
    expect(validateParticipantCompareClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "compare-permission";
    expect(validateParticipantCompareClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantCompareClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_compare_count", "notice_participant_compare_count", "aggregate_participant_compare_count",
      "pending_participant_compare_count", "completed_participant_compare_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantCompareClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_compare_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_compare",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_compare_notice_required", "compare_immutable_required",
      "compare_append_only_required", "compare_confirmation_required",
      "compare_pagination_required", "compare_retention_guardrail_required",
      "compare_reference_required", "compare_not_delete_required",
      "compare_full_scan_required", "compare_count_match_required",
      "compare_mismatch_blocks_required", "compare_constant_time_required",
      "compare_dummy_compare_required", "compare_branchless_required",
      "compare_homoglyph_rejected_required", "compare_unique_required",
      "compare_monotonic_required", "compare_contiguous_required",
      "compare_no_reuse_after_remove_required",
      "compare_retrievable_required", "compare_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantCompareClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantCompareClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_compare_opened", "participant_compare_applied", "notice_participant_compare_applied",
      "aggregate_participant_compare_applied", "external_participant_compare_sent",
      "email_participant_compare_sent", "sms_participant_compare_sent", "push_participant_compare_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_compare_bypass_enabled", "auto_participant_compare_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_compare_opened", "delete_compare_opened",
      "export_compare_enabled", "edit_compare_opened",
      "auto_compare_opened", "delete_on_compare_opened",
      "permanent_delete_on_compare_opened", "compare_mismatch_ignored_opened",
      "compare_skip_opened", "compare_gap_ignored_opened",
      "compare_early_exit_opened", "compare_duplicate_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantCompareClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantCompareClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantCompareClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantCompareClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantCompareClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_compare_count;
    expect(validateParticipantCompareClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantCompareClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_compare_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantCompareClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_compare_count"] = 0;
    expect(validateParticipantCompareClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantCompareClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantCompareClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantCompareClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantCompareClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantCompareClaim(i).ok).toBe(false);
  });

  it("section key/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantCompareClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人比对数据";
    expect(validateParticipantCompareClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantCompareClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantCompareClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantCompareClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantCompareClaim(c).ok).toBe(true);
    expect(participantCompareLayout(c)).toEqual([]);
    expect(participantCompareSummary(c)).toBe("");
    expect(participantCompareLayout(null)).toEqual([]);
    expect(participantCompareSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantCompare({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantCompare({ participantCompareCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantCompare({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantCompare({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantCompare({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantCompare(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantCompare(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantCompare({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("key专有: 比对不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantCompareClaim();
    expect(validateParticipantCompareClaim({ ...c, compare_pagination_required: false }).defects)
      .toContain("compare-pagination-not-required");
    expect(validateParticipantCompareClaim({ ...c, compare_retention_guardrail_required: false }).defects)
      .toContain("compare-retention-guardrail-not-required");
    expect(validateParticipantCompareClaim({ ...c, compare_reference_required: false }).defects)
      .toContain("compare-reference-not-required");
    expect(validateParticipantCompareClaim({ ...c, edit_compare_opened: true }).defects)
      .toContain("edit-compare-claimed-opened");
    expect(participantCompareSummary(c)).toContain("比对不可篡改");
    expect(participantCompareSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantCompareClaim({ ...c, compare_not_delete_required: false }).defects)
      .toContain("compare-is-delete-allowed");
    expect(validateParticipantCompareClaim({ ...c, compare_retrievable_required: false }).defects)
      .toContain("compare-not-retrievable");
    expect(validateParticipantCompareClaim({ ...c, compare_source_retained_required: false }).defects)
      .toContain("compare-source-not-retained");
    expect(validateParticipantCompareClaim({ ...c, auto_compare_opened: true }).defects)
      .toContain("auto-compare-claimed-opened");
    expect(validateParticipantCompareClaim({ ...c, delete_on_compare_opened: true }).defects)
      .toContain("delete-on-compare-claimed-opened");
    expect(validateParticipantCompareClaim({ ...c, permanent_delete_on_compare_opened: true }).defects)
      .toContain("permanent-delete-on-compare-claimed-opened");
    expect(participantCompareSummary(c)).toContain("比对不等于删除");
    expect(validateParticipantCompareClaim({ ...c, compare_full_scan_required: false }).defects)
      .toContain("compare-full-scan-not-required");
    expect(validateParticipantCompareClaim({ ...c, compare_branchless_required: false }).defects)
      .toContain("compare-branchless-not-required");
    expect(validateParticipantCompareClaim({ ...c, compare_constant_time_required: false }).defects)
      .toContain("compare-constant-time-not-required");
    expect(participantCompareSummary(c)).toContain("比对须逐文件比对比对规则须钉死非规范形式须拒只比对规范形式");
    expect(participantCompareSummary(c)).toContain("比对可检索找回");
    expect(validateParticipantCompareClaim({ ...c, compare_full_scan_required: false }).defects)
      .toContain("compare-full-scan-not-required");
    expect(validateParticipantCompareClaim({ ...c, compare_count_match_required: false }).defects)
      .toContain("compare-count-not-matched");
    expect(validateParticipantCompareClaim({ ...c, compare_mismatch_blocks_required: false }).defects)
      .toContain("compare-mismatch-not-blocking");
    expect(validateParticipantCompareClaim({ ...c, compare_mismatch_ignored_opened: true }).defects)
      .toContain("compare-mismatch-ignored-claimed-opened");
    expect(participantCompareSummary(c)).toContain("比对须带比对核对");
    expect(participantCompareSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantCompareClaim({ ...c, compare_constant_time_required: false }).defects)
      .toContain("compare-constant-time-not-required");
    expect(validateParticipantCompareClaim({ ...c, compare_dummy_compare_required: false }).defects)
      .toContain("compare-dummy-compare-not-required");
    expect(validateParticipantCompareClaim({ ...c, compare_skip_opened: true }).defects)
      .toContain("compare-skip-claimed-opened");
    expect(participantCompareSummary(c)).toContain("比对须钉算法须重算核对不许跳过校验");
    expect(validateParticipantCompareClaim({ ...c, compare_homoglyph_rejected_required: false }).defects)
      .toContain("compare-homoglyph-not-rejected");
    expect(validateParticipantCompareClaim({ ...c, compare_unique_required: false }).defects)
      .toContain("compare-not-unique");
    expect(validateParticipantCompareClaim({ ...c, compare_monotonic_required: false }).defects)
      .toContain("compare-not-monotonic");
    expect(validateParticipantCompareClaim({ ...c, compare_contiguous_required: false }).defects)
      .toContain("compare-not-contiguous");
    expect(validateParticipantCompareClaim({ ...c, compare_no_reuse_after_remove_required: false }).defects)
      .toContain("compare-reuse-after-remove-allowed");
    expect(validateParticipantCompareClaim({ ...c, compare_gap_ignored_opened: true }).defects)
      .toContain("compare-gap-ignored-claimed-opened");
    expect(validateParticipantCompareClaim({ ...c, compare_early_exit_opened: true }).defects)
      .toContain("compare-early-exit-claimed-opened");
    expect(validateParticipantCompareClaim({ ...c, compare_duplicate_opened: true }).defects)
      .toContain("compare-duplicate-claimed-opened");
    expect(participantCompareSummary(c)).toContain("比对须从一开始不许短路截断比对须单调递增比对须连续无缺口删除后比对不许复用缺口不许忽略放行不许重排比对重复比对不许忽略放行不自动编排比对");
  });
  it("compare-specific stable total tie-breaker ascending deterministic pinned", () => {
    const c = good();
    for (const k of ["compare_case_sensitive_required","compare_full_length_required","compare_not_secret_required","compare_one_based_required","compare_canonical_only_required"]) {
      expect(validateParticipantCompareClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["compare_queue_jump_opened","compare_random_opened","compare_reverse_opened"]) {
      expect(validateParticipantCompareClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(participantCompareSummary(c)).toContain("比对须在范围内比对不许重复比对不许有缺口比对以一为基且同形字须拒不许插队不许随机倒序");
  });

});
