import { describe, expect, it } from "vitest";
import {
  currentParticipantFingerprintClaim,
  participantFingerprintLayout,
  participantFingerprintSummary,
  planCockpitParticipantFingerprint,
  validateParticipantFingerprintClaim,
} from "../../src/lib/cockpit-participant-fingerprint-core";

const good = () => structuredClone(currentParticipantFingerprintClaim());

describe("cockpit-participant-fingerprint-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantFingerprintClaim(good()).ok).toBe(true);
    expect(participantFingerprintLayout(good())).toEqual([
      ["fingerprint-overview", "participant-fingerprint"], ["fingerprint-permission"],
    ]);
    expect(participantFingerprintSummary(good())).toContain("暂无参与人指纹记录");
    expect(participantFingerprintSummary(good())).toContain("确认未开通参与人指纹须提前提醒不罚不静默续期");
    expect(participantFingerprintSummary(good())).toContain("仅掩码预览身份须验证指纹不可篡改只追加不改删指纹分页查看保留护栏防误删对账证据须引用原记录指纹须提前通知指纹须确认不清空不编辑不删指纹不导出名单指纹不等于删除指纹可检索找回源数据保留不自动指纹不永久删除指纹须带哈希核对条目数须与参与人数对版不符须阻断不自动生成指纹指纹须钉算法须重算核对不许跳过校验指纹须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantFingerprintSummary(good())).toContain("未定价未开卖");
    expect(participantFingerprintSummary(good())).toContain("指纹算法须钉死须重算比对指纹值不显仅掩码预览指纹须唯一不匹配须阻断碰撞不许忽略放行不许跳过核对撤销后不复用不导出指纹值");
    for (const k of ["fingerprint_value_not_shown_required","fingerprint_collision_not_ignored_required","fingerprint_masked_only_required","fingerprint_no_reuse_after_revoke_required","fingerprint_full_compare_required","fingerprint_source_bound_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateParticipantFingerprintClaim(c).ok).toBe(false);
    }
    for (const k of ["fingerprint_collision_ignored_opened","fingerprint_value_export_opened","fingerprint_truncated_compare_opened","fingerprint_reuse_after_revoke_opened"] as const) {
      const c = good(); c[k] = true;
      expect(validateParticipantFingerprintClaim(c).ok).toBe(false);
    }
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantFingerprintClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantFingerprintClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantFingerprintClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantFingerprintLayout(d)).toEqual([
      ["fingerprint-overview"], ["participant-fingerprint"], ["fingerprint-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantFingerprintClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_fingerprint_count", "notice_participant_fingerprint_count", "aggregate_participant_fingerprint_count", "pending_participant_fingerprint_count", "completed_participant_fingerprint_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantFingerprintClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantFingerprintClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantFingerprintClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantFingerprintClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantFingerprintClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantFingerprintClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantFingerprintClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantFingerprintClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantFingerprintClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-fingerprint-x";
    expect(validateParticipantFingerprintClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-fingerprint rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantFingerprintClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-fingerprint";
    expect(validateParticipantFingerprintClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "fingerprint-permission";
    expect(validateParticipantFingerprintClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantFingerprintClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_fingerprint_count", "notice_participant_fingerprint_count", "aggregate_participant_fingerprint_count",
      "pending_participant_fingerprint_count", "completed_participant_fingerprint_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantFingerprintClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_fingerprint_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_fingerprint",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_fingerprint_notice_required", "fingerprint_immutable_required",
      "fingerprint_append_only_required", "fingerprint_confirmation_required",
      "fingerprint_pagination_required", "fingerprint_retention_guardrail_required",
      "fingerprint_reference_required", "fingerprint_not_delete_required",
      "fingerprint_compare_required", "fingerprint_count_match_required",
      "fingerprint_mismatch_blocks_required", "fingerprint_algorithm_pinned_required",
      "fingerprint_recompute_required", "hash_value_not_shown_required",
      "fingerprint_start_one_required", "fingerprint_unique_required",
      "fingerprint_monotonic_required", "fingerprint_contiguous_required",
      "fingerprint_no_reuse_after_remove_required",
      "fingerprint_retrievable_required", "fingerprint_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantFingerprintClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantFingerprintClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_fingerprint_opened", "participant_fingerprint_applied", "notice_participant_fingerprint_applied",
      "aggregate_participant_fingerprint_applied", "external_participant_fingerprint_sent",
      "email_participant_fingerprint_sent", "sms_participant_fingerprint_sent", "push_participant_fingerprint_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_fingerprint_bypass_enabled", "auto_participant_fingerprint_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_fingerprint_opened", "delete_fingerprint_opened",
      "export_fingerprint_enabled", "edit_fingerprint_opened",
      "auto_fingerprint_opened", "delete_on_fingerprint_opened",
      "permanent_delete_on_fingerprint_opened", "fingerprint_mismatch_ignored_opened",
      "fingerprint_skip_opened", "fingerprint_gap_ignored_opened",
      "fingerprint_refingerprint_opened", "fingerprint_duplicate_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantFingerprintClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantFingerprintClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantFingerprintClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantFingerprintClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantFingerprintClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_fingerprint_count;
    expect(validateParticipantFingerprintClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantFingerprintClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_fingerprint_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantFingerprintClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_fingerprint_count"] = 0;
    expect(validateParticipantFingerprintClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantFingerprintClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantFingerprintClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantFingerprintClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantFingerprintClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantFingerprintClaim(i).ok).toBe(false);
  });

  it("section key/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantFingerprintClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人指纹数据";
    expect(validateParticipantFingerprintClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantFingerprintClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantFingerprintClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantFingerprintClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantFingerprintClaim(c).ok).toBe(true);
    expect(participantFingerprintLayout(c)).toEqual([]);
    expect(participantFingerprintSummary(c)).toBe("");
    expect(participantFingerprintLayout(null)).toEqual([]);
    expect(participantFingerprintSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantFingerprint({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantFingerprint({ participantFingerprintCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantFingerprint({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantFingerprint({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantFingerprint({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantFingerprint(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantFingerprint(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantFingerprint({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("key专有: 指纹不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantFingerprintClaim();
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_pagination_required: false }).defects)
      .toContain("fingerprint-pagination-not-required");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_retention_guardrail_required: false }).defects)
      .toContain("fingerprint-retention-guardrail-not-required");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_reference_required: false }).defects)
      .toContain("fingerprint-reference-not-required");
    expect(validateParticipantFingerprintClaim({ ...c, edit_fingerprint_opened: true }).defects)
      .toContain("edit-fingerprint-claimed-opened");
    expect(participantFingerprintSummary(c)).toContain("指纹不可篡改");
    expect(participantFingerprintSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_not_delete_required: false }).defects)
      .toContain("fingerprint-is-delete-allowed");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_retrievable_required: false }).defects)
      .toContain("fingerprint-not-retrievable");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_source_retained_required: false }).defects)
      .toContain("fingerprint-source-not-retained");
    expect(validateParticipantFingerprintClaim({ ...c, auto_fingerprint_opened: true }).defects)
      .toContain("auto-fingerprint-claimed-opened");
    expect(validateParticipantFingerprintClaim({ ...c, delete_on_fingerprint_opened: true }).defects)
      .toContain("delete-on-fingerprint-claimed-opened");
    expect(validateParticipantFingerprintClaim({ ...c, permanent_delete_on_fingerprint_opened: true }).defects)
      .toContain("permanent-delete-on-fingerprint-claimed-opened");
    expect(participantFingerprintSummary(c)).toContain("指纹不等于删除");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_compare_required: false }).defects)
      .toContain("fingerprint-compare-not-required");
    expect(validateParticipantFingerprintClaim({ ...c, hash_value_not_shown_required: false }).defects)
      .toContain("hash-value-claimed-shown");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_algorithm_pinned_required: false }).defects)
      .toContain("fingerprint-algorithm-not-pinned");
    expect(participantFingerprintSummary(c)).toContain("指纹须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantFingerprintSummary(c)).toContain("指纹可检索找回");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_compare_required: false }).defects)
      .toContain("fingerprint-compare-not-required");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_count_match_required: false }).defects)
      .toContain("fingerprint-count-not-matched");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_mismatch_blocks_required: false }).defects)
      .toContain("fingerprint-mismatch-not-blocking");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_mismatch_ignored_opened: true }).defects)
      .toContain("fingerprint-mismatch-ignored-claimed-opened");
    expect(participantFingerprintSummary(c)).toContain("指纹须带哈希核对");
    expect(participantFingerprintSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_algorithm_pinned_required: false }).defects)
      .toContain("fingerprint-algorithm-not-pinned");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_recompute_required: false }).defects)
      .toContain("fingerprint-recompute-not-required");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_skip_opened: true }).defects)
      .toContain("fingerprint-skip-claimed-opened");
    expect(participantFingerprintSummary(c)).toContain("指纹须钉算法须重算核对不许跳过校验");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_start_one_required: false }).defects)
      .toContain("fingerprint-not-start-one");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_unique_required: false }).defects)
      .toContain("fingerprint-not-unique");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_monotonic_required: false }).defects)
      .toContain("fingerprint-not-monotonic");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_contiguous_required: false }).defects)
      .toContain("fingerprint-not-contiguous");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_no_reuse_after_remove_required: false }).defects)
      .toContain("fingerprint-reuse-after-remove-allowed");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_gap_ignored_opened: true }).defects)
      .toContain("fingerprint-gap-ignored-claimed-opened");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_refingerprint_opened: true }).defects)
      .toContain("fingerprint-refingerprint-claimed-opened");
    expect(validateParticipantFingerprintClaim({ ...c, fingerprint_duplicate_opened: true }).defects)
      .toContain("fingerprint-duplicate-claimed-opened");
    expect(participantFingerprintSummary(c)).toContain("指纹须从一开始指纹须唯一指纹须单调递增指纹须连续无缺口删除后指纹不许复用缺口不许忽略放行不许重排指纹重复指纹不许忽略放行不自动编排指纹");
  });
  it("fingerprint-specific stable total tie-breaker ascending deterministic pinned", () => {
    const c = good();
    for (const k of ["fingerprint_within_range_required","fingerprint_no_duplicate_required","fingerprint_no_gap_required","fingerprint_one_based_required","fingerprint_exact_required"]) {
      expect(validateParticipantFingerprintClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["fingerprint_queue_jump_opened","fingerprint_random_opened","fingerprint_reverse_opened"]) {
      expect(validateParticipantFingerprintClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(participantFingerprintSummary(c)).toContain("指纹须在范围内指纹不许重复指纹不许有缺口指纹以一为基且须精确不许插队不许随机倒序");
  });

});
