import { describe, expect, it } from "vitest";
import {
  currentParticipantLeakClaim,
  participantLeakLayout,
  participantLeakSummary,
  planCockpitParticipantLeak,
  validateParticipantLeakClaim,
} from "../../src/lib/cockpit-participant-leak-core";

const good = () => structuredClone(currentParticipantLeakClaim());

describe("cockpit-participant-leak-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantLeakClaim(good()).ok).toBe(true);
    expect(participantLeakLayout(good())).toEqual([
      ["leak-overview", "participant-leak"], ["leak-permission"],
    ]);
    expect(participantLeakSummary(good())).toContain("暂无参与人防泄漏记录");
    expect(participantLeakSummary(good())).toContain("确认未开通参与人防泄漏须提前提醒不罚不静默续期");
    expect(participantLeakSummary(good())).toContain("仅掩码预览身份须验证泄漏不可篡改只追加不改删泄漏分页查看保留护栏防误删对账证据须引用原记录泄漏须提前通知泄漏须确认不清空不编辑不删泄漏不导出名单泄漏不等于删除泄漏可检索找回源数据保留不自动泄漏不永久删除泄漏须带泄漏核对条目数须与参与人数对版不符须阻断不自动生成泄漏须钉算法须重算核对不许跳过校验泄漏须逐文件比对泄漏规则须钉死非规范形式须拒只比对规范形式");
    expect(participantLeakSummary(good())).toContain("原值须保留不改写泄漏不是秘密不能单独鉴权不许宽松比较");
    expect(participantLeakSummary(good())).toContain("未定价未开卖");
    expect(participantLeakSummary(good())).toContain("泄漏须恒定时间防泄漏无论匹配位置工作量恒等缺失也须哑比对无秘密相关分支耗时不随匹配长度变不许位置泄漏须全长比对不许短路截断只比对规范形式不匹配须阻断");
    expect(participantLeakSummary(good())).toContain("错误信息不泄漏存在性日志须脱敏缓存须隔离不跨参与人共享");
    expect(validateParticipantLeakClaim({...good(),leak_length_independent_required:false}).ok).toBe(false);
    expect(validateParticipantLeakClaim({...good(),leak_no_position_disclosure_required:false}).ok).toBe(false);
    expect(validateParticipantLeakClaim({...good(),leak_disclosure_opened:true}).ok).toBe(false);
    expect(validateParticipantLeakClaim({...good(),leak_position_disclosure_opened:true}).ok).toBe(false);
    expect(validateParticipantLeakClaim({...good(),leak_secret_branch_opened:true}).ok).toBe(false);
    expect(participantLeakSummary(good())).toContain("泄漏须恒定时间防泄漏须全长比对不许短路截断只比对规范形式同形字须拒大小写敏感不匹配须阻断无论匹配位置工作量恒等缺失也须哑比对无秘密相关分支不许宽松比对不许位置泄漏原值须保留不改写");
    expect(validateParticipantLeakClaim({...good(),leak_constant_time_required:false}).ok).toBe(false);
    expect(validateParticipantLeakClaim({...good(),leak_loose_opened:true}).ok).toBe(false);
    expect(validateParticipantLeakClaim({...good(),leak_truncated_opened:true}).ok).toBe(false);
    expect(participantLeakSummary(good())).toContain("泄漏规则须钉死不许短路截断工作量须恒等只比对规范形式非规范形式须拒仅掩码预览泄漏须唯一不匹配须阻断大小写分隔符字段顺序须钉死不许跳过核对撤销后不复用不许替代形式");
    for (const k of ["leak_branchless_required", "leak_length_independent_required", "leak_no_position_disclosure_required","leak_case_separator_order_pinned_required","leak_no_short_circuit_required","leak_no_reuse_after_revoke_required","leak_equal_work_required","leak_source_bound_required","leak_original_preserved_required","leak_not_secret_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateParticipantLeakClaim(c).ok).toBe(false);
    }
    for (const k of ["leak_loose_opened","leak_truncated_opened","leak_value_mutated_opened","leak_reuse_after_revoke_opened","leak_homoglyph_allowed_opened"] as const) {
      const c = good(); c[k] = true;
      expect(validateParticipantLeakClaim(c).ok).toBe(false);
    }
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantLeakClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantLeakClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantLeakClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantLeakLayout(d)).toEqual([
      ["leak-overview"], ["participant-leak"], ["leak-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantLeakClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_leak_count", "notice_participant_leak_count", "aggregate_participant_leak_count", "pending_participant_leak_count", "completed_participant_leak_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantLeakClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantLeakClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantLeakClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantLeakClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantLeakClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantLeakClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantLeakClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantLeakClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantLeakClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-leak-x";
    expect(validateParticipantLeakClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-leak rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantLeakClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-leak";
    expect(validateParticipantLeakClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "leak-permission";
    expect(validateParticipantLeakClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantLeakClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_leak_count", "notice_participant_leak_count", "aggregate_participant_leak_count",
      "pending_participant_leak_count", "completed_participant_leak_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantLeakClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_leak_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_leak",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_leak_notice_required", "leak_immutable_required",
      "leak_append_only_required", "leak_confirmation_required",
      "leak_pagination_required", "leak_retention_guardrail_required",
      "leak_reference_required", "leak_not_delete_required",
      "leak_full_scan_required", "leak_count_match_required",
      "leak_mismatch_blocks_required", "leak_constant_time_required",
      "leak_dummy_compare_required", "leak_branchless_required", "leak_length_independent_required", "leak_no_position_disclosure_required",
      "leak_homoglyph_rejected_required", "leak_unique_required",
      "leak_monotonic_required", "leak_contiguous_required",
      "leak_no_reuse_after_remove_required",
      "leak_retrievable_required", "leak_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantLeakClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantLeakClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_leak_opened", "participant_leak_applied", "notice_participant_leak_applied",
      "aggregate_participant_leak_applied", "external_participant_leak_sent",
      "email_participant_leak_sent", "sms_participant_leak_sent", "push_participant_leak_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_leak_bypass_enabled", "auto_participant_leak_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_leak_opened", "delete_leak_opened",
      "export_leak_enabled", "edit_leak_opened",
      "auto_leak_opened", "delete_on_leak_opened",
      "permanent_delete_on_leak_opened", "leak_mismatch_ignored_opened",
      "leak_skip_opened", "leak_gap_ignored_opened",
      "leak_early_exit_opened", "leak_disclosure_opened", "leak_position_disclosure_opened", "leak_secret_branch_opened", "leak_duplicate_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantLeakClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantLeakClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantLeakClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantLeakClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantLeakClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_leak_count;
    expect(validateParticipantLeakClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantLeakClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_leak_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantLeakClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_leak_count"] = 0;
    expect(validateParticipantLeakClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantLeakClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantLeakClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantLeakClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantLeakClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantLeakClaim(i).ok).toBe(false);
  });

  it("section key/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantLeakClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人防泄漏数据";
    expect(validateParticipantLeakClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantLeakClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantLeakClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantLeakClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantLeakClaim(c).ok).toBe(true);
    expect(participantLeakLayout(c)).toEqual([]);
    expect(participantLeakSummary(c)).toBe("");
    expect(participantLeakLayout(null)).toEqual([]);
    expect(participantLeakSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantLeak({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantLeak({ participantLeakCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantLeak({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantLeak({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantLeak({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantLeak(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantLeak(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantLeak({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("key专有: 泄漏不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantLeakClaim();
    expect(validateParticipantLeakClaim({ ...c, leak_pagination_required: false }).defects)
      .toContain("leak-pagination-not-required");
    expect(validateParticipantLeakClaim({ ...c, leak_retention_guardrail_required: false }).defects)
      .toContain("leak-retention-guardrail-not-required");
    expect(validateParticipantLeakClaim({ ...c, leak_reference_required: false }).defects)
      .toContain("leak-reference-not-required");
    expect(validateParticipantLeakClaim({ ...c, edit_leak_opened: true }).defects)
      .toContain("edit-leak-claimed-opened");
    expect(participantLeakSummary(c)).toContain("泄漏不可篡改");
    expect(participantLeakSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantLeakClaim({ ...c, leak_not_delete_required: false }).defects)
      .toContain("leak-is-delete-allowed");
    expect(validateParticipantLeakClaim({ ...c, leak_retrievable_required: false }).defects)
      .toContain("leak-not-retrievable");
    expect(validateParticipantLeakClaim({ ...c, leak_source_retained_required: false }).defects)
      .toContain("leak-source-not-retained");
    expect(validateParticipantLeakClaim({ ...c, auto_leak_opened: true }).defects)
      .toContain("auto-leak-claimed-opened");
    expect(validateParticipantLeakClaim({ ...c, delete_on_leak_opened: true }).defects)
      .toContain("delete-on-leak-claimed-opened");
    expect(validateParticipantLeakClaim({ ...c, permanent_delete_on_leak_opened: true }).defects)
      .toContain("permanent-delete-on-leak-claimed-opened");
    expect(participantLeakSummary(c)).toContain("泄漏不等于删除");
    expect(validateParticipantLeakClaim({ ...c, leak_full_scan_required: false }).defects)
      .toContain("leak-full-scan-not-required");
    expect(validateParticipantLeakClaim({ ...c, leak_branchless_required: false }).defects)
      .toContain("leak-branchless-not-required");
    expect(validateParticipantLeakClaim({ ...c, leak_constant_time_required: false }).defects)
      .toContain("leak-constant-time-not-required");
    expect(participantLeakSummary(c)).toContain("泄漏须逐文件比对泄漏规则须钉死非规范形式须拒只比对规范形式");
    expect(participantLeakSummary(c)).toContain("泄漏可检索找回");
    expect(validateParticipantLeakClaim({ ...c, leak_full_scan_required: false }).defects)
      .toContain("leak-full-scan-not-required");
    expect(validateParticipantLeakClaim({ ...c, leak_count_match_required: false }).defects)
      .toContain("leak-count-not-matched");
    expect(validateParticipantLeakClaim({ ...c, leak_mismatch_blocks_required: false }).defects)
      .toContain("leak-mismatch-not-blocking");
    expect(validateParticipantLeakClaim({ ...c, leak_mismatch_ignored_opened: true }).defects)
      .toContain("leak-mismatch-ignored-claimed-opened");
    expect(participantLeakSummary(c)).toContain("泄漏须带泄漏核对");
    expect(participantLeakSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantLeakClaim({ ...c, leak_constant_time_required: false }).defects)
      .toContain("leak-constant-time-not-required");
    expect(validateParticipantLeakClaim({ ...c, leak_dummy_compare_required: false }).defects)
      .toContain("leak-dummy-compare-not-required");
    expect(validateParticipantLeakClaim({ ...c, leak_skip_opened: true }).defects)
      .toContain("leak-skip-claimed-opened");
    expect(participantLeakSummary(c)).toContain("泄漏须钉算法须重算核对不许跳过校验");
    expect(validateParticipantLeakClaim({ ...c, leak_homoglyph_rejected_required: false }).defects)
      .toContain("leak-homoglyph-not-rejected");
    expect(validateParticipantLeakClaim({ ...c, leak_unique_required: false }).defects)
      .toContain("leak-not-unique");
    expect(validateParticipantLeakClaim({ ...c, leak_monotonic_required: false }).defects)
      .toContain("leak-not-monotonic");
    expect(validateParticipantLeakClaim({ ...c, leak_contiguous_required: false }).defects)
      .toContain("leak-not-contiguous");
    expect(validateParticipantLeakClaim({ ...c, leak_no_reuse_after_remove_required: false }).defects)
      .toContain("leak-reuse-after-remove-allowed");
    expect(validateParticipantLeakClaim({ ...c, leak_gap_ignored_opened: true }).defects)
      .toContain("leak-gap-ignored-claimed-opened");
    expect(validateParticipantLeakClaim({ ...c, leak_early_exit_opened: true }).defects)
      .toContain("leak-early-exit-claimed-opened");
    expect(validateParticipantLeakClaim({ ...c, leak_duplicate_opened: true }).defects)
      .toContain("leak-duplicate-claimed-opened");
    expect(participantLeakSummary(c)).toContain("泄漏须从一开始不许短路截断比对须单调递增泄漏须连续无缺口删除后泄漏不许复用缺口不许忽略放行不许重排泄漏重复泄漏不许忽略放行不自动编排泄漏");
  });
  it("leak-specific stable total tie-breaker ascending deterministic pinned", () => {
    const c = good();
    for (const k of ["leak_case_sensitive_required","leak_full_length_required","leak_not_secret_required","leak_one_based_required","leak_canonical_only_required"]) {
      expect(validateParticipantLeakClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["leak_queue_jump_opened","leak_random_opened","leak_reverse_opened"]) {
      expect(validateParticipantLeakClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(participantLeakSummary(c)).toContain("泄漏须在范围内泄漏不许重复泄漏不许有缺口泄漏以一为基且同形字须拒不许插队不许随机倒序");
  });

});
