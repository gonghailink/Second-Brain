import { describe, expect, it } from "vitest";
import {
  currentParticipantCanonicalClaim,
  participantCanonicalLayout,
  participantCanonicalSummary,
  planCockpitParticipantCanonical,
  validateParticipantCanonicalClaim,
} from "../../src/lib/cockpit-participant-canonical-core";

const good = () => structuredClone(currentParticipantCanonicalClaim());

describe("cockpit-participant-canonical-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantCanonicalClaim(good()).ok).toBe(true);
    expect(participantCanonicalLayout(good())).toEqual([
      ["canonical-overview", "participant-canonical"], ["canonical-permission"],
    ]);
    expect(participantCanonicalSummary(good())).toContain("暂无参与人规范形式记录");
    expect(participantCanonicalSummary(good())).toContain("确认未开通参与人规范形式须提前提醒不罚不静默续期");
    expect(participantCanonicalSummary(good())).toContain("仅掩码预览身份须验证规范形式不可篡改只追加不改删规范形式分页查看保留护栏防误删对账证据须引用原记录规范形式须提前通知规范形式须确认不清空不编辑不删规范形式不导出名单规范形式不等于删除规范形式可检索找回源数据保留不自动规范形式不永久删除规范形式须带规范形式核对条目数须与参与人数对版不符须阻断不自动生成规范形式规范形式须钉算法须重算核对不许跳过校验规范形式须逐文件比对规范化规则须钉死非规范形式须拒比较只认规范形式");
    expect(participantCanonicalSummary(good())).toContain("原值须保留不改写规范形式不是秘密不能单独鉴权不许宽松比较");
    expect(participantCanonicalSummary(good())).toContain("未定价未开卖");
    expect(participantCanonicalSummary(good())).toContain("规范化规则须钉死唯一规范形式规范化须幂等比较只认规范形式非规范形式须拒仅掩码预览规范形式须唯一不匹配须阻断大小写分隔符字段顺序须钉死不许跳过核对撤销后不复用不许替代形式");
    for (const k of ["canonical_noncanonical_rejected_required","canonical_case_separator_order_pinned_required","canonical_single_form_required","canonical_no_reuse_after_revoke_required","canonical_idempotent_required","canonical_source_bound_required","canonical_original_preserved_required","canonical_not_secret_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateParticipantCanonicalClaim(c).ok).toBe(false);
    }
    for (const k of ["canonical_loose_compare_opened","canonical_noncanonical_allowed_opened","canonical_value_mutated_opened","canonical_reuse_after_revoke_opened","canonical_case_insensitive_opened"] as const) {
      const c = good(); c[k] = true;
      expect(validateParticipantCanonicalClaim(c).ok).toBe(false);
    }
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantCanonicalClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantCanonicalClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantCanonicalClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantCanonicalLayout(d)).toEqual([
      ["canonical-overview"], ["participant-canonical"], ["canonical-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantCanonicalClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_canonical_count", "notice_participant_canonical_count", "aggregate_participant_canonical_count", "pending_participant_canonical_count", "completed_participant_canonical_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantCanonicalClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantCanonicalClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantCanonicalClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantCanonicalClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantCanonicalClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantCanonicalClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantCanonicalClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantCanonicalClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantCanonicalClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-canonical-x";
    expect(validateParticipantCanonicalClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-canonical rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantCanonicalClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-canonical";
    expect(validateParticipantCanonicalClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "canonical-permission";
    expect(validateParticipantCanonicalClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantCanonicalClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_canonical_count", "notice_participant_canonical_count", "aggregate_participant_canonical_count",
      "pending_participant_canonical_count", "completed_participant_canonical_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantCanonicalClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_canonical_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_canonical",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_canonical_notice_required", "canonical_immutable_required",
      "canonical_append_only_required", "canonical_confirmation_required",
      "canonical_pagination_required", "canonical_retention_guardrail_required",
      "canonical_reference_required", "canonical_not_delete_required",
      "canonical_compare_required", "canonical_count_match_required",
      "canonical_mismatch_blocks_required", "canonical_normalization_pinned_required",
      "canonical_comparison_required", "canonical_noncanonical_rejected_required",
      "canonical_start_one_required", "canonical_unique_required",
      "canonical_monotonic_required", "canonical_contiguous_required",
      "canonical_no_reuse_after_remove_required",
      "canonical_retrievable_required", "canonical_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantCanonicalClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantCanonicalClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_canonical_opened", "participant_canonical_applied", "notice_participant_canonical_applied",
      "aggregate_participant_canonical_applied", "external_participant_canonical_sent",
      "email_participant_canonical_sent", "sms_participant_canonical_sent", "push_participant_canonical_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_canonical_bypass_enabled", "auto_participant_canonical_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_canonical_opened", "delete_canonical_opened",
      "export_canonical_enabled", "edit_canonical_opened",
      "auto_canonical_opened", "delete_on_canonical_opened",
      "permanent_delete_on_canonical_opened", "canonical_mismatch_ignored_opened",
      "canonical_skip_opened", "canonical_gap_ignored_opened",
      "canonical_recanonical_opened", "canonical_duplicate_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantCanonicalClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantCanonicalClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantCanonicalClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantCanonicalClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantCanonicalClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_canonical_count;
    expect(validateParticipantCanonicalClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantCanonicalClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_canonical_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantCanonicalClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_canonical_count"] = 0;
    expect(validateParticipantCanonicalClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantCanonicalClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantCanonicalClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantCanonicalClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantCanonicalClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantCanonicalClaim(i).ok).toBe(false);
  });

  it("section key/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantCanonicalClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人规范形式数据";
    expect(validateParticipantCanonicalClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantCanonicalClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantCanonicalClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantCanonicalClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantCanonicalClaim(c).ok).toBe(true);
    expect(participantCanonicalLayout(c)).toEqual([]);
    expect(participantCanonicalSummary(c)).toBe("");
    expect(participantCanonicalLayout(null)).toEqual([]);
    expect(participantCanonicalSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantCanonical({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantCanonical({ participantCanonicalCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantCanonical({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantCanonical({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantCanonical({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantCanonical(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantCanonical(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantCanonical({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("key专有: 规范形式不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantCanonicalClaim();
    expect(validateParticipantCanonicalClaim({ ...c, canonical_pagination_required: false }).defects)
      .toContain("canonical-pagination-not-required");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_retention_guardrail_required: false }).defects)
      .toContain("canonical-retention-guardrail-not-required");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_reference_required: false }).defects)
      .toContain("canonical-reference-not-required");
    expect(validateParticipantCanonicalClaim({ ...c, edit_canonical_opened: true }).defects)
      .toContain("edit-canonical-claimed-opened");
    expect(participantCanonicalSummary(c)).toContain("规范形式不可篡改");
    expect(participantCanonicalSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_not_delete_required: false }).defects)
      .toContain("canonical-is-delete-allowed");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_retrievable_required: false }).defects)
      .toContain("canonical-not-retrievable");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_source_retained_required: false }).defects)
      .toContain("canonical-source-not-retained");
    expect(validateParticipantCanonicalClaim({ ...c, auto_canonical_opened: true }).defects)
      .toContain("auto-canonical-claimed-opened");
    expect(validateParticipantCanonicalClaim({ ...c, delete_on_canonical_opened: true }).defects)
      .toContain("delete-on-canonical-claimed-opened");
    expect(validateParticipantCanonicalClaim({ ...c, permanent_delete_on_canonical_opened: true }).defects)
      .toContain("permanent-delete-on-canonical-claimed-opened");
    expect(participantCanonicalSummary(c)).toContain("规范形式不等于删除");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_compare_required: false }).defects)
      .toContain("canonical-compare-not-required");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_noncanonical_rejected_required: false }).defects)
      .toContain("canonical-value-claimed-shown");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_normalization_pinned_required: false }).defects)
      .toContain("canonical-algorithm-not-pinned");
    expect(participantCanonicalSummary(c)).toContain("规范形式须逐文件比对规范化规则须钉死非规范形式须拒比较只认规范形式");
    expect(participantCanonicalSummary(c)).toContain("规范形式可检索找回");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_compare_required: false }).defects)
      .toContain("canonical-compare-not-required");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_count_match_required: false }).defects)
      .toContain("canonical-count-not-matched");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_mismatch_blocks_required: false }).defects)
      .toContain("canonical-mismatch-not-blocking");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_mismatch_ignored_opened: true }).defects)
      .toContain("canonical-mismatch-ignored-claimed-opened");
    expect(participantCanonicalSummary(c)).toContain("规范形式须带规范形式核对");
    expect(participantCanonicalSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_normalization_pinned_required: false }).defects)
      .toContain("canonical-algorithm-not-pinned");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_comparison_required: false }).defects)
      .toContain("canonical-recompute-not-required");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_skip_opened: true }).defects)
      .toContain("canonical-skip-claimed-opened");
    expect(participantCanonicalSummary(c)).toContain("规范形式须钉算法须重算核对不许跳过校验");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_start_one_required: false }).defects)
      .toContain("canonical-not-start-one");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_unique_required: false }).defects)
      .toContain("canonical-not-unique");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_monotonic_required: false }).defects)
      .toContain("canonical-not-monotonic");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_contiguous_required: false }).defects)
      .toContain("canonical-not-contiguous");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_no_reuse_after_remove_required: false }).defects)
      .toContain("canonical-reuse-after-remove-allowed");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_gap_ignored_opened: true }).defects)
      .toContain("canonical-gap-ignored-claimed-opened");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_recanonical_opened: true }).defects)
      .toContain("canonical-recanonical-claimed-opened");
    expect(validateParticipantCanonicalClaim({ ...c, canonical_duplicate_opened: true }).defects)
      .toContain("canonical-duplicate-claimed-opened");
    expect(participantCanonicalSummary(c)).toContain("规范形式须从一开始规范形式须唯一规范形式须单调递增规范形式须连续无缺口删除后规范形式不许复用缺口不许忽略放行不许重排规范形式重复规范形式不许忽略放行不自动编排规范形式");
  });
  it("canonical-specific stable total tie-breaker ascending deterministic pinned", () => {
    const c = good();
    for (const k of ["canonical_within_range_required","canonical_no_duplicate_required","canonical_no_gap_required","canonical_one_based_required","canonical_exact_required"]) {
      expect(validateParticipantCanonicalClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["canonical_queue_jump_opened","canonical_random_opened","canonical_reverse_opened"]) {
      expect(validateParticipantCanonicalClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(participantCanonicalSummary(c)).toContain("规范形式须在范围内规范形式不许重复规范形式不许有缺口规范形式以一为基且须精确不许插队不许随机倒序");
  });

});
