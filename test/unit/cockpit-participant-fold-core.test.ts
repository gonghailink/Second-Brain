import { describe, expect, it } from "vitest";
import {
  currentParticipantFoldClaim,
  participantFoldLayout,
  participantFoldSummary,
  planCockpitParticipantFold,
  validateParticipantFoldClaim,
} from "../../src/lib/cockpit-participant-fold-core";

const good = () => structuredClone(currentParticipantFoldClaim());

describe("cockpit-participant-fold-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantFoldClaim(good()).ok).toBe(true);
    expect(participantFoldLayout(good())).toEqual([
      ["fold-overview", "participant-fold"], ["fold-permission"],
    ]);
    expect(participantFoldSummary(good())).toContain("暂无参与人折叠记录");
    expect(participantFoldSummary(good())).toContain("确认未开通参与人折叠须提前提醒不罚不静默续期");
    expect(participantFoldSummary(good())).toContain("仅掩码预览身份须验证折叠不可篡改只追加不改删折叠分页查看保留护栏防误删对账证据须引用原记录折叠须提前通知折叠须确认不清空不编辑不删折叠不导出名单折叠不等于删除折叠可检索找回源数据保留不自动折叠不永久删除折叠须带折叠核对条目数须与参与人数对版不符须阻断不自动生成折叠折叠须钉算法须重算核对不许跳过校验折叠须逐文件比对折叠规则须钉死非折叠须拒比较只认折叠");
    expect(participantFoldSummary(good())).toContain("原值须保留不改写折叠不是秘密不能单独鉴权不许宽松比较");
    expect(participantFoldSummary(good())).toContain("未定价未开卖");
    expect(participantFoldSummary(good())).toContain("折叠表须钉死形式钉死NFKC零宽须剥离首尾空白须修剪同形字须折叠大小写须折叠折叠须幂等原值须保留不改写只供比对");
    expect(validateParticipantFoldClaim({...good(),fold_table_pinned_required:false}).ok).toBe(false);
    expect(validateParticipantFoldClaim({...good(),fold_freeform_opened:true}).ok).toBe(false);
    expect(validateParticipantFoldClaim({...good(),fold_whitespace_allowed_opened:true}).ok).toBe(false);
    expect(participantFoldSummary(good())).toContain("折叠规则须钉死多对一碰撞不许忽略放行折叠须幂等比较只认折叠非折叠须拒仅掩码预览折叠须唯一不匹配须阻断大小写分隔符字段顺序须钉死不许跳过核对撤销后不复用不许替代形式");
    for (const k of ["fold_whitespace_trimmed_required","fold_case_separator_order_pinned_required","fold_collision_not_ignored_required","fold_no_reuse_after_revoke_required","fold_idempotent_required","fold_source_bound_required","fold_original_preserved_required","fold_not_secret_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateParticipantFoldClaim(c).ok).toBe(false);
    }
    for (const k of ["fold_freeform_opened","fold_whitespace_allowed_opened","fold_value_mutated_opened","fold_reuse_after_revoke_opened","fold_homoglyph_allowed_opened"] as const) {
      const c = good(); c[k] = true;
      expect(validateParticipantFoldClaim(c).ok).toBe(false);
    }
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantFoldClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantFoldClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantFoldClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantFoldLayout(d)).toEqual([
      ["fold-overview"], ["participant-fold"], ["fold-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantFoldClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_fold_count", "notice_participant_fold_count", "aggregate_participant_fold_count", "pending_participant_fold_count", "completed_participant_fold_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantFoldClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantFoldClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantFoldClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantFoldClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantFoldClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantFoldClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantFoldClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantFoldClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantFoldClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-fold-x";
    expect(validateParticipantFoldClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-fold rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantFoldClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-fold";
    expect(validateParticipantFoldClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "fold-permission";
    expect(validateParticipantFoldClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantFoldClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_fold_count", "notice_participant_fold_count", "aggregate_participant_fold_count",
      "pending_participant_fold_count", "completed_participant_fold_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantFoldClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_fold_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_fold",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_fold_notice_required", "fold_immutable_required",
      "fold_append_only_required", "fold_confirmation_required",
      "fold_pagination_required", "fold_retention_guardrail_required",
      "fold_reference_required", "fold_not_delete_required",
      "fold_compare_required", "fold_count_match_required",
      "fold_mismatch_blocks_required", "fold_table_pinned_required",
      "fold_zero_width_stripped_required", "fold_whitespace_trimmed_required",
      "fold_homoglyph_folded_required", "fold_unique_required",
      "fold_monotonic_required", "fold_contiguous_required",
      "fold_no_reuse_after_remove_required",
      "fold_retrievable_required", "fold_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantFoldClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantFoldClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_fold_opened", "participant_fold_applied", "notice_participant_fold_applied",
      "aggregate_participant_fold_applied", "external_participant_fold_sent",
      "email_participant_fold_sent", "sms_participant_fold_sent", "push_participant_fold_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_fold_bypass_enabled", "auto_participant_fold_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_fold_opened", "delete_fold_opened",
      "export_fold_enabled", "edit_fold_opened",
      "auto_fold_opened", "delete_on_fold_opened",
      "permanent_delete_on_fold_opened", "fold_mismatch_ignored_opened",
      "fold_skip_opened", "fold_gap_ignored_opened",
      "fold_refold_opened", "fold_duplicate_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantFoldClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantFoldClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantFoldClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantFoldClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantFoldClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_fold_count;
    expect(validateParticipantFoldClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantFoldClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_fold_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantFoldClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_fold_count"] = 0;
    expect(validateParticipantFoldClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantFoldClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantFoldClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantFoldClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantFoldClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantFoldClaim(i).ok).toBe(false);
  });

  it("section key/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantFoldClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人折叠数据";
    expect(validateParticipantFoldClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantFoldClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantFoldClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantFoldClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantFoldClaim(c).ok).toBe(true);
    expect(participantFoldLayout(c)).toEqual([]);
    expect(participantFoldSummary(c)).toBe("");
    expect(participantFoldLayout(null)).toEqual([]);
    expect(participantFoldSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantFold({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantFold({ participantFoldCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantFold({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantFold({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantFold({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantFold(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantFold(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantFold({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("key专有: 折叠不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantFoldClaim();
    expect(validateParticipantFoldClaim({ ...c, fold_pagination_required: false }).defects)
      .toContain("fold-pagination-not-required");
    expect(validateParticipantFoldClaim({ ...c, fold_retention_guardrail_required: false }).defects)
      .toContain("fold-retention-guardrail-not-required");
    expect(validateParticipantFoldClaim({ ...c, fold_reference_required: false }).defects)
      .toContain("fold-reference-not-required");
    expect(validateParticipantFoldClaim({ ...c, edit_fold_opened: true }).defects)
      .toContain("edit-fold-claimed-opened");
    expect(participantFoldSummary(c)).toContain("折叠不可篡改");
    expect(participantFoldSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantFoldClaim({ ...c, fold_not_delete_required: false }).defects)
      .toContain("fold-is-delete-allowed");
    expect(validateParticipantFoldClaim({ ...c, fold_retrievable_required: false }).defects)
      .toContain("fold-not-retrievable");
    expect(validateParticipantFoldClaim({ ...c, fold_source_retained_required: false }).defects)
      .toContain("fold-source-not-retained");
    expect(validateParticipantFoldClaim({ ...c, auto_fold_opened: true }).defects)
      .toContain("auto-fold-claimed-opened");
    expect(validateParticipantFoldClaim({ ...c, delete_on_fold_opened: true }).defects)
      .toContain("delete-on-fold-claimed-opened");
    expect(validateParticipantFoldClaim({ ...c, permanent_delete_on_fold_opened: true }).defects)
      .toContain("permanent-delete-on-fold-claimed-opened");
    expect(participantFoldSummary(c)).toContain("折叠不等于删除");
    expect(validateParticipantFoldClaim({ ...c, fold_compare_required: false }).defects)
      .toContain("fold-compare-not-required");
    expect(validateParticipantFoldClaim({ ...c, fold_whitespace_trimmed_required: false }).defects)
      .toContain("fold-value-claimed-shown");
    expect(validateParticipantFoldClaim({ ...c, fold_table_pinned_required: false }).defects)
      .toContain("fold-algorithm-not-pinned");
    expect(participantFoldSummary(c)).toContain("折叠须逐文件比对折叠规则须钉死非折叠须拒比较只认折叠");
    expect(participantFoldSummary(c)).toContain("折叠可检索找回");
    expect(validateParticipantFoldClaim({ ...c, fold_compare_required: false }).defects)
      .toContain("fold-compare-not-required");
    expect(validateParticipantFoldClaim({ ...c, fold_count_match_required: false }).defects)
      .toContain("fold-count-not-matched");
    expect(validateParticipantFoldClaim({ ...c, fold_mismatch_blocks_required: false }).defects)
      .toContain("fold-mismatch-not-blocking");
    expect(validateParticipantFoldClaim({ ...c, fold_mismatch_ignored_opened: true }).defects)
      .toContain("fold-mismatch-ignored-claimed-opened");
    expect(participantFoldSummary(c)).toContain("折叠须带折叠核对");
    expect(participantFoldSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantFoldClaim({ ...c, fold_table_pinned_required: false }).defects)
      .toContain("fold-algorithm-not-pinned");
    expect(validateParticipantFoldClaim({ ...c, fold_zero_width_stripped_required: false }).defects)
      .toContain("fold-recompute-not-required");
    expect(validateParticipantFoldClaim({ ...c, fold_skip_opened: true }).defects)
      .toContain("fold-skip-claimed-opened");
    expect(participantFoldSummary(c)).toContain("折叠须钉算法须重算核对不许跳过校验");
    expect(validateParticipantFoldClaim({ ...c, fold_homoglyph_folded_required: false }).defects)
      .toContain("fold-not-start-one");
    expect(validateParticipantFoldClaim({ ...c, fold_unique_required: false }).defects)
      .toContain("fold-not-unique");
    expect(validateParticipantFoldClaim({ ...c, fold_monotonic_required: false }).defects)
      .toContain("fold-not-monotonic");
    expect(validateParticipantFoldClaim({ ...c, fold_contiguous_required: false }).defects)
      .toContain("fold-not-contiguous");
    expect(validateParticipantFoldClaim({ ...c, fold_no_reuse_after_remove_required: false }).defects)
      .toContain("fold-reuse-after-remove-allowed");
    expect(validateParticipantFoldClaim({ ...c, fold_gap_ignored_opened: true }).defects)
      .toContain("fold-gap-ignored-claimed-opened");
    expect(validateParticipantFoldClaim({ ...c, fold_refold_opened: true }).defects)
      .toContain("fold-refold-claimed-opened");
    expect(validateParticipantFoldClaim({ ...c, fold_duplicate_opened: true }).defects)
      .toContain("fold-duplicate-claimed-opened");
    expect(participantFoldSummary(c)).toContain("折叠须从一开始多对一碰撞不许忽略放行折叠须单调递增折叠须连续无缺口删除后折叠不许复用缺口不许忽略放行不许重排折叠重复折叠不许忽略放行不自动编排折叠");
  });
  it("fold-specific stable total tie-breaker ascending deterministic pinned", () => {
    const c = good();
    for (const k of ["fold_case_folded_required","fold_compare_only_required","fold_not_secret_required","fold_one_based_required","fold_fullwidth_folded_required"]) {
      expect(validateParticipantFoldClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["fold_queue_jump_opened","fold_random_opened","fold_reverse_opened"]) {
      expect(validateParticipantFoldClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(participantFoldSummary(c)).toContain("折叠须在范围内折叠不许重复折叠不许有缺口折叠以一为基且全角须折叠不许插队不许随机倒序");
  });

});
