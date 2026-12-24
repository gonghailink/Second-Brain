import { describe, expect, it } from "vitest";
import {
  currentParticipantIndexClaim,
  participantIndexLayout,
  participantIndexSummary,
  planCockpitParticipantIndex,
  validateParticipantIndexClaim,
} from "../../src/lib/cockpit-participant-index-core";

const good = () => structuredClone(currentParticipantIndexClaim());

describe("cockpit-participant-index-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantIndexClaim(good()).ok).toBe(true);
    expect(participantIndexLayout(good())).toEqual([
      ["index-overview", "participant-index"], ["index-permission"],
    ]);
    expect(participantIndexSummary(good())).toContain("暂无参与人索引记录");
    expect(participantIndexSummary(good())).toContain("确认未开通参与人索引须提前提醒不罚不静默续期");
    expect(participantIndexSummary(good())).toContain("仅掩码预览身份须验证索引不可篡改只追加不改删索引分页查看保留护栏防误删对账证据须引用原记录索引须提前通知索引须确认不清空不编辑不删索引不导出名单索引不等于删除索引可检索找回源数据保留不自动索引不永久删除索引须带哈希核对条目数须与参与人数对版不符须阻断不自动生成索引索引须钉算法须重算核对不许跳过校验索引须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantIndexSummary(good())).toContain("未定价未开卖");
    expect(participantIndexSummary(good())).toContain("索引键须唯一索引须指向源记录过期索引须阻断重建索引须手动确认索引须覆盖全部条目索引不许悬空不自动重建索引不作源数据悬空不许忽略放行不许改写索引");
    for (const k of ["index_key_unique_required","index_points_to_source_required","index_stale_blocks_required","index_rebuild_manual_confirm_required","index_coverage_required","index_no_dangling_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateParticipantIndexClaim(c).ok).toBe(false);
    }
    for (const k of ["auto_rebuild_index_opened","index_as_source_opened","index_dangling_ignored_opened","index_rewrite_opened"] as const) {
      const c = good(); c[k] = true;
      expect(validateParticipantIndexClaim(c).ok).toBe(false);
    }
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantIndexClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantIndexClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantIndexClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantIndexLayout(d)).toEqual([
      ["index-overview"], ["participant-index"], ["index-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantIndexClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_index_count", "notice_participant_index_count", "aggregate_participant_index_count", "pending_participant_index_count", "completed_participant_index_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantIndexClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantIndexClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantIndexClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantIndexClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantIndexClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantIndexClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantIndexClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantIndexClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantIndexClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-index-x";
    expect(validateParticipantIndexClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-index rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantIndexClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-index";
    expect(validateParticipantIndexClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "index-permission";
    expect(validateParticipantIndexClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantIndexClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_index_count", "notice_participant_index_count", "aggregate_participant_index_count",
      "pending_participant_index_count", "completed_participant_index_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantIndexClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_index_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_index",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_index_notice_required", "index_immutable_required",
      "index_append_only_required", "index_confirmation_required",
      "index_pagination_required", "index_retention_guardrail_required",
      "index_reference_required", "index_not_delete_required",
      "index_compare_required", "index_count_match_required",
      "index_mismatch_blocks_required", "index_algorithm_pinned_required",
      "index_recompute_required", "hash_value_not_shown_required",
      "index_start_one_required", "index_unique_required",
      "index_monotonic_required", "index_contiguous_required",
      "index_no_reuse_after_remove_required",
      "index_retrievable_required", "index_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantIndexClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantIndexClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_index_opened", "participant_index_applied", "notice_participant_index_applied",
      "aggregate_participant_index_applied", "external_participant_index_sent",
      "email_participant_index_sent", "sms_participant_index_sent", "push_participant_index_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_index_bypass_enabled", "auto_participant_index_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_index_opened", "delete_index_opened",
      "export_index_enabled", "edit_index_opened",
      "auto_index_opened", "delete_on_index_opened",
      "permanent_delete_on_index_opened", "index_mismatch_ignored_opened",
      "index_skip_opened", "index_gap_ignored_opened",
      "index_reindex_opened", "index_duplicate_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantIndexClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantIndexClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantIndexClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantIndexClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantIndexClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_index_count;
    expect(validateParticipantIndexClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantIndexClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_index_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantIndexClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_index_count"] = 0;
    expect(validateParticipantIndexClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantIndexClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantIndexClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantIndexClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantIndexClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantIndexClaim(i).ok).toBe(false);
  });

  it("section index/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantIndexClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人索引数据";
    expect(validateParticipantIndexClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantIndexClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantIndexClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantIndexClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantIndexClaim(c).ok).toBe(true);
    expect(participantIndexLayout(c)).toEqual([]);
    expect(participantIndexSummary(c)).toBe("");
    expect(participantIndexLayout(null)).toEqual([]);
    expect(participantIndexSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantIndex({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantIndex({ participantIndexCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantIndex({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantIndex({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantIndex({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantIndex(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantIndex(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantIndex({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("index专有: 索引不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantIndexClaim();
    expect(validateParticipantIndexClaim({ ...c, index_pagination_required: false }).defects)
      .toContain("index-pagination-not-required");
    expect(validateParticipantIndexClaim({ ...c, index_retention_guardrail_required: false }).defects)
      .toContain("index-retention-guardrail-not-required");
    expect(validateParticipantIndexClaim({ ...c, index_reference_required: false }).defects)
      .toContain("index-reference-not-required");
    expect(validateParticipantIndexClaim({ ...c, edit_index_opened: true }).defects)
      .toContain("edit-index-claimed-opened");
    expect(participantIndexSummary(c)).toContain("索引不可篡改");
    expect(participantIndexSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantIndexClaim({ ...c, index_not_delete_required: false }).defects)
      .toContain("index-is-delete-allowed");
    expect(validateParticipantIndexClaim({ ...c, index_retrievable_required: false }).defects)
      .toContain("index-not-retrievable");
    expect(validateParticipantIndexClaim({ ...c, index_source_retained_required: false }).defects)
      .toContain("index-source-not-retained");
    expect(validateParticipantIndexClaim({ ...c, auto_index_opened: true }).defects)
      .toContain("auto-index-claimed-opened");
    expect(validateParticipantIndexClaim({ ...c, delete_on_index_opened: true }).defects)
      .toContain("delete-on-index-claimed-opened");
    expect(validateParticipantIndexClaim({ ...c, permanent_delete_on_index_opened: true }).defects)
      .toContain("permanent-delete-on-index-claimed-opened");
    expect(participantIndexSummary(c)).toContain("索引不等于删除");
    expect(validateParticipantIndexClaim({ ...c, index_compare_required: false }).defects)
      .toContain("index-compare-not-required");
    expect(validateParticipantIndexClaim({ ...c, hash_value_not_shown_required: false }).defects)
      .toContain("hash-value-claimed-shown");
    expect(validateParticipantIndexClaim({ ...c, index_algorithm_pinned_required: false }).defects)
      .toContain("index-algorithm-not-pinned");
    expect(participantIndexSummary(c)).toContain("索引须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantIndexSummary(c)).toContain("索引可检索找回");
    expect(validateParticipantIndexClaim({ ...c, index_compare_required: false }).defects)
      .toContain("index-compare-not-required");
    expect(validateParticipantIndexClaim({ ...c, index_count_match_required: false }).defects)
      .toContain("index-count-not-matched");
    expect(validateParticipantIndexClaim({ ...c, index_mismatch_blocks_required: false }).defects)
      .toContain("index-mismatch-not-blocking");
    expect(validateParticipantIndexClaim({ ...c, index_mismatch_ignored_opened: true }).defects)
      .toContain("index-mismatch-ignored-claimed-opened");
    expect(participantIndexSummary(c)).toContain("索引须带哈希核对");
    expect(participantIndexSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantIndexClaim({ ...c, index_algorithm_pinned_required: false }).defects)
      .toContain("index-algorithm-not-pinned");
    expect(validateParticipantIndexClaim({ ...c, index_recompute_required: false }).defects)
      .toContain("index-recompute-not-required");
    expect(validateParticipantIndexClaim({ ...c, index_skip_opened: true }).defects)
      .toContain("index-skip-claimed-opened");
    expect(participantIndexSummary(c)).toContain("索引须钉算法须重算核对不许跳过校验");
    expect(validateParticipantIndexClaim({ ...c, index_start_one_required: false }).defects)
      .toContain("index-not-start-one");
    expect(validateParticipantIndexClaim({ ...c, index_unique_required: false }).defects)
      .toContain("index-not-unique");
    expect(validateParticipantIndexClaim({ ...c, index_monotonic_required: false }).defects)
      .toContain("index-not-monotonic");
    expect(validateParticipantIndexClaim({ ...c, index_contiguous_required: false }).defects)
      .toContain("index-not-contiguous");
    expect(validateParticipantIndexClaim({ ...c, index_no_reuse_after_remove_required: false }).defects)
      .toContain("index-reuse-after-remove-allowed");
    expect(validateParticipantIndexClaim({ ...c, index_gap_ignored_opened: true }).defects)
      .toContain("index-gap-ignored-claimed-opened");
    expect(validateParticipantIndexClaim({ ...c, index_reindex_opened: true }).defects)
      .toContain("index-reindex-claimed-opened");
    expect(validateParticipantIndexClaim({ ...c, index_duplicate_opened: true }).defects)
      .toContain("index-duplicate-claimed-opened");
    expect(participantIndexSummary(c)).toContain("索引须从一开始索引须唯一索引须单调递增索引须连续无缺口删除后索引不许复用缺口不许忽略放行不许重排索引重复索引不许忽略放行不自动编排索引");
  });
  it("index-specific stable total tie-breaker ascending deterministic pinned", () => {
    const c = good();
    for (const k of ["index_within_range_required","index_no_duplicate_required","index_no_gap_required","index_one_based_required","index_exact_required"]) {
      expect(validateParticipantIndexClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["index_queue_jump_opened","index_random_opened","index_reverse_opened"]) {
      expect(validateParticipantIndexClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(participantIndexSummary(c)).toContain("索引须在范围内索引不许重复索引不许有缺口索引以一为基且须精确不许插队不许随机倒序");
  });

});
