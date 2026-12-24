import { describe, expect, it } from "vitest";
import {
  currentParticipantHashClaim,
  participantHashLayout,
  participantHashSummary,
  planCockpitParticipantHash,
  validateParticipantHashClaim,
} from "../../src/lib/cockpit-participant-hash-core";

const good = () => structuredClone(currentParticipantHashClaim());

describe("cockpit-participant-hash-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantHashClaim(good()).ok).toBe(true);
    expect(participantHashLayout(good())).toEqual([
      ["hash-overview", "participant-hash"], ["hash-permission"],
    ]);
    expect(participantHashSummary(good())).toContain("暂无参与人哈希记录");
    expect(participantHashSummary(good())).toContain("确认未开通参与人哈希须提前提醒不罚不静默续期");
    expect(participantHashSummary(good())).toContain("仅掩码预览身份须验证哈希不可篡改只追加不改删哈希分页查看保留护栏防误删对账证据须引用原记录哈希须提前通知哈希须确认不清空不编辑不删哈希不导出名单哈希不等于删除哈希可检索找回源数据保留不自动哈希不永久删除哈希须带哈希核对条目数须与参与人数对版不符须阻断不自动生成哈希哈希须钉算法须重算核对不许跳过校验哈希须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantHashSummary(good())).toContain("输入须规范化哈希不是凭证不能单独鉴权不许冒充凭证");
    expect(participantHashSummary(good())).toContain("未定价未开卖");
    expect(participantHashSummary(good())).toContain("哈希算法须钉死哈希长度须钉死须全长比对不许截断须重算比对哈希值不显仅掩码预览哈希须唯一不匹配须阻断碰撞不许忽略放行不许跳过核对撤销后不复用不导出哈希值");
    for (const k of ["hash_value_not_shown_required","hash_collision_not_ignored_required","hash_length_pinned_required","hash_no_reuse_after_revoke_required","hash_full_length_required","hash_source_bound_required","hash_input_canonical_required","hash_not_credential_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateParticipantHashClaim(c).ok).toBe(false);
    }
    for (const k of ["hash_collision_ignored_opened","hash_value_export_opened","hash_truncated_compare_opened","hash_reuse_after_revoke_opened","hash_as_credential_opened"] as const) {
      const c = good(); c[k] = true;
      expect(validateParticipantHashClaim(c).ok).toBe(false);
    }
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantHashClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantHashClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantHashClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantHashLayout(d)).toEqual([
      ["hash-overview"], ["participant-hash"], ["hash-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantHashClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_hash_count", "notice_participant_hash_count", "aggregate_participant_hash_count", "pending_participant_hash_count", "completed_participant_hash_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantHashClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantHashClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantHashClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantHashClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantHashClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantHashClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantHashClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantHashClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantHashClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-hash-x";
    expect(validateParticipantHashClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-hash rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantHashClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-hash";
    expect(validateParticipantHashClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "hash-permission";
    expect(validateParticipantHashClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantHashClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_hash_count", "notice_participant_hash_count", "aggregate_participant_hash_count",
      "pending_participant_hash_count", "completed_participant_hash_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantHashClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_hash_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_hash",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_hash_notice_required", "hash_immutable_required",
      "hash_append_only_required", "hash_confirmation_required",
      "hash_pagination_required", "hash_retention_guardrail_required",
      "hash_reference_required", "hash_not_delete_required",
      "hash_compare_required", "hash_count_match_required",
      "hash_mismatch_blocks_required", "hash_algorithm_pinned_required",
      "hash_recompute_required", "hash_value_not_shown_required",
      "hash_start_one_required", "hash_unique_required",
      "hash_monotonic_required", "hash_contiguous_required",
      "hash_no_reuse_after_remove_required",
      "hash_retrievable_required", "hash_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantHashClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantHashClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_hash_opened", "participant_hash_applied", "notice_participant_hash_applied",
      "aggregate_participant_hash_applied", "external_participant_hash_sent",
      "email_participant_hash_sent", "sms_participant_hash_sent", "push_participant_hash_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_hash_bypass_enabled", "auto_participant_hash_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_hash_opened", "delete_hash_opened",
      "export_hash_enabled", "edit_hash_opened",
      "auto_hash_opened", "delete_on_hash_opened",
      "permanent_delete_on_hash_opened", "hash_mismatch_ignored_opened",
      "hash_skip_opened", "hash_gap_ignored_opened",
      "hash_rehash_opened", "hash_duplicate_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantHashClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantHashClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantHashClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantHashClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantHashClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_hash_count;
    expect(validateParticipantHashClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantHashClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_hash_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantHashClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_hash_count"] = 0;
    expect(validateParticipantHashClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantHashClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantHashClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantHashClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantHashClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantHashClaim(i).ok).toBe(false);
  });

  it("section key/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantHashClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人哈希数据";
    expect(validateParticipantHashClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantHashClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantHashClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantHashClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantHashClaim(c).ok).toBe(true);
    expect(participantHashLayout(c)).toEqual([]);
    expect(participantHashSummary(c)).toBe("");
    expect(participantHashLayout(null)).toEqual([]);
    expect(participantHashSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantHash({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantHash({ participantHashCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantHash({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantHash({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantHash({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantHash(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantHash(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantHash({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("key专有: 哈希不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantHashClaim();
    expect(validateParticipantHashClaim({ ...c, hash_pagination_required: false }).defects)
      .toContain("hash-pagination-not-required");
    expect(validateParticipantHashClaim({ ...c, hash_retention_guardrail_required: false }).defects)
      .toContain("hash-retention-guardrail-not-required");
    expect(validateParticipantHashClaim({ ...c, hash_reference_required: false }).defects)
      .toContain("hash-reference-not-required");
    expect(validateParticipantHashClaim({ ...c, edit_hash_opened: true }).defects)
      .toContain("edit-hash-claimed-opened");
    expect(participantHashSummary(c)).toContain("哈希不可篡改");
    expect(participantHashSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantHashClaim({ ...c, hash_not_delete_required: false }).defects)
      .toContain("hash-is-delete-allowed");
    expect(validateParticipantHashClaim({ ...c, hash_retrievable_required: false }).defects)
      .toContain("hash-not-retrievable");
    expect(validateParticipantHashClaim({ ...c, hash_source_retained_required: false }).defects)
      .toContain("hash-source-not-retained");
    expect(validateParticipantHashClaim({ ...c, auto_hash_opened: true }).defects)
      .toContain("auto-hash-claimed-opened");
    expect(validateParticipantHashClaim({ ...c, delete_on_hash_opened: true }).defects)
      .toContain("delete-on-hash-claimed-opened");
    expect(validateParticipantHashClaim({ ...c, permanent_delete_on_hash_opened: true }).defects)
      .toContain("permanent-delete-on-hash-claimed-opened");
    expect(participantHashSummary(c)).toContain("哈希不等于删除");
    expect(validateParticipantHashClaim({ ...c, hash_compare_required: false }).defects)
      .toContain("hash-compare-not-required");
    expect(validateParticipantHashClaim({ ...c, hash_value_not_shown_required: false }).defects)
      .toContain("hash-value-claimed-shown");
    expect(validateParticipantHashClaim({ ...c, hash_algorithm_pinned_required: false }).defects)
      .toContain("hash-algorithm-not-pinned");
    expect(participantHashSummary(c)).toContain("哈希须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantHashSummary(c)).toContain("哈希可检索找回");
    expect(validateParticipantHashClaim({ ...c, hash_compare_required: false }).defects)
      .toContain("hash-compare-not-required");
    expect(validateParticipantHashClaim({ ...c, hash_count_match_required: false }).defects)
      .toContain("hash-count-not-matched");
    expect(validateParticipantHashClaim({ ...c, hash_mismatch_blocks_required: false }).defects)
      .toContain("hash-mismatch-not-blocking");
    expect(validateParticipantHashClaim({ ...c, hash_mismatch_ignored_opened: true }).defects)
      .toContain("hash-mismatch-ignored-claimed-opened");
    expect(participantHashSummary(c)).toContain("哈希须带哈希核对");
    expect(participantHashSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantHashClaim({ ...c, hash_algorithm_pinned_required: false }).defects)
      .toContain("hash-algorithm-not-pinned");
    expect(validateParticipantHashClaim({ ...c, hash_recompute_required: false }).defects)
      .toContain("hash-recompute-not-required");
    expect(validateParticipantHashClaim({ ...c, hash_skip_opened: true }).defects)
      .toContain("hash-skip-claimed-opened");
    expect(participantHashSummary(c)).toContain("哈希须钉算法须重算核对不许跳过校验");
    expect(validateParticipantHashClaim({ ...c, hash_start_one_required: false }).defects)
      .toContain("hash-not-start-one");
    expect(validateParticipantHashClaim({ ...c, hash_unique_required: false }).defects)
      .toContain("hash-not-unique");
    expect(validateParticipantHashClaim({ ...c, hash_monotonic_required: false }).defects)
      .toContain("hash-not-monotonic");
    expect(validateParticipantHashClaim({ ...c, hash_contiguous_required: false }).defects)
      .toContain("hash-not-contiguous");
    expect(validateParticipantHashClaim({ ...c, hash_no_reuse_after_remove_required: false }).defects)
      .toContain("hash-reuse-after-remove-allowed");
    expect(validateParticipantHashClaim({ ...c, hash_gap_ignored_opened: true }).defects)
      .toContain("hash-gap-ignored-claimed-opened");
    expect(validateParticipantHashClaim({ ...c, hash_rehash_opened: true }).defects)
      .toContain("hash-rehash-claimed-opened");
    expect(validateParticipantHashClaim({ ...c, hash_duplicate_opened: true }).defects)
      .toContain("hash-duplicate-claimed-opened");
    expect(participantHashSummary(c)).toContain("哈希须从一开始哈希须唯一哈希须单调递增哈希须连续无缺口删除后哈希不许复用缺口不许忽略放行不许重排哈希重复哈希不许忽略放行不自动编排哈希");
  });
  it("hash-specific stable total tie-breaker ascending deterministic pinned", () => {
    const c = good();
    for (const k of ["hash_within_range_required","hash_no_duplicate_required","hash_no_gap_required","hash_one_based_required","hash_exact_required"]) {
      expect(validateParticipantHashClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["hash_queue_jump_opened","hash_random_opened","hash_reverse_opened"]) {
      expect(validateParticipantHashClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(participantHashSummary(c)).toContain("哈希须在范围内哈希不许重复哈希不许有缺口哈希以一为基且须精确不许插队不许随机倒序");
  });

});
