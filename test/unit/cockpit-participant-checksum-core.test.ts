import { describe, expect, it } from "vitest";
import {
  currentParticipantChecksumClaim,
  participantChecksumLayout,
  participantChecksumSummary,
  planCockpitParticipantChecksum,
  validateParticipantChecksumClaim,
} from "../../src/lib/cockpit-participant-checksum-core";

const good = () => structuredClone(currentParticipantChecksumClaim());

describe("cockpit-participant-checksum-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantChecksumClaim(good()).ok).toBe(true);
    expect(participantChecksumLayout(good())).toEqual([
      ["checksum-overview", "participant-checksum"], ["checksum-permission"],
    ]);
    expect(participantChecksumSummary(good())).toContain("暂无参与人校验和记录");
    expect(participantChecksumSummary(good())).toContain("确认未开通参与人校验和须提前提醒不罚不静默续期");
    expect(participantChecksumSummary(good())).toContain("仅掩码预览身份须验证校验和不可篡改只追加不改删校验和分页查看保留护栏防误删对账证据须引用原记录校验和须提前通知校验和须确认不清空不编辑不删校验和不导出名单校验和不等于删除校验和可检索找回源数据保留不自动校验和不永久删除校验和须带哈希核对条目数须与参与人数对版不符须阻断不自动生成校验和校验和须钉算法须重算核对不许跳过校验");
    expect(participantChecksumSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantChecksumClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantChecksumClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantChecksumClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantChecksumLayout(d)).toEqual([
      ["checksum-overview"], ["participant-checksum"], ["checksum-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantChecksumClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_checksum_count", "notice_participant_checksum_count", "aggregate_participant_checksum_count", "pending_participant_checksum_count", "completed_participant_checksum_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantChecksumClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantChecksumClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantChecksumClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantChecksumClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantChecksumClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantChecksumClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantChecksumClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantChecksumClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantChecksumClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-checksum-x";
    expect(validateParticipantChecksumClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-checksum rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantChecksumClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-checksum";
    expect(validateParticipantChecksumClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "checksum-permission";
    expect(validateParticipantChecksumClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantChecksumClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_checksum_count", "notice_participant_checksum_count", "aggregate_participant_checksum_count",
      "pending_participant_checksum_count", "completed_participant_checksum_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantChecksumClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_checksum_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_checksum",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_checksum_notice_required", "checksum_immutable_required",
      "checksum_append_only_required", "checksum_confirmation_required",
      "checksum_pagination_required", "checksum_retention_guardrail_required",
      "checksum_reference_required", "checksum_not_delete_required",
      "checksum_hash_required", "checksum_count_match_required",
      "checksum_mismatch_blocks_required", "checksum_algorithm_required",
      "checksum_recompute_required",
      "checksum_retrievable_required", "checksum_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantChecksumClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantChecksumClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_checksum_opened", "participant_checksum_applied", "notice_participant_checksum_applied",
      "aggregate_participant_checksum_applied", "external_participant_checksum_sent",
      "email_participant_checksum_sent", "sms_participant_checksum_sent", "push_participant_checksum_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_checksum_bypass_enabled", "auto_participant_checksum_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_checksum_opened", "delete_checksum_opened",
      "export_checksum_enabled", "edit_checksum_opened",
      "auto_checksum_opened", "delete_on_checksum_opened",
      "permanent_delete_on_checksum_opened", "checksum_mismatch_ignored_opened",
      "checksum_skip_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantChecksumClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantChecksumClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantChecksumClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantChecksumClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantChecksumClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_checksum_count;
    expect(validateParticipantChecksumClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantChecksumClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_checksum_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantChecksumClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_checksum_count"] = 0;
    expect(validateParticipantChecksumClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantChecksumClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantChecksumClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantChecksumClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantChecksumClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantChecksumClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantChecksumClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人校验和数据";
    expect(validateParticipantChecksumClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantChecksumClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantChecksumClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantChecksumClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantChecksumClaim(c).ok).toBe(true);
    expect(participantChecksumLayout(c)).toEqual([]);
    expect(participantChecksumSummary(c)).toBe("");
    expect(participantChecksumLayout(null)).toEqual([]);
    expect(participantChecksumSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantChecksum({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantChecksum({ participantChecksumCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantChecksum({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantChecksum({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantChecksum({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantChecksum(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantChecksum(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantChecksum({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("checksum专有: 校验和不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantChecksumClaim();
    expect(validateParticipantChecksumClaim({ ...c, checksum_pagination_required: false }).defects)
      .toContain("checksum-pagination-not-required");
    expect(validateParticipantChecksumClaim({ ...c, checksum_retention_guardrail_required: false }).defects)
      .toContain("checksum-retention-guardrail-not-required");
    expect(validateParticipantChecksumClaim({ ...c, checksum_reference_required: false }).defects)
      .toContain("checksum-reference-not-required");
    expect(validateParticipantChecksumClaim({ ...c, edit_checksum_opened: true }).defects)
      .toContain("edit-checksum-claimed-opened");
    expect(participantChecksumSummary(c)).toContain("校验和不可篡改");
    expect(participantChecksumSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantChecksumClaim({ ...c, checksum_not_delete_required: false }).defects)
      .toContain("checksum-is-delete-allowed");
    expect(validateParticipantChecksumClaim({ ...c, checksum_retrievable_required: false }).defects)
      .toContain("checksum-not-retrievable");
    expect(validateParticipantChecksumClaim({ ...c, checksum_source_retained_required: false }).defects)
      .toContain("checksum-source-not-retained");
    expect(validateParticipantChecksumClaim({ ...c, auto_checksum_opened: true }).defects)
      .toContain("auto-checksum-claimed-opened");
    expect(validateParticipantChecksumClaim({ ...c, delete_on_checksum_opened: true }).defects)
      .toContain("delete-on-checksum-claimed-opened");
    expect(validateParticipantChecksumClaim({ ...c, permanent_delete_on_checksum_opened: true }).defects)
      .toContain("permanent-delete-on-checksum-claimed-opened");
    expect(participantChecksumSummary(c)).toContain("校验和不等于删除");
    expect(participantChecksumSummary(c)).toContain("校验和可检索找回");
    expect(validateParticipantChecksumClaim({ ...c, checksum_hash_required: false }).defects)
      .toContain("checksum-hash-not-required");
    expect(validateParticipantChecksumClaim({ ...c, checksum_count_match_required: false }).defects)
      .toContain("checksum-count-not-matched");
    expect(validateParticipantChecksumClaim({ ...c, checksum_mismatch_blocks_required: false }).defects)
      .toContain("checksum-mismatch-not-blocking");
    expect(validateParticipantChecksumClaim({ ...c, checksum_mismatch_ignored_opened: true }).defects)
      .toContain("checksum-mismatch-ignored-claimed-opened");
    expect(participantChecksumSummary(c)).toContain("校验和须带哈希核对");
    expect(participantChecksumSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantChecksumClaim({ ...c, checksum_algorithm_required: false }).defects)
      .toContain("checksum-algorithm-not-required");
    expect(validateParticipantChecksumClaim({ ...c, checksum_recompute_required: false }).defects)
      .toContain("checksum-recompute-not-required");
    expect(validateParticipantChecksumClaim({ ...c, checksum_skip_opened: true }).defects)
      .toContain("checksum-skip-claimed-opened");
    expect(participantChecksumSummary(c)).toContain("校验和须钉算法须重算核对不许跳过校验");
  });
});
