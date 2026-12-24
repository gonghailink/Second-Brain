import { describe, expect, it } from "vitest";
import {
  currentParticipantReaddClaim,
  participantReaddLayout,
  participantReaddSummary,
  planCockpitParticipantReadd,
  validateParticipantReaddClaim,
} from "../../src/lib/cockpit-participant-readd-core";

const good = () => structuredClone(currentParticipantReaddClaim());

describe("cockpit-participant-readd-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantReaddClaim(good()).ok).toBe(true);
    expect(participantReaddLayout(good())).toEqual([
      ["readd-overview", "participant-readd"], ["readd-permission"],
    ]);
    expect(participantReaddSummary(good())).toContain("暂无参与人重新添加记录");
    expect(participantReaddSummary(good())).toContain("确认未开通参与人重新添加须提前提醒不罚不静默续期");
    expect(participantReaddSummary(good())).toContain("仅掩码预览身份须重新验证不沿用旧验证不沿用旧同意参与人须确认重新添加须提前通知重新添加须确认历史保留不自动重新添加不自动恢复旧权限不删历史不导出名单");
    expect(participantReaddSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantReaddClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantReaddClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantReaddClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantReaddLayout(d)).toEqual([
      ["readd-overview"], ["participant-readd"], ["readd-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantReaddClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_readd_count", "notice_participant_readd_count", "aggregate_participant_readd_count", "pending_participant_readd_count", "completed_participant_readd_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantReaddClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantReaddClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantReaddClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantReaddClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantReaddClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantReaddClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantReaddClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantReaddClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantReaddClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-readd-x";
    expect(validateParticipantReaddClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-readd rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantReaddClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-readd";
    expect(validateParticipantReaddClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "readd-permission";
    expect(validateParticipantReaddClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantReaddClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_readd_count", "notice_participant_readd_count", "aggregate_participant_readd_count",
      "pending_participant_readd_count", "completed_participant_readd_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantReaddClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_readd_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_readd",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_readd_notice_required", "fresh_verification_required",
      "history_retained_on_readd", "readd_confirmation_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantReaddClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantReaddClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_readd_opened", "participant_readd_applied", "notice_participant_readd_applied",
      "aggregate_participant_readd_applied", "external_participant_readd_sent",
      "email_participant_readd_sent", "sms_participant_readd_sent", "push_participant_readd_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_readd_bypass_enabled", "auto_participant_readd_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "auto_readd_participant_enabled", "delete_history_on_readd",
      "export_participant_readd_enabled",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantReaddClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantReaddClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantReaddClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantReaddClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantReaddClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_readd_count;
    expect(validateParticipantReaddClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantReaddClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_readd_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantReaddClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_readd_count"] = 0;
    expect(validateParticipantReaddClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantReaddClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantReaddClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantReaddClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantReaddClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantReaddClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantReaddClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人重新添加数据";
    expect(validateParticipantReaddClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantReaddClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantReaddClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantReaddClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantReaddClaim(c).ok).toBe(true);
    expect(participantReaddLayout(c)).toEqual([]);
    expect(participantReaddSummary(c)).toBe("");
    expect(participantReaddLayout(null)).toEqual([]);
    expect(participantReaddSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantReadd({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantReadd({ participantReaddCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantReadd({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantReadd({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantReadd({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantReadd(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantReadd(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantReadd({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("readd专有: 不沿用旧验证旧同意/参与人须确认/不自动恢复旧权限钉死", () => {
    const c = currentParticipantReaddClaim();
    expect(validateParticipantReaddClaim({ ...c, old_verification_not_reused: false }).defects)
      .toContain("old-verification-reused");
    expect(validateParticipantReaddClaim({ ...c, old_consent_not_reused: false }).defects)
      .toContain("old-consent-reused");
    expect(validateParticipantReaddClaim({ ...c, participant_confirmation_required: false }).defects)
      .toContain("participant-confirmation-not-required");
    expect(validateParticipantReaddClaim({ ...c, restore_old_permissions_opened: true }).defects)
      .toContain("restore-old-permissions-claimed-opened");
    expect(participantReaddSummary(c)).toContain("不沿用旧验证");
    expect(participantReaddSummary(c)).toContain("不自动恢复旧权限");
  });
});
