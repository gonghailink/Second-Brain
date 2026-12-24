import { describe, expect, it } from "vitest";
import {
  currentParticipantSequenceClaim,
  participantSequenceLayout,
  participantSequenceSummary,
  planCockpitParticipantSequence,
  validateParticipantSequenceClaim,
} from "../../src/lib/cockpit-participant-sequence-core";

const good = () => structuredClone(currentParticipantSequenceClaim());

describe("cockpit-participant-sequence-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantSequenceClaim(good()).ok).toBe(true);
    expect(participantSequenceLayout(good())).toEqual([
      ["sequence-overview", "participant-sequence"], ["sequence-permission"],
    ]);
    expect(participantSequenceSummary(good())).toContain("暂无参与人序号记录");
    expect(participantSequenceSummary(good())).toContain("确认未开通参与人序号须提前提醒不罚不静默续期");
    expect(participantSequenceSummary(good())).toContain("仅掩码预览身份须验证序号不可篡改只追加不改删序号分页查看保留护栏防误删对账证据须引用原记录序号须提前通知序号须确认不清空不编辑不删序号不导出名单序号不等于删除序号可检索找回源数据保留不自动序号不永久删除序号须带哈希核对条目数须与参与人数对版不符须阻断不自动生成序号序号须钉算法须重算核对不许跳过校验序号须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantSequenceSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantSequenceClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantSequenceClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantSequenceClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantSequenceLayout(d)).toEqual([
      ["sequence-overview"], ["participant-sequence"], ["sequence-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantSequenceClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_sequence_count", "notice_participant_sequence_count", "aggregate_participant_sequence_count", "pending_participant_sequence_count", "completed_participant_sequence_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantSequenceClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantSequenceClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantSequenceClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantSequenceClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantSequenceClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantSequenceClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantSequenceClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantSequenceClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantSequenceClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-sequence-x";
    expect(validateParticipantSequenceClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-sequence rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantSequenceClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-sequence";
    expect(validateParticipantSequenceClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "sequence-permission";
    expect(validateParticipantSequenceClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantSequenceClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_sequence_count", "notice_participant_sequence_count", "aggregate_participant_sequence_count",
      "pending_participant_sequence_count", "completed_participant_sequence_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantSequenceClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_sequence_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_sequence",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_sequence_notice_required", "sequence_immutable_required",
      "sequence_append_only_required", "sequence_confirmation_required",
      "sequence_pagination_required", "sequence_retention_guardrail_required",
      "sequence_reference_required", "sequence_not_delete_required",
      "sequence_compare_required", "sequence_count_match_required",
      "sequence_mismatch_blocks_required", "sequence_algorithm_pinned_required",
      "sequence_recompute_required", "hash_value_not_shown_required",
      "sequence_start_one_required", "sequence_unique_required",
      "sequence_monotonic_required", "sequence_contiguous_required",
      "sequence_no_reuse_after_remove_required",
      "sequence_retrievable_required", "sequence_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantSequenceClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantSequenceClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_sequence_opened", "participant_sequence_applied", "notice_participant_sequence_applied",
      "aggregate_participant_sequence_applied", "external_participant_sequence_sent",
      "email_participant_sequence_sent", "sms_participant_sequence_sent", "push_participant_sequence_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_sequence_bypass_enabled", "auto_participant_sequence_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_sequence_opened", "delete_sequence_opened",
      "export_sequence_enabled", "edit_sequence_opened",
      "auto_sequence_opened", "delete_on_sequence_opened",
      "permanent_delete_on_sequence_opened", "sequence_mismatch_ignored_opened",
      "sequence_skip_opened", "sequence_gap_ignored_opened",
      "sequence_reorder_opened", "sequence_duplicate_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantSequenceClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantSequenceClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantSequenceClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantSequenceClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantSequenceClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_sequence_count;
    expect(validateParticipantSequenceClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantSequenceClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_sequence_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantSequenceClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_sequence_count"] = 0;
    expect(validateParticipantSequenceClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantSequenceClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantSequenceClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantSequenceClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantSequenceClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantSequenceClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantSequenceClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人序号数据";
    expect(validateParticipantSequenceClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantSequenceClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantSequenceClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantSequenceClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantSequenceClaim(c).ok).toBe(true);
    expect(participantSequenceLayout(c)).toEqual([]);
    expect(participantSequenceSummary(c)).toBe("");
    expect(participantSequenceLayout(null)).toEqual([]);
    expect(participantSequenceSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantSequence({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantSequence({ participantSequenceCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantSequence({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantSequence({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantSequence({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantSequence(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantSequence(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantSequence({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("sequence专有: 序号不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantSequenceClaim();
    expect(validateParticipantSequenceClaim({ ...c, sequence_pagination_required: false }).defects)
      .toContain("sequence-pagination-not-required");
    expect(validateParticipantSequenceClaim({ ...c, sequence_retention_guardrail_required: false }).defects)
      .toContain("sequence-retention-guardrail-not-required");
    expect(validateParticipantSequenceClaim({ ...c, sequence_reference_required: false }).defects)
      .toContain("sequence-reference-not-required");
    expect(validateParticipantSequenceClaim({ ...c, edit_sequence_opened: true }).defects)
      .toContain("edit-sequence-claimed-opened");
    expect(participantSequenceSummary(c)).toContain("序号不可篡改");
    expect(participantSequenceSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantSequenceClaim({ ...c, sequence_not_delete_required: false }).defects)
      .toContain("sequence-is-delete-allowed");
    expect(validateParticipantSequenceClaim({ ...c, sequence_retrievable_required: false }).defects)
      .toContain("sequence-not-retrievable");
    expect(validateParticipantSequenceClaim({ ...c, sequence_source_retained_required: false }).defects)
      .toContain("sequence-source-not-retained");
    expect(validateParticipantSequenceClaim({ ...c, auto_sequence_opened: true }).defects)
      .toContain("auto-sequence-claimed-opened");
    expect(validateParticipantSequenceClaim({ ...c, delete_on_sequence_opened: true }).defects)
      .toContain("delete-on-sequence-claimed-opened");
    expect(validateParticipantSequenceClaim({ ...c, permanent_delete_on_sequence_opened: true }).defects)
      .toContain("permanent-delete-on-sequence-claimed-opened");
    expect(participantSequenceSummary(c)).toContain("序号不等于删除");
    expect(validateParticipantSequenceClaim({ ...c, sequence_compare_required: false }).defects)
      .toContain("sequence-compare-not-required");
    expect(validateParticipantSequenceClaim({ ...c, hash_value_not_shown_required: false }).defects)
      .toContain("hash-value-claimed-shown");
    expect(validateParticipantSequenceClaim({ ...c, sequence_algorithm_pinned_required: false }).defects)
      .toContain("sequence-algorithm-not-pinned");
    expect(participantSequenceSummary(c)).toContain("序号须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantSequenceSummary(c)).toContain("序号可检索找回");
    expect(validateParticipantSequenceClaim({ ...c, sequence_compare_required: false }).defects)
      .toContain("sequence-compare-not-required");
    expect(validateParticipantSequenceClaim({ ...c, sequence_count_match_required: false }).defects)
      .toContain("sequence-count-not-matched");
    expect(validateParticipantSequenceClaim({ ...c, sequence_mismatch_blocks_required: false }).defects)
      .toContain("sequence-mismatch-not-blocking");
    expect(validateParticipantSequenceClaim({ ...c, sequence_mismatch_ignored_opened: true }).defects)
      .toContain("sequence-mismatch-ignored-claimed-opened");
    expect(participantSequenceSummary(c)).toContain("序号须带哈希核对");
    expect(participantSequenceSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantSequenceClaim({ ...c, sequence_algorithm_pinned_required: false }).defects)
      .toContain("sequence-algorithm-not-pinned");
    expect(validateParticipantSequenceClaim({ ...c, sequence_recompute_required: false }).defects)
      .toContain("sequence-recompute-not-required");
    expect(validateParticipantSequenceClaim({ ...c, sequence_skip_opened: true }).defects)
      .toContain("sequence-skip-claimed-opened");
    expect(participantSequenceSummary(c)).toContain("序号须钉算法须重算核对不许跳过校验");
    expect(validateParticipantSequenceClaim({ ...c, sequence_start_one_required: false }).defects)
      .toContain("sequence-not-start-one");
    expect(validateParticipantSequenceClaim({ ...c, sequence_unique_required: false }).defects)
      .toContain("sequence-not-unique");
    expect(validateParticipantSequenceClaim({ ...c, sequence_monotonic_required: false }).defects)
      .toContain("sequence-not-monotonic");
    expect(validateParticipantSequenceClaim({ ...c, sequence_contiguous_required: false }).defects)
      .toContain("sequence-not-contiguous");
    expect(validateParticipantSequenceClaim({ ...c, sequence_no_reuse_after_remove_required: false }).defects)
      .toContain("sequence-reuse-after-remove-allowed");
    expect(validateParticipantSequenceClaim({ ...c, sequence_gap_ignored_opened: true }).defects)
      .toContain("sequence-gap-ignored-claimed-opened");
    expect(validateParticipantSequenceClaim({ ...c, sequence_reorder_opened: true }).defects)
      .toContain("sequence-reorder-claimed-opened");
    expect(validateParticipantSequenceClaim({ ...c, sequence_duplicate_opened: true }).defects)
      .toContain("sequence-duplicate-claimed-opened");
    expect(participantSequenceSummary(c)).toContain("序号须从一开始序号须唯一序号须单调递增序号须连续无缺口删除后序号不许复用缺口不许忽略放行不许重排序号重复序号不许忽略放行不自动编序号");
  });
});
