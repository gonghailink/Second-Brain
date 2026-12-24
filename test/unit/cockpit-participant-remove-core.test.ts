import { describe, expect, it } from "vitest";
import {
  currentParticipantRemoveClaim,
  participantRemoveLayout,
  participantRemoveSummary,
  planCockpitParticipantRemove,
  validateParticipantRemoveClaim,
} from "../../src/lib/cockpit-participant-remove-core";

const good = () => structuredClone(currentParticipantRemoveClaim());

describe("cockpit-participant-remove-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantRemoveClaim(good()).ok).toBe(true);
    expect(participantRemoveLayout(good())).toEqual([
      ["remove-overview", "participant-remove"], ["remove-permission"],
    ]);
    expect(participantRemoveSummary(good())).toContain("暂无参与人删除记录");
    expect(participantRemoveSummary(good())).toContain("确认未开通参与人删除须提前提醒不罚不静默续期");
    expect(participantRemoveSummary(good())).toContain("仅掩码预览身份须验证删除须提前通知删除须确认重新添加须重新验证历史保留不自动删除不删历史不导出名单");
    expect(participantRemoveSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantRemoveClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantRemoveClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantRemoveClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantRemoveLayout(d)).toEqual([
      ["remove-overview"], ["participant-remove"], ["remove-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantRemoveClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_remove_count", "notice_participant_remove_count", "aggregate_participant_remove_count", "pending_participant_remove_count", "completed_participant_remove_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantRemoveClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantRemoveClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantRemoveClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantRemoveClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantRemoveClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantRemoveClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantRemoveClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantRemoveClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantRemoveClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-remove-x";
    expect(validateParticipantRemoveClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-remove rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantRemoveClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-remove";
    expect(validateParticipantRemoveClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "remove-permission";
    expect(validateParticipantRemoveClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantRemoveClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_remove_count", "notice_participant_remove_count", "aggregate_participant_remove_count",
      "pending_participant_remove_count", "completed_participant_remove_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantRemoveClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_remove_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_remove",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_remove_notice_required", "readd_requires_fresh_verification",
      "history_retained_on_remove", "remove_confirmation_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantRemoveClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantRemoveClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_remove_opened", "participant_remove_applied", "notice_participant_remove_applied",
      "aggregate_participant_remove_applied", "external_participant_remove_sent",
      "email_participant_remove_sent", "sms_participant_remove_sent", "push_participant_remove_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_remove_bypass_enabled", "auto_participant_remove_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "auto_remove_participant_enabled", "delete_history_on_remove",
      "export_participant_remove_enabled",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantRemoveClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantRemoveClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantRemoveClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantRemoveClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantRemoveClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_remove_count;
    expect(validateParticipantRemoveClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantRemoveClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_remove_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantRemoveClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_remove_count"] = 0;
    expect(validateParticipantRemoveClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantRemoveClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantRemoveClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantRemoveClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantRemoveClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantRemoveClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantRemoveClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人删除数据";
    expect(validateParticipantRemoveClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantRemoveClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantRemoveClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantRemoveClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantRemoveClaim(c).ok).toBe(true);
    expect(participantRemoveLayout(c)).toEqual([]);
    expect(participantRemoveSummary(c)).toBe("");
    expect(participantRemoveLayout(null)).toEqual([]);
    expect(participantRemoveSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantRemove({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantRemove({ participantRemoveCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantRemove({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantRemove({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantRemove({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantRemove(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantRemove(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantRemove({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });
});
