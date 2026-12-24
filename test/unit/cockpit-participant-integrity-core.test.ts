import { describe, expect, it } from "vitest";
import {
  currentParticipantIntegrityClaim,
  participantIntegrityLayout,
  participantIntegritySummary,
  planCockpitParticipantIntegrity,
  validateParticipantIntegrityClaim,
} from "../../src/lib/cockpit-participant-integrity-core";

const good = () => structuredClone(currentParticipantIntegrityClaim());

describe("cockpit-participant-integrity-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantIntegrityClaim(good()).ok).toBe(true);
    expect(participantIntegrityLayout(good())).toEqual([
      ["integrity-overview", "participant-integrity"], ["integrity-permission"],
    ]);
    expect(participantIntegritySummary(good())).toContain("暂无参与人完整性记录");
    expect(participantIntegritySummary(good())).toContain("确认未开通参与人完整性须提前提醒不罚不静默续期");
    expect(participantIntegritySummary(good())).toContain("仅掩码预览身份须验证完整性不可篡改只追加不改删完整性分页查看保留护栏防误删对账证据须引用原记录完整性须提前通知完整性须确认不清空不编辑不删完整性不导出名单完整性不等于删除完整性可检索找回源数据保留不自动完整性不永久删除完整性须带哈希核对条目数须与参与人数对版不符须阻断不自动生成完整性完整性须钉算法须重算核对不许跳过校验完整性须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantIntegritySummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantIntegrityClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantIntegrityClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantIntegrityClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantIntegrityLayout(d)).toEqual([
      ["integrity-overview"], ["participant-integrity"], ["integrity-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantIntegrityClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_integrity_count", "notice_participant_integrity_count", "aggregate_participant_integrity_count", "pending_participant_integrity_count", "completed_participant_integrity_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantIntegrityClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantIntegrityClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantIntegrityClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantIntegrityClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantIntegrityClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantIntegrityClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantIntegrityClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantIntegrityClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantIntegrityClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-integrity-x";
    expect(validateParticipantIntegrityClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-integrity rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantIntegrityClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-integrity";
    expect(validateParticipantIntegrityClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "integrity-permission";
    expect(validateParticipantIntegrityClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantIntegrityClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_integrity_count", "notice_participant_integrity_count", "aggregate_participant_integrity_count",
      "pending_participant_integrity_count", "completed_participant_integrity_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantIntegrityClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_integrity_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_integrity",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_integrity_notice_required", "integrity_immutable_required",
      "integrity_append_only_required", "integrity_confirmation_required",
      "integrity_pagination_required", "integrity_retention_guardrail_required",
      "integrity_reference_required", "integrity_not_delete_required",
      "integrity_compare_required", "integrity_count_match_required",
      "integrity_mismatch_blocks_required", "integrity_algorithm_pinned_required",
      "integrity_recompute_required", "integrity_hash_value_not_shown_required",
      "integrity_full_scan_required", "integrity_chain_continuous_required",
      "integrity_gap_blocks_required",
      "integrity_retrievable_required", "integrity_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantIntegrityClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantIntegrityClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_integrity_opened", "participant_integrity_applied", "notice_participant_integrity_applied",
      "aggregate_participant_integrity_applied", "external_participant_integrity_sent",
      "email_participant_integrity_sent", "sms_participant_integrity_sent", "push_participant_integrity_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_integrity_bypass_enabled", "auto_participant_integrity_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_integrity_opened", "delete_integrity_opened",
      "export_integrity_enabled", "edit_integrity_opened",
      "auto_integrity_opened", "delete_on_integrity_opened",
      "permanent_delete_on_integrity_opened", "integrity_mismatch_ignored_opened",
      "integrity_skip_opened", "integrity_gap_ignored_opened",
      "integrity_sampling_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantIntegrityClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantIntegrityClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantIntegrityClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantIntegrityClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantIntegrityClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_integrity_count;
    expect(validateParticipantIntegrityClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantIntegrityClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_integrity_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantIntegrityClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_integrity_count"] = 0;
    expect(validateParticipantIntegrityClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantIntegrityClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantIntegrityClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantIntegrityClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantIntegrityClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantIntegrityClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantIntegrityClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人完整性数据";
    expect(validateParticipantIntegrityClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantIntegrityClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantIntegrityClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantIntegrityClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantIntegrityClaim(c).ok).toBe(true);
    expect(participantIntegrityLayout(c)).toEqual([]);
    expect(participantIntegritySummary(c)).toBe("");
    expect(participantIntegrityLayout(null)).toEqual([]);
    expect(participantIntegritySummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantIntegrity({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantIntegrity({ participantIntegrityCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantIntegrity({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantIntegrity({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantIntegrity({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantIntegrity(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantIntegrity(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantIntegrity({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("integrity专有: 完整性不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantIntegrityClaim();
    expect(validateParticipantIntegrityClaim({ ...c, integrity_pagination_required: false }).defects)
      .toContain("integrity-pagination-not-required");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_retention_guardrail_required: false }).defects)
      .toContain("integrity-retention-guardrail-not-required");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_reference_required: false }).defects)
      .toContain("integrity-reference-not-required");
    expect(validateParticipantIntegrityClaim({ ...c, edit_integrity_opened: true }).defects)
      .toContain("edit-integrity-claimed-opened");
    expect(participantIntegritySummary(c)).toContain("完整性不可篡改");
    expect(participantIntegritySummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_not_delete_required: false }).defects)
      .toContain("integrity-is-delete-allowed");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_retrievable_required: false }).defects)
      .toContain("integrity-not-retrievable");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_source_retained_required: false }).defects)
      .toContain("integrity-source-not-retained");
    expect(validateParticipantIntegrityClaim({ ...c, auto_integrity_opened: true }).defects)
      .toContain("auto-integrity-claimed-opened");
    expect(validateParticipantIntegrityClaim({ ...c, delete_on_integrity_opened: true }).defects)
      .toContain("delete-on-integrity-claimed-opened");
    expect(validateParticipantIntegrityClaim({ ...c, permanent_delete_on_integrity_opened: true }).defects)
      .toContain("permanent-delete-on-integrity-claimed-opened");
    expect(participantIntegritySummary(c)).toContain("完整性不等于删除");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_compare_required: false }).defects)
      .toContain("integrity-compare-not-required");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_hash_value_not_shown_required: false }).defects)
      .toContain("hash-value-claimed-shown");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_algorithm_pinned_required: false }).defects)
      .toContain("integrity-algorithm-not-pinned");
    expect(participantIntegritySummary(c)).toContain("完整性须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantIntegritySummary(c)).toContain("完整性可检索找回");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_compare_required: false }).defects)
      .toContain("integrity-compare-not-required");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_count_match_required: false }).defects)
      .toContain("integrity-count-not-matched");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_mismatch_blocks_required: false }).defects)
      .toContain("integrity-mismatch-not-blocking");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_mismatch_ignored_opened: true }).defects)
      .toContain("integrity-mismatch-ignored-claimed-opened");
    expect(participantIntegritySummary(c)).toContain("完整性须带哈希核对");
    expect(participantIntegritySummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_algorithm_pinned_required: false }).defects)
      .toContain("integrity-algorithm-not-pinned");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_recompute_required: false }).defects)
      .toContain("integrity-recompute-not-required");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_skip_opened: true }).defects)
      .toContain("integrity-skip-claimed-opened");
    expect(participantIntegritySummary(c)).toContain("完整性须钉算法须重算核对不许跳过校验");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_full_scan_required: false }).defects)
      .toContain("integrity-full-scan-not-required");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_chain_continuous_required: false }).defects)
      .toContain("integrity-chain-not-continuous");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_gap_blocks_required: false }).defects)
      .toContain("integrity-gap-not-blocking");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_gap_ignored_opened: true }).defects)
      .toContain("integrity-gap-ignored-claimed-opened");
    expect(validateParticipantIntegrityClaim({ ...c, integrity_sampling_opened: true }).defects)
      .toContain("integrity-sampling-claimed-opened");
    expect(participantIntegritySummary(c)).toContain("完整性须全量扫描链条须连续不断缺口须阻断不许忽略放行不许抽样冒充全量");
  });
});
