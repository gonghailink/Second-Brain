import { describe, expect, it } from "vitest";
import {
  currentParticipantDetailClaim,
  participantDetailLayout,
  participantDetailSummary,
  planCockpitParticipantDetail,
  validateParticipantDetailClaim,
} from "../../src/lib/cockpit-participant-detail-core";

const good = () => structuredClone(currentParticipantDetailClaim());

describe("cockpit-participant-detail-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantDetailClaim(good()).ok).toBe(true);
    expect(participantDetailLayout(good())).toEqual([
      ["detail-overview", "participant-detail"], ["detail-permission"],
    ]);
    expect(participantDetailSummary(good())).toContain("暂无参与人详情记录");
    expect(participantDetailSummary(good())).toContain("确认未开通参与人详情须提前提醒不罚不静默续期");
    expect(participantDetailSummary(good())).toContain("仅掩码预览身份须验证邀请须确认详情须分页不自动邀请不导出名单");
    expect(participantDetailSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantDetailClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantDetailClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantDetailClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantDetailLayout(d)).toEqual([
      ["detail-overview"], ["participant-detail"], ["detail-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantDetailClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_detail_count", "notice_participant_detail_count", "aggregate_participant_detail_count", "pending_participant_detail_count", "completed_participant_detail_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantDetailClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantDetailClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantDetailClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantDetailClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantDetailClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantDetailClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantDetailClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantDetailClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantDetailClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-detail-x";
    expect(validateParticipantDetailClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-detail rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantDetailClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-detail";
    expect(validateParticipantDetailClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "detail-permission";
    expect(validateParticipantDetailClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantDetailClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_detail_count", "notice_participant_detail_count", "aggregate_participant_detail_count",
      "pending_participant_detail_count", "completed_participant_detail_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantDetailClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_detail_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_detail",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_invite_requires_confirmation", "detail_confirmation_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantDetailClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantDetailClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_detail_opened", "participant_detail_applied", "notice_participant_detail_applied",
      "aggregate_participant_detail_applied", "external_participant_detail_sent",
      "email_participant_detail_sent", "sms_participant_detail_sent", "push_participant_detail_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_detail_bypass_enabled", "auto_participant_detail_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "auto_invite_participant_enabled", "export_participant_detail_enabled",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantDetailClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantDetailClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantDetailClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantDetailClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantDetailClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_detail_count;
    expect(validateParticipantDetailClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantDetailClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_detail_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantDetailClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_detail_count"] = 0;
    expect(validateParticipantDetailClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantDetailClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantDetailClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantDetailClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantDetailClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantDetailClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantDetailClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人详情数据";
    expect(validateParticipantDetailClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantDetailClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantDetailClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantDetailClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantDetailClaim(c).ok).toBe(true);
    expect(participantDetailLayout(c)).toEqual([]);
    expect(participantDetailSummary(c)).toBe("");
    expect(participantDetailLayout(null)).toEqual([]);
    expect(participantDetailSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantDetail({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantDetail({ participantDetailCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantDetail({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantDetail({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantDetail({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantDetail(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantDetail(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantDetail({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });
});
