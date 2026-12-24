import { describe, expect, it } from "vitest";
import {
  currentParticipantDigestClaim,
  participantDigestLayout,
  participantDigestSummary,
  planCockpitParticipantDigest,
  validateParticipantDigestClaim,
} from "../../src/lib/cockpit-participant-digest-core";

const good = () => structuredClone(currentParticipantDigestClaim());

describe("cockpit-participant-digest-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantDigestClaim(good()).ok).toBe(true);
    expect(participantDigestLayout(good())).toEqual([
      ["digest-overview", "participant-digest"], ["digest-permission"],
    ]);
    expect(participantDigestSummary(good())).toContain("暂无参与人摘要记录");
    expect(participantDigestSummary(good())).toContain("确认未开通参与人摘要须提前提醒不罚不静默续期");
    expect(participantDigestSummary(good())).toContain("仅掩码预览身份须验证摘要不可篡改只追加不改删摘要分页查看保留护栏防误删对账证据须引用原记录摘要须提前通知摘要须确认不清空不编辑不删摘要不导出名单摘要不等于删除摘要可检索找回源数据保留不自动摘要不永久删除摘要须带哈希核对条目数须与参与人数对版不符须阻断不自动生成摘要摘要须钉算法须重算核对不许跳过校验摘要须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantDigestSummary(good())).toContain("未定价未开卖");
    expect(participantDigestSummary(good())).toContain("摘要算法须钉死摘要长度须钉死须全长比对不许截断须重算比对摘要值不显仅掩码预览摘要须唯一不匹配须阻断碰撞不许忽略放行不许跳过核对撤销后不复用不导出摘要值");
    for (const k of ["digest_value_not_shown_required","digest_collision_not_ignored_required","digest_length_pinned_required","digest_no_reuse_after_revoke_required","digest_full_length_required","digest_source_bound_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateParticipantDigestClaim(c).ok).toBe(false);
    }
    for (const k of ["digest_collision_ignored_opened","digest_value_export_opened","digest_truncated_compare_opened","digest_reuse_after_revoke_opened"] as const) {
      const c = good(); c[k] = true;
      expect(validateParticipantDigestClaim(c).ok).toBe(false);
    }
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantDigestClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantDigestClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantDigestClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantDigestLayout(d)).toEqual([
      ["digest-overview"], ["participant-digest"], ["digest-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantDigestClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_digest_count", "notice_participant_digest_count", "aggregate_participant_digest_count", "pending_participant_digest_count", "completed_participant_digest_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantDigestClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantDigestClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantDigestClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantDigestClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantDigestClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantDigestClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantDigestClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantDigestClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantDigestClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-digest-x";
    expect(validateParticipantDigestClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-digest rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantDigestClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-digest";
    expect(validateParticipantDigestClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "digest-permission";
    expect(validateParticipantDigestClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantDigestClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_digest_count", "notice_participant_digest_count", "aggregate_participant_digest_count",
      "pending_participant_digest_count", "completed_participant_digest_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantDigestClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_digest_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_digest",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_digest_notice_required", "digest_immutable_required",
      "digest_append_only_required", "digest_confirmation_required",
      "digest_pagination_required", "digest_retention_guardrail_required",
      "digest_reference_required", "digest_not_delete_required",
      "digest_compare_required", "digest_count_match_required",
      "digest_mismatch_blocks_required", "digest_algorithm_pinned_required",
      "digest_recompute_required", "hash_value_not_shown_required",
      "digest_start_one_required", "digest_unique_required",
      "digest_monotonic_required", "digest_contiguous_required",
      "digest_no_reuse_after_remove_required",
      "digest_retrievable_required", "digest_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantDigestClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantDigestClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_digest_opened", "participant_digest_applied", "notice_participant_digest_applied",
      "aggregate_participant_digest_applied", "external_participant_digest_sent",
      "email_participant_digest_sent", "sms_participant_digest_sent", "push_participant_digest_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_digest_bypass_enabled", "auto_participant_digest_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_digest_opened", "delete_digest_opened",
      "export_digest_enabled", "edit_digest_opened",
      "auto_digest_opened", "delete_on_digest_opened",
      "permanent_delete_on_digest_opened", "digest_mismatch_ignored_opened",
      "digest_skip_opened", "digest_gap_ignored_opened",
      "digest_redigest_opened", "digest_duplicate_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantDigestClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantDigestClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantDigestClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantDigestClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantDigestClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_digest_count;
    expect(validateParticipantDigestClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantDigestClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_digest_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantDigestClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_digest_count"] = 0;
    expect(validateParticipantDigestClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantDigestClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantDigestClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantDigestClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantDigestClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantDigestClaim(i).ok).toBe(false);
  });

  it("section key/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantDigestClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人摘要数据";
    expect(validateParticipantDigestClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantDigestClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantDigestClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantDigestClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantDigestClaim(c).ok).toBe(true);
    expect(participantDigestLayout(c)).toEqual([]);
    expect(participantDigestSummary(c)).toBe("");
    expect(participantDigestLayout(null)).toEqual([]);
    expect(participantDigestSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantDigest({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantDigest({ participantDigestCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantDigest({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantDigest({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantDigest({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantDigest(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantDigest(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantDigest({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("key专有: 摘要不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantDigestClaim();
    expect(validateParticipantDigestClaim({ ...c, digest_pagination_required: false }).defects)
      .toContain("digest-pagination-not-required");
    expect(validateParticipantDigestClaim({ ...c, digest_retention_guardrail_required: false }).defects)
      .toContain("digest-retention-guardrail-not-required");
    expect(validateParticipantDigestClaim({ ...c, digest_reference_required: false }).defects)
      .toContain("digest-reference-not-required");
    expect(validateParticipantDigestClaim({ ...c, edit_digest_opened: true }).defects)
      .toContain("edit-digest-claimed-opened");
    expect(participantDigestSummary(c)).toContain("摘要不可篡改");
    expect(participantDigestSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantDigestClaim({ ...c, digest_not_delete_required: false }).defects)
      .toContain("digest-is-delete-allowed");
    expect(validateParticipantDigestClaim({ ...c, digest_retrievable_required: false }).defects)
      .toContain("digest-not-retrievable");
    expect(validateParticipantDigestClaim({ ...c, digest_source_retained_required: false }).defects)
      .toContain("digest-source-not-retained");
    expect(validateParticipantDigestClaim({ ...c, auto_digest_opened: true }).defects)
      .toContain("auto-digest-claimed-opened");
    expect(validateParticipantDigestClaim({ ...c, delete_on_digest_opened: true }).defects)
      .toContain("delete-on-digest-claimed-opened");
    expect(validateParticipantDigestClaim({ ...c, permanent_delete_on_digest_opened: true }).defects)
      .toContain("permanent-delete-on-digest-claimed-opened");
    expect(participantDigestSummary(c)).toContain("摘要不等于删除");
    expect(validateParticipantDigestClaim({ ...c, digest_compare_required: false }).defects)
      .toContain("digest-compare-not-required");
    expect(validateParticipantDigestClaim({ ...c, hash_value_not_shown_required: false }).defects)
      .toContain("hash-value-claimed-shown");
    expect(validateParticipantDigestClaim({ ...c, digest_algorithm_pinned_required: false }).defects)
      .toContain("digest-algorithm-not-pinned");
    expect(participantDigestSummary(c)).toContain("摘要须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantDigestSummary(c)).toContain("摘要可检索找回");
    expect(validateParticipantDigestClaim({ ...c, digest_compare_required: false }).defects)
      .toContain("digest-compare-not-required");
    expect(validateParticipantDigestClaim({ ...c, digest_count_match_required: false }).defects)
      .toContain("digest-count-not-matched");
    expect(validateParticipantDigestClaim({ ...c, digest_mismatch_blocks_required: false }).defects)
      .toContain("digest-mismatch-not-blocking");
    expect(validateParticipantDigestClaim({ ...c, digest_mismatch_ignored_opened: true }).defects)
      .toContain("digest-mismatch-ignored-claimed-opened");
    expect(participantDigestSummary(c)).toContain("摘要须带哈希核对");
    expect(participantDigestSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantDigestClaim({ ...c, digest_algorithm_pinned_required: false }).defects)
      .toContain("digest-algorithm-not-pinned");
    expect(validateParticipantDigestClaim({ ...c, digest_recompute_required: false }).defects)
      .toContain("digest-recompute-not-required");
    expect(validateParticipantDigestClaim({ ...c, digest_skip_opened: true }).defects)
      .toContain("digest-skip-claimed-opened");
    expect(participantDigestSummary(c)).toContain("摘要须钉算法须重算核对不许跳过校验");
    expect(validateParticipantDigestClaim({ ...c, digest_start_one_required: false }).defects)
      .toContain("digest-not-start-one");
    expect(validateParticipantDigestClaim({ ...c, digest_unique_required: false }).defects)
      .toContain("digest-not-unique");
    expect(validateParticipantDigestClaim({ ...c, digest_monotonic_required: false }).defects)
      .toContain("digest-not-monotonic");
    expect(validateParticipantDigestClaim({ ...c, digest_contiguous_required: false }).defects)
      .toContain("digest-not-contiguous");
    expect(validateParticipantDigestClaim({ ...c, digest_no_reuse_after_remove_required: false }).defects)
      .toContain("digest-reuse-after-remove-allowed");
    expect(validateParticipantDigestClaim({ ...c, digest_gap_ignored_opened: true }).defects)
      .toContain("digest-gap-ignored-claimed-opened");
    expect(validateParticipantDigestClaim({ ...c, digest_redigest_opened: true }).defects)
      .toContain("digest-redigest-claimed-opened");
    expect(validateParticipantDigestClaim({ ...c, digest_duplicate_opened: true }).defects)
      .toContain("digest-duplicate-claimed-opened");
    expect(participantDigestSummary(c)).toContain("摘要须从一开始摘要须唯一摘要须单调递增摘要须连续无缺口删除后摘要不许复用缺口不许忽略放行不许重排摘要重复摘要不许忽略放行不自动编排摘要");
  });
  it("digest-specific stable total tie-breaker ascending deterministic pinned", () => {
    const c = good();
    for (const k of ["digest_within_range_required","digest_no_duplicate_required","digest_no_gap_required","digest_one_based_required","digest_exact_required"]) {
      expect(validateParticipantDigestClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["digest_queue_jump_opened","digest_random_opened","digest_reverse_opened"]) {
      expect(validateParticipantDigestClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(participantDigestSummary(c)).toContain("摘要须在范围内摘要不许重复摘要不许有缺口摘要以一为基且须精确不许插队不许随机倒序");
  });

});
