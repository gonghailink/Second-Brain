import { describe, expect, it } from "vitest";
import {
  currentParticipantVerifyHashClaim,
  participantVerifyHashLayout,
  participantVerifyHashSummary,
  planCockpitParticipantVerifyHash,
  validateParticipantVerifyHashClaim,
} from "../../src/lib/cockpit-participant-verify-hash-core";

const good = () => structuredClone(currentParticipantVerifyHashClaim());

describe("cockpit-participant-verify-hash-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantVerifyHashClaim(good()).ok).toBe(true);
    expect(participantVerifyHashLayout(good())).toEqual([
      ["verify-hash-overview", "participant-verify-hash"], ["verify-hash-permission"],
    ]);
    expect(participantVerifyHashSummary(good())).toContain("暂无参与人哈希核验记录");
    expect(participantVerifyHashSummary(good())).toContain("确认未开通参与人哈希核验须提前提醒不罚不静默续期");
    expect(participantVerifyHashSummary(good())).toContain("仅掩码预览身份须验证哈希核验不可篡改只追加不改删哈希核验分页查看保留护栏防误删对账证据须引用原记录哈希核验须提前通知哈希核验须确认不清空不编辑不删哈希核验不导出名单哈希核验不等于删除哈希核验可检索找回源数据保留不自动哈希核验不永久删除哈希核验须带哈希核对条目数须与参与人数对版不符须阻断不自动生成哈希核验哈希核验须钉算法须重算核对不许跳过校验哈希核验须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantVerifyHashSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantVerifyHashClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantVerifyHashClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantVerifyHashClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantVerifyHashLayout(d)).toEqual([
      ["verify-hash-overview"], ["participant-verify-hash"], ["verify-hash-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantVerifyHashClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_verify_hash_count", "notice_participant_verify_hash_count", "aggregate_participant_verify_hash_count", "pending_participant_verify_hash_count", "completed_participant_verify_hash_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantVerifyHashClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantVerifyHashClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantVerifyHashClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantVerifyHashClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantVerifyHashClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantVerifyHashClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantVerifyHashClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantVerifyHashClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantVerifyHashClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-verify-hash-x";
    expect(validateParticipantVerifyHashClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-verify-hash rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantVerifyHashClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-verify-hash";
    expect(validateParticipantVerifyHashClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "verify-hash-permission";
    expect(validateParticipantVerifyHashClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantVerifyHashClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_verify_hash_count", "notice_participant_verify_hash_count", "aggregate_participant_verify_hash_count",
      "pending_participant_verify_hash_count", "completed_participant_verify_hash_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantVerifyHashClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_verify_hash_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_verify_hash",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_verify_hash_notice_required", "verify_hash_immutable_required",
      "verify_hash_append_only_required", "verify_hash_confirmation_required",
      "verify_hash_pagination_required", "verify_hash_retention_guardrail_required",
      "verify_hash_reference_required", "verify_hash_not_delete_required",
      "verify_hash_compare_required", "verify_hash_count_match_required",
      "verify_hash_mismatch_blocks_required", "verify_hash_algorithm_pinned_required",
      "verify_hash_recompute_required", "hash_value_not_shown_required",
      "verify_hash_retrievable_required", "verify_hash_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantVerifyHashClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantVerifyHashClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_verify_hash_opened", "participant_verify_hash_applied", "notice_participant_verify_hash_applied",
      "aggregate_participant_verify_hash_applied", "external_participant_verify_hash_sent",
      "email_participant_verify_hash_sent", "sms_participant_verify_hash_sent", "push_participant_verify_hash_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_verify_hash_bypass_enabled", "auto_participant_verify_hash_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_verify_hash_opened", "delete_verify_hash_opened",
      "export_verify_hash_enabled", "edit_verify_hash_opened",
      "auto_verify_hash_opened", "delete_on_verify_hash_opened",
      "permanent_delete_on_verify_hash_opened", "verify_hash_mismatch_ignored_opened",
      "verify_hash_skip_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantVerifyHashClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantVerifyHashClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantVerifyHashClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantVerifyHashClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantVerifyHashClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_verify_hash_count;
    expect(validateParticipantVerifyHashClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantVerifyHashClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_verify_hash_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantVerifyHashClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_verify_hash_count"] = 0;
    expect(validateParticipantVerifyHashClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantVerifyHashClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantVerifyHashClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantVerifyHashClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantVerifyHashClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantVerifyHashClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantVerifyHashClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人哈希核验数据";
    expect(validateParticipantVerifyHashClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantVerifyHashClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantVerifyHashClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantVerifyHashClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantVerifyHashClaim(c).ok).toBe(true);
    expect(participantVerifyHashLayout(c)).toEqual([]);
    expect(participantVerifyHashSummary(c)).toBe("");
    expect(participantVerifyHashLayout(null)).toEqual([]);
    expect(participantVerifyHashSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantVerifyHash({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantVerifyHash({ participantVerifyHashCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantVerifyHash({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantVerifyHash({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantVerifyHash({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantVerifyHash(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantVerifyHash(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantVerifyHash({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("verify_hash专有: 哈希核验不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantVerifyHashClaim();
    expect(validateParticipantVerifyHashClaim({ ...c, verify_hash_pagination_required: false }).defects)
      .toContain("verify-hash-pagination-not-required");
    expect(validateParticipantVerifyHashClaim({ ...c, verify_hash_retention_guardrail_required: false }).defects)
      .toContain("verify-hash-retention-guardrail-not-required");
    expect(validateParticipantVerifyHashClaim({ ...c, verify_hash_reference_required: false }).defects)
      .toContain("verify-hash-reference-not-required");
    expect(validateParticipantVerifyHashClaim({ ...c, edit_verify_hash_opened: true }).defects)
      .toContain("edit-verify-hash-claimed-opened");
    expect(participantVerifyHashSummary(c)).toContain("哈希核验不可篡改");
    expect(participantVerifyHashSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantVerifyHashClaim({ ...c, verify_hash_not_delete_required: false }).defects)
      .toContain("verify-hash-is-delete-allowed");
    expect(validateParticipantVerifyHashClaim({ ...c, verify_hash_retrievable_required: false }).defects)
      .toContain("verify-hash-not-retrievable");
    expect(validateParticipantVerifyHashClaim({ ...c, verify_hash_source_retained_required: false }).defects)
      .toContain("verify-hash-source-not-retained");
    expect(validateParticipantVerifyHashClaim({ ...c, auto_verify_hash_opened: true }).defects)
      .toContain("auto-verify-hash-claimed-opened");
    expect(validateParticipantVerifyHashClaim({ ...c, delete_on_verify_hash_opened: true }).defects)
      .toContain("delete-on-verify-hash-claimed-opened");
    expect(validateParticipantVerifyHashClaim({ ...c, permanent_delete_on_verify_hash_opened: true }).defects)
      .toContain("permanent-delete-on-verify-hash-claimed-opened");
    expect(participantVerifyHashSummary(c)).toContain("哈希核验不等于删除");
    expect(validateParticipantVerifyHashClaim({ ...c, verify_hash_compare_required: false }).defects)
      .toContain("verify-hash-compare-not-required");
    expect(validateParticipantVerifyHashClaim({ ...c, hash_value_not_shown_required: false }).defects)
      .toContain("hash-value-claimed-shown");
    expect(validateParticipantVerifyHashClaim({ ...c, verify_hash_algorithm_pinned_required: false }).defects)
      .toContain("verify-hash-algorithm-not-pinned");
    expect(participantVerifyHashSummary(c)).toContain("哈希核验须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantVerifyHashSummary(c)).toContain("哈希核验可检索找回");
    expect(validateParticipantVerifyHashClaim({ ...c, verify_hash_compare_required: false }).defects)
      .toContain("verify-hash-compare-not-required");
    expect(validateParticipantVerifyHashClaim({ ...c, verify_hash_count_match_required: false }).defects)
      .toContain("verify-hash-count-not-matched");
    expect(validateParticipantVerifyHashClaim({ ...c, verify_hash_mismatch_blocks_required: false }).defects)
      .toContain("verify-hash-mismatch-not-blocking");
    expect(validateParticipantVerifyHashClaim({ ...c, verify_hash_mismatch_ignored_opened: true }).defects)
      .toContain("verify-hash-mismatch-ignored-claimed-opened");
    expect(participantVerifyHashSummary(c)).toContain("哈希核验须带哈希核对");
    expect(participantVerifyHashSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantVerifyHashClaim({ ...c, verify_hash_algorithm_pinned_required: false }).defects)
      .toContain("verify-hash-algorithm-not-pinned");
    expect(validateParticipantVerifyHashClaim({ ...c, verify_hash_recompute_required: false }).defects)
      .toContain("verify-hash-recompute-not-required");
    expect(validateParticipantVerifyHashClaim({ ...c, verify_hash_skip_opened: true }).defects)
      .toContain("verify-hash-skip-claimed-opened");
    expect(participantVerifyHashSummary(c)).toContain("哈希核验须钉算法须重算核对不许跳过校验");
  });
});
