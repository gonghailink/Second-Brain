import { describe, expect, it } from "vitest";
import {
  currentParticipantNormalizeClaim,
  participantNormalizeLayout,
  participantNormalizeSummary,
  planCockpitParticipantNormalize,
  validateParticipantNormalizeClaim,
} from "../../src/lib/cockpit-participant-normalize-core";

const good = () => structuredClone(currentParticipantNormalizeClaim());

describe("cockpit-participant-normalize-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantNormalizeClaim(good()).ok).toBe(true);
    expect(participantNormalizeLayout(good())).toEqual([
      ["normalize-overview", "participant-normalize"], ["normalize-permission"],
    ]);
    expect(participantNormalizeSummary(good())).toContain("暂无参与人规范化记录");
    expect(participantNormalizeSummary(good())).toContain("确认未开通参与人规范化须提前提醒不罚不静默续期");
    expect(participantNormalizeSummary(good())).toContain("仅掩码预览身份须验证规范化不可篡改只追加不改删规范化分页查看保留护栏防误删对账证据须引用原记录规范化须提前通知规范化须确认不清空不编辑不删规范化不导出名单规范化不等于删除规范化可检索找回源数据保留不自动规范化不永久删除规范化须带规范化核对条目数须与参与人数对版不符须阻断不自动生成规范化规范化须钉算法须重算核对不许跳过校验规范化须逐文件比对规范化规则须钉死非规范化须拒比较只认规范化");
    expect(participantNormalizeSummary(good())).toContain("原值须保留不改写规范化不是秘密不能单独鉴权不许宽松比较");
    expect(participantNormalizeSummary(good())).toContain("未定价未开卖");
    expect(participantNormalizeSummary(good())).toContain("形式钉死NFKC零宽须剥离首尾空白须修剪同形字须折叠大小写须保留规范化须幂等原值须保留不改写只供比对");
    expect(validateParticipantNormalizeClaim({...good(),normalize_form_pinned_required:false}).ok).toBe(false);
    expect(validateParticipantNormalizeClaim({...good(),normalize_freeform_opened:true}).ok).toBe(false);
    expect(validateParticipantNormalizeClaim({...good(),normalize_whitespace_allowed_opened:true}).ok).toBe(false);
    expect(participantNormalizeSummary(good())).toContain("规范化规则须钉死唯一规范化规范化须幂等比较只认规范化非规范化须拒仅掩码预览规范化须唯一不匹配须阻断大小写分隔符字段顺序须钉死不许跳过核对撤销后不复用不许替代形式");
    for (const k of ["normalize_whitespace_trimmed_required","normalize_case_separator_order_pinned_required","normalize_single_form_required","normalize_no_reuse_after_revoke_required","normalize_idempotent_required","normalize_source_bound_required","normalize_original_preserved_required","normalize_not_secret_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateParticipantNormalizeClaim(c).ok).toBe(false);
    }
    for (const k of ["normalize_freeform_opened","normalize_whitespace_allowed_opened","normalize_value_mutated_opened","normalize_reuse_after_revoke_opened","normalize_homoglyph_allowed_opened"] as const) {
      const c = good(); c[k] = true;
      expect(validateParticipantNormalizeClaim(c).ok).toBe(false);
    }
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantNormalizeClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantNormalizeClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantNormalizeClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantNormalizeLayout(d)).toEqual([
      ["normalize-overview"], ["participant-normalize"], ["normalize-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantNormalizeClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_normalize_count", "notice_participant_normalize_count", "aggregate_participant_normalize_count", "pending_participant_normalize_count", "completed_participant_normalize_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantNormalizeClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantNormalizeClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantNormalizeClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantNormalizeClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantNormalizeClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantNormalizeClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantNormalizeClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantNormalizeClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantNormalizeClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-normalize-x";
    expect(validateParticipantNormalizeClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-normalize rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantNormalizeClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-normalize";
    expect(validateParticipantNormalizeClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "normalize-permission";
    expect(validateParticipantNormalizeClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantNormalizeClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_normalize_count", "notice_participant_normalize_count", "aggregate_participant_normalize_count",
      "pending_participant_normalize_count", "completed_participant_normalize_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantNormalizeClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_normalize_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_normalize",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_normalize_notice_required", "normalize_immutable_required",
      "normalize_append_only_required", "normalize_confirmation_required",
      "normalize_pagination_required", "normalize_retention_guardrail_required",
      "normalize_reference_required", "normalize_not_delete_required",
      "normalize_compare_required", "normalize_count_match_required",
      "normalize_mismatch_blocks_required", "normalize_form_pinned_required",
      "normalize_zero_width_stripped_required", "normalize_whitespace_trimmed_required",
      "normalize_homoglyph_folded_required", "normalize_unique_required",
      "normalize_monotonic_required", "normalize_contiguous_required",
      "normalize_no_reuse_after_remove_required",
      "normalize_retrievable_required", "normalize_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantNormalizeClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantNormalizeClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_normalize_opened", "participant_normalize_applied", "notice_participant_normalize_applied",
      "aggregate_participant_normalize_applied", "external_participant_normalize_sent",
      "email_participant_normalize_sent", "sms_participant_normalize_sent", "push_participant_normalize_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_normalize_bypass_enabled", "auto_participant_normalize_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_normalize_opened", "delete_normalize_opened",
      "export_normalize_enabled", "edit_normalize_opened",
      "auto_normalize_opened", "delete_on_normalize_opened",
      "permanent_delete_on_normalize_opened", "normalize_mismatch_ignored_opened",
      "normalize_skip_opened", "normalize_gap_ignored_opened",
      "normalize_renormalize_opened", "normalize_duplicate_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantNormalizeClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantNormalizeClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantNormalizeClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantNormalizeClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantNormalizeClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_normalize_count;
    expect(validateParticipantNormalizeClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantNormalizeClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_normalize_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantNormalizeClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_normalize_count"] = 0;
    expect(validateParticipantNormalizeClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantNormalizeClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantNormalizeClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantNormalizeClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantNormalizeClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantNormalizeClaim(i).ok).toBe(false);
  });

  it("section key/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantNormalizeClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人规范化数据";
    expect(validateParticipantNormalizeClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantNormalizeClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantNormalizeClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantNormalizeClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantNormalizeClaim(c).ok).toBe(true);
    expect(participantNormalizeLayout(c)).toEqual([]);
    expect(participantNormalizeSummary(c)).toBe("");
    expect(participantNormalizeLayout(null)).toEqual([]);
    expect(participantNormalizeSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantNormalize({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantNormalize({ participantNormalizeCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantNormalize({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantNormalize({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantNormalize({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantNormalize(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantNormalize(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantNormalize({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("key专有: 规范化不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantNormalizeClaim();
    expect(validateParticipantNormalizeClaim({ ...c, normalize_pagination_required: false }).defects)
      .toContain("normalize-pagination-not-required");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_retention_guardrail_required: false }).defects)
      .toContain("normalize-retention-guardrail-not-required");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_reference_required: false }).defects)
      .toContain("normalize-reference-not-required");
    expect(validateParticipantNormalizeClaim({ ...c, edit_normalize_opened: true }).defects)
      .toContain("edit-normalize-claimed-opened");
    expect(participantNormalizeSummary(c)).toContain("规范化不可篡改");
    expect(participantNormalizeSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_not_delete_required: false }).defects)
      .toContain("normalize-is-delete-allowed");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_retrievable_required: false }).defects)
      .toContain("normalize-not-retrievable");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_source_retained_required: false }).defects)
      .toContain("normalize-source-not-retained");
    expect(validateParticipantNormalizeClaim({ ...c, auto_normalize_opened: true }).defects)
      .toContain("auto-normalize-claimed-opened");
    expect(validateParticipantNormalizeClaim({ ...c, delete_on_normalize_opened: true }).defects)
      .toContain("delete-on-normalize-claimed-opened");
    expect(validateParticipantNormalizeClaim({ ...c, permanent_delete_on_normalize_opened: true }).defects)
      .toContain("permanent-delete-on-normalize-claimed-opened");
    expect(participantNormalizeSummary(c)).toContain("规范化不等于删除");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_compare_required: false }).defects)
      .toContain("normalize-compare-not-required");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_whitespace_trimmed_required: false }).defects)
      .toContain("normalize-value-claimed-shown");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_form_pinned_required: false }).defects)
      .toContain("normalize-algorithm-not-pinned");
    expect(participantNormalizeSummary(c)).toContain("规范化须逐文件比对规范化规则须钉死非规范化须拒比较只认规范化");
    expect(participantNormalizeSummary(c)).toContain("规范化可检索找回");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_compare_required: false }).defects)
      .toContain("normalize-compare-not-required");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_count_match_required: false }).defects)
      .toContain("normalize-count-not-matched");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_mismatch_blocks_required: false }).defects)
      .toContain("normalize-mismatch-not-blocking");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_mismatch_ignored_opened: true }).defects)
      .toContain("normalize-mismatch-ignored-claimed-opened");
    expect(participantNormalizeSummary(c)).toContain("规范化须带规范化核对");
    expect(participantNormalizeSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_form_pinned_required: false }).defects)
      .toContain("normalize-algorithm-not-pinned");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_zero_width_stripped_required: false }).defects)
      .toContain("normalize-recompute-not-required");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_skip_opened: true }).defects)
      .toContain("normalize-skip-claimed-opened");
    expect(participantNormalizeSummary(c)).toContain("规范化须钉算法须重算核对不许跳过校验");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_homoglyph_folded_required: false }).defects)
      .toContain("normalize-not-start-one");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_unique_required: false }).defects)
      .toContain("normalize-not-unique");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_monotonic_required: false }).defects)
      .toContain("normalize-not-monotonic");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_contiguous_required: false }).defects)
      .toContain("normalize-not-contiguous");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_no_reuse_after_remove_required: false }).defects)
      .toContain("normalize-reuse-after-remove-allowed");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_gap_ignored_opened: true }).defects)
      .toContain("normalize-gap-ignored-claimed-opened");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_renormalize_opened: true }).defects)
      .toContain("normalize-renormalize-claimed-opened");
    expect(validateParticipantNormalizeClaim({ ...c, normalize_duplicate_opened: true }).defects)
      .toContain("normalize-duplicate-claimed-opened");
    expect(participantNormalizeSummary(c)).toContain("规范化须从一开始规范化须唯一规范化须单调递增规范化须连续无缺口删除后规范化不许复用缺口不许忽略放行不许重排规范化重复规范化不许忽略放行不自动编排规范化");
  });
  it("normalize-specific stable total tie-breaker ascending deterministic pinned", () => {
    const c = good();
    for (const k of ["normalize_case_preserved_required","normalize_compare_only_required","normalize_not_secret_required","normalize_one_based_required","normalize_exact_required"]) {
      expect(validateParticipantNormalizeClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["normalize_queue_jump_opened","normalize_random_opened","normalize_reverse_opened"]) {
      expect(validateParticipantNormalizeClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(participantNormalizeSummary(c)).toContain("规范化须在范围内规范化不许重复规范化不许有缺口规范化以一为基且须精确不许插队不许随机倒序");
  });

});
