import { describe, expect, it } from "vitest";
import {
  currentParticipantKeyClaim,
  participantKeyLayout,
  participantKeySummary,
  planCockpitParticipantKey,
  validateParticipantKeyClaim,
} from "../../src/lib/cockpit-participant-key-core";

const good = () => structuredClone(currentParticipantKeyClaim());

describe("cockpit-participant-key-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantKeyClaim(good()).ok).toBe(true);
    expect(participantKeyLayout(good())).toEqual([
      ["key-overview", "participant-key"], ["key-permission"],
    ]);
    expect(participantKeySummary(good())).toContain("暂无参与人密钥记录");
    expect(participantKeySummary(good())).toContain("确认未开通参与人密钥须提前提醒不罚不静默续期");
    expect(participantKeySummary(good())).toContain("仅掩码预览身份须验证密钥不可篡改只追加不改删密钥分页查看保留护栏防误删对账证据须引用原记录密钥须提前通知密钥须确认不清空不编辑不删密钥不导出名单密钥不等于删除密钥可检索找回源数据保留不自动密钥不永久删除密钥须带哈希核对条目数须与参与人数对版不符须阻断不自动生成密钥密钥须钉算法须重算核对不许跳过校验密钥须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantKeySummary(good())).toContain("未定价未开卖");
    expect(participantKeySummary(good())).toContain("密钥值不存不显仅指纹掩码轮换只因真故不按日历可撤销权限范围须钉死不共享不导出密钥值撤销后不复用");
    for (const k of ["key_value_not_shown_required","key_value_not_stored_required","key_fingerprint_only_required","key_rotation_on_cause_required","key_revocation_required","key_scope_pinned_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateParticipantKeyClaim(c).ok).toBe(false);
    }
    for (const k of ["key_calendar_rotation_opened","key_value_export_opened","key_shared_opened","key_reuse_after_revoke_opened"] as const) {
      const c = good(); c[k] = true;
      expect(validateParticipantKeyClaim(c).ok).toBe(false);
    }
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantKeyClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantKeyClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantKeyClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantKeyLayout(d)).toEqual([
      ["key-overview"], ["participant-key"], ["key-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantKeyClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_key_count", "notice_participant_key_count", "aggregate_participant_key_count", "pending_participant_key_count", "completed_participant_key_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantKeyClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantKeyClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantKeyClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantKeyClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantKeyClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantKeyClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantKeyClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantKeyClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantKeyClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-key-x";
    expect(validateParticipantKeyClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-key rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantKeyClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-key";
    expect(validateParticipantKeyClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "key-permission";
    expect(validateParticipantKeyClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantKeyClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_key_count", "notice_participant_key_count", "aggregate_participant_key_count",
      "pending_participant_key_count", "completed_participant_key_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantKeyClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_key_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_key",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_key_notice_required", "key_immutable_required",
      "key_append_only_required", "key_confirmation_required",
      "key_pagination_required", "key_retention_guardrail_required",
      "key_reference_required", "key_not_delete_required",
      "key_compare_required", "key_count_match_required",
      "key_mismatch_blocks_required", "key_algorithm_pinned_required",
      "key_recompute_required", "hash_value_not_shown_required",
      "key_start_one_required", "key_unique_required",
      "key_monotonic_required", "key_contiguous_required",
      "key_no_reuse_after_remove_required",
      "key_retrievable_required", "key_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantKeyClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantKeyClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_key_opened", "participant_key_applied", "notice_participant_key_applied",
      "aggregate_participant_key_applied", "external_participant_key_sent",
      "email_participant_key_sent", "sms_participant_key_sent", "push_participant_key_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_key_bypass_enabled", "auto_participant_key_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_key_opened", "delete_key_opened",
      "export_key_enabled", "edit_key_opened",
      "auto_key_opened", "delete_on_key_opened",
      "permanent_delete_on_key_opened", "key_mismatch_ignored_opened",
      "key_skip_opened", "key_gap_ignored_opened",
      "key_rekey_opened", "key_duplicate_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantKeyClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantKeyClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantKeyClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantKeyClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantKeyClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_key_count;
    expect(validateParticipantKeyClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantKeyClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_key_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantKeyClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_key_count"] = 0;
    expect(validateParticipantKeyClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantKeyClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantKeyClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantKeyClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantKeyClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantKeyClaim(i).ok).toBe(false);
  });

  it("section key/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantKeyClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人密钥数据";
    expect(validateParticipantKeyClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantKeyClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantKeyClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantKeyClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantKeyClaim(c).ok).toBe(true);
    expect(participantKeyLayout(c)).toEqual([]);
    expect(participantKeySummary(c)).toBe("");
    expect(participantKeyLayout(null)).toEqual([]);
    expect(participantKeySummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantKey({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantKey({ participantKeyCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantKey({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantKey({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantKey({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantKey(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantKey(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantKey({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("key专有: 密钥不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantKeyClaim();
    expect(validateParticipantKeyClaim({ ...c, key_pagination_required: false }).defects)
      .toContain("key-pagination-not-required");
    expect(validateParticipantKeyClaim({ ...c, key_retention_guardrail_required: false }).defects)
      .toContain("key-retention-guardrail-not-required");
    expect(validateParticipantKeyClaim({ ...c, key_reference_required: false }).defects)
      .toContain("key-reference-not-required");
    expect(validateParticipantKeyClaim({ ...c, edit_key_opened: true }).defects)
      .toContain("edit-key-claimed-opened");
    expect(participantKeySummary(c)).toContain("密钥不可篡改");
    expect(participantKeySummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantKeyClaim({ ...c, key_not_delete_required: false }).defects)
      .toContain("key-is-delete-allowed");
    expect(validateParticipantKeyClaim({ ...c, key_retrievable_required: false }).defects)
      .toContain("key-not-retrievable");
    expect(validateParticipantKeyClaim({ ...c, key_source_retained_required: false }).defects)
      .toContain("key-source-not-retained");
    expect(validateParticipantKeyClaim({ ...c, auto_key_opened: true }).defects)
      .toContain("auto-key-claimed-opened");
    expect(validateParticipantKeyClaim({ ...c, delete_on_key_opened: true }).defects)
      .toContain("delete-on-key-claimed-opened");
    expect(validateParticipantKeyClaim({ ...c, permanent_delete_on_key_opened: true }).defects)
      .toContain("permanent-delete-on-key-claimed-opened");
    expect(participantKeySummary(c)).toContain("密钥不等于删除");
    expect(validateParticipantKeyClaim({ ...c, key_compare_required: false }).defects)
      .toContain("key-compare-not-required");
    expect(validateParticipantKeyClaim({ ...c, hash_value_not_shown_required: false }).defects)
      .toContain("hash-value-claimed-shown");
    expect(validateParticipantKeyClaim({ ...c, key_algorithm_pinned_required: false }).defects)
      .toContain("key-algorithm-not-pinned");
    expect(participantKeySummary(c)).toContain("密钥须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantKeySummary(c)).toContain("密钥可检索找回");
    expect(validateParticipantKeyClaim({ ...c, key_compare_required: false }).defects)
      .toContain("key-compare-not-required");
    expect(validateParticipantKeyClaim({ ...c, key_count_match_required: false }).defects)
      .toContain("key-count-not-matched");
    expect(validateParticipantKeyClaim({ ...c, key_mismatch_blocks_required: false }).defects)
      .toContain("key-mismatch-not-blocking");
    expect(validateParticipantKeyClaim({ ...c, key_mismatch_ignored_opened: true }).defects)
      .toContain("key-mismatch-ignored-claimed-opened");
    expect(participantKeySummary(c)).toContain("密钥须带哈希核对");
    expect(participantKeySummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantKeyClaim({ ...c, key_algorithm_pinned_required: false }).defects)
      .toContain("key-algorithm-not-pinned");
    expect(validateParticipantKeyClaim({ ...c, key_recompute_required: false }).defects)
      .toContain("key-recompute-not-required");
    expect(validateParticipantKeyClaim({ ...c, key_skip_opened: true }).defects)
      .toContain("key-skip-claimed-opened");
    expect(participantKeySummary(c)).toContain("密钥须钉算法须重算核对不许跳过校验");
    expect(validateParticipantKeyClaim({ ...c, key_start_one_required: false }).defects)
      .toContain("key-not-start-one");
    expect(validateParticipantKeyClaim({ ...c, key_unique_required: false }).defects)
      .toContain("key-not-unique");
    expect(validateParticipantKeyClaim({ ...c, key_monotonic_required: false }).defects)
      .toContain("key-not-monotonic");
    expect(validateParticipantKeyClaim({ ...c, key_contiguous_required: false }).defects)
      .toContain("key-not-contiguous");
    expect(validateParticipantKeyClaim({ ...c, key_no_reuse_after_remove_required: false }).defects)
      .toContain("key-reuse-after-remove-allowed");
    expect(validateParticipantKeyClaim({ ...c, key_gap_ignored_opened: true }).defects)
      .toContain("key-gap-ignored-claimed-opened");
    expect(validateParticipantKeyClaim({ ...c, key_rekey_opened: true }).defects)
      .toContain("key-rekey-claimed-opened");
    expect(validateParticipantKeyClaim({ ...c, key_duplicate_opened: true }).defects)
      .toContain("key-duplicate-claimed-opened");
    expect(participantKeySummary(c)).toContain("密钥须从一开始密钥须唯一密钥须单调递增密钥须连续无缺口删除后密钥不许复用缺口不许忽略放行不许重排密钥重复密钥不许忽略放行不自动编排密钥");
  });
  it("key-specific stable total tie-breaker ascending deterministic pinned", () => {
    const c = good();
    for (const k of ["key_within_range_required","key_no_duplicate_required","key_no_gap_required","key_one_based_required","key_exact_required"]) {
      expect(validateParticipantKeyClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["key_queue_jump_opened","key_random_opened","key_reverse_opened"]) {
      expect(validateParticipantKeyClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(participantKeySummary(c)).toContain("密钥须在范围内密钥不许重复密钥不许有缺口密钥以一为基且须精确不许插队不许随机倒序");
  });

});
