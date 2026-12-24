import { describe, expect, it } from "vitest";
import {
  currentParticipantPositionClaim,
  participantPositionLayout,
  participantPositionSummary,
  planCockpitParticipantPosition,
  validateParticipantPositionClaim,
} from "../../src/lib/cockpit-participant-position-core";

const good = () => structuredClone(currentParticipantPositionClaim());

describe("cockpit-participant-position-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantPositionClaim(good()).ok).toBe(true);
    expect(participantPositionLayout(good())).toEqual([
      ["position-overview", "participant-position"], ["position-permission"],
    ]);
    expect(participantPositionSummary(good())).toContain("暂无参与人位置记录");
    expect(participantPositionSummary(good())).toContain("确认未开通参与人位置须提前提醒不罚不静默续期");
    expect(participantPositionSummary(good())).toContain("仅掩码预览身份须验证位置不可篡改只追加不改删位置分页查看保留护栏防误删对账证据须引用原记录位置须提前通知位置须确认不清空不编辑不删位置不导出名单位置不等于删除位置可检索找回源数据保留不自动位置不永久删除位置须带哈希核对条目数须与参与人数对版不符须阻断不自动生成位置位置须钉算法须重算核对不许跳过校验位置须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantPositionSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantPositionClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantPositionClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantPositionClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantPositionLayout(d)).toEqual([
      ["position-overview"], ["participant-position"], ["position-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantPositionClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_position_count", "notice_participant_position_count", "aggregate_participant_position_count", "pending_participant_position_count", "completed_participant_position_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantPositionClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantPositionClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantPositionClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantPositionClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantPositionClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantPositionClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantPositionClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantPositionClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantPositionClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-position-x";
    expect(validateParticipantPositionClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-position rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantPositionClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-position";
    expect(validateParticipantPositionClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "position-permission";
    expect(validateParticipantPositionClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantPositionClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_position_count", "notice_participant_position_count", "aggregate_participant_position_count",
      "pending_participant_position_count", "completed_participant_position_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantPositionClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_position_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_position",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_position_notice_required", "position_immutable_required",
      "position_append_only_required", "position_confirmation_required",
      "position_pagination_required", "position_retention_guardrail_required",
      "position_reference_required", "position_not_delete_required",
      "position_compare_required", "position_count_match_required",
      "position_mismatch_blocks_required", "position_algorithm_pinned_required",
      "position_recompute_required", "hash_value_not_shown_required",
      "position_start_one_required", "position_unique_required",
      "position_monotonic_required", "position_contiguous_required",
      "position_no_reuse_after_remove_required",
      "position_retrievable_required", "position_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantPositionClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantPositionClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_position_opened", "participant_position_applied", "notice_participant_position_applied",
      "aggregate_participant_position_applied", "external_participant_position_sent",
      "email_participant_position_sent", "sms_participant_position_sent", "push_participant_position_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_position_bypass_enabled", "auto_participant_position_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_position_opened", "delete_position_opened",
      "export_position_enabled", "edit_position_opened",
      "auto_position_opened", "delete_on_position_opened",
      "permanent_delete_on_position_opened", "position_mismatch_ignored_opened",
      "position_skip_opened", "position_gap_ignored_opened",
      "position_reposition_opened", "position_duplicate_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantPositionClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantPositionClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantPositionClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantPositionClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantPositionClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_position_count;
    expect(validateParticipantPositionClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantPositionClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_position_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantPositionClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_position_count"] = 0;
    expect(validateParticipantPositionClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantPositionClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantPositionClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantPositionClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantPositionClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantPositionClaim(i).ok).toBe(false);
  });

  it("section position/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantPositionClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人位置数据";
    expect(validateParticipantPositionClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantPositionClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantPositionClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantPositionClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantPositionClaim(c).ok).toBe(true);
    expect(participantPositionLayout(c)).toEqual([]);
    expect(participantPositionSummary(c)).toBe("");
    expect(participantPositionLayout(null)).toEqual([]);
    expect(participantPositionSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantPosition({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantPosition({ participantPositionCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantPosition({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantPosition({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantPosition({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantPosition(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantPosition(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantPosition({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("position专有: 位置不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantPositionClaim();
    expect(validateParticipantPositionClaim({ ...c, position_pagination_required: false }).defects)
      .toContain("position-pagination-not-required");
    expect(validateParticipantPositionClaim({ ...c, position_retention_guardrail_required: false }).defects)
      .toContain("position-retention-guardrail-not-required");
    expect(validateParticipantPositionClaim({ ...c, position_reference_required: false }).defects)
      .toContain("position-reference-not-required");
    expect(validateParticipantPositionClaim({ ...c, edit_position_opened: true }).defects)
      .toContain("edit-position-claimed-opened");
    expect(participantPositionSummary(c)).toContain("位置不可篡改");
    expect(participantPositionSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantPositionClaim({ ...c, position_not_delete_required: false }).defects)
      .toContain("position-is-delete-allowed");
    expect(validateParticipantPositionClaim({ ...c, position_retrievable_required: false }).defects)
      .toContain("position-not-retrievable");
    expect(validateParticipantPositionClaim({ ...c, position_source_retained_required: false }).defects)
      .toContain("position-source-not-retained");
    expect(validateParticipantPositionClaim({ ...c, auto_position_opened: true }).defects)
      .toContain("auto-position-claimed-opened");
    expect(validateParticipantPositionClaim({ ...c, delete_on_position_opened: true }).defects)
      .toContain("delete-on-position-claimed-opened");
    expect(validateParticipantPositionClaim({ ...c, permanent_delete_on_position_opened: true }).defects)
      .toContain("permanent-delete-on-position-claimed-opened");
    expect(participantPositionSummary(c)).toContain("位置不等于删除");
    expect(validateParticipantPositionClaim({ ...c, position_compare_required: false }).defects)
      .toContain("position-compare-not-required");
    expect(validateParticipantPositionClaim({ ...c, hash_value_not_shown_required: false }).defects)
      .toContain("hash-value-claimed-shown");
    expect(validateParticipantPositionClaim({ ...c, position_algorithm_pinned_required: false }).defects)
      .toContain("position-algorithm-not-pinned");
    expect(participantPositionSummary(c)).toContain("位置须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantPositionSummary(c)).toContain("位置可检索找回");
    expect(validateParticipantPositionClaim({ ...c, position_compare_required: false }).defects)
      .toContain("position-compare-not-required");
    expect(validateParticipantPositionClaim({ ...c, position_count_match_required: false }).defects)
      .toContain("position-count-not-matched");
    expect(validateParticipantPositionClaim({ ...c, position_mismatch_blocks_required: false }).defects)
      .toContain("position-mismatch-not-blocking");
    expect(validateParticipantPositionClaim({ ...c, position_mismatch_ignored_opened: true }).defects)
      .toContain("position-mismatch-ignored-claimed-opened");
    expect(participantPositionSummary(c)).toContain("位置须带哈希核对");
    expect(participantPositionSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantPositionClaim({ ...c, position_algorithm_pinned_required: false }).defects)
      .toContain("position-algorithm-not-pinned");
    expect(validateParticipantPositionClaim({ ...c, position_recompute_required: false }).defects)
      .toContain("position-recompute-not-required");
    expect(validateParticipantPositionClaim({ ...c, position_skip_opened: true }).defects)
      .toContain("position-skip-claimed-opened");
    expect(participantPositionSummary(c)).toContain("位置须钉算法须重算核对不许跳过校验");
    expect(validateParticipantPositionClaim({ ...c, position_start_one_required: false }).defects)
      .toContain("position-not-start-one");
    expect(validateParticipantPositionClaim({ ...c, position_unique_required: false }).defects)
      .toContain("position-not-unique");
    expect(validateParticipantPositionClaim({ ...c, position_monotonic_required: false }).defects)
      .toContain("position-not-monotonic");
    expect(validateParticipantPositionClaim({ ...c, position_contiguous_required: false }).defects)
      .toContain("position-not-contiguous");
    expect(validateParticipantPositionClaim({ ...c, position_no_reuse_after_remove_required: false }).defects)
      .toContain("position-reuse-after-remove-allowed");
    expect(validateParticipantPositionClaim({ ...c, position_gap_ignored_opened: true }).defects)
      .toContain("position-gap-ignored-claimed-opened");
    expect(validateParticipantPositionClaim({ ...c, position_reposition_opened: true }).defects)
      .toContain("position-reposition-claimed-opened");
    expect(validateParticipantPositionClaim({ ...c, position_duplicate_opened: true }).defects)
      .toContain("position-duplicate-claimed-opened");
    expect(participantPositionSummary(c)).toContain("位置须从一开始位置须唯一位置须单调递增位置须连续无缺口删除后位置不许复用缺口不许忽略放行不许重排位置重复位置不许忽略放行不自动编排位置");
  });
  it("position-specific stable total tie-breaker ascending deterministic pinned", () => {
    const c = good();
    for (const k of ["position_within_range_required","position_no_duplicate_required","position_no_gap_required","position_one_based_required","position_exact_required"]) {
      expect(validateParticipantPositionClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["position_queue_jump_opened","position_random_opened","position_reverse_opened"]) {
      expect(validateParticipantPositionClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(participantPositionSummary(c)).toContain("位置须在范围内位置不许重复位置不许有缺口位置以一为基且须精确不许插队不许随机倒序");
  });

});
