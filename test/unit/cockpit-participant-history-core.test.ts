import { describe, expect, it } from "vitest";
import {
  currentParticipantHistoryClaim,
  participantHistoryLayout,
  participantHistorySummary,
  planCockpitParticipantHistory,
  validateParticipantHistoryClaim,
} from "../../src/lib/cockpit-participant-history-core";

const good = () => structuredClone(currentParticipantHistoryClaim());

describe("cockpit-participant-history-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantHistoryClaim(good()).ok).toBe(true);
    expect(participantHistoryLayout(good())).toEqual([
      ["history-overview", "participant-history"], ["history-permission"],
    ]);
    expect(participantHistorySummary(good())).toContain("暂无参与人历史记录");
    expect(participantHistorySummary(good())).toContain("确认未开通参与人历史须提前提醒不罚不静默续期");
    expect(participantHistorySummary(good())).toContain("仅掩码预览身份须验证历史不可篡改只追加不改删历史分页查看保留护栏防误删对账证据须引用原记录历史须提前通知历史须确认不清空不编辑不删历史不导出名单");
    expect(participantHistorySummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantHistoryClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantHistoryClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantHistoryClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantHistoryLayout(d)).toEqual([
      ["history-overview"], ["participant-history"], ["history-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantHistoryClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_history_count", "notice_participant_history_count", "aggregate_participant_history_count", "pending_participant_history_count", "completed_participant_history_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantHistoryClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantHistoryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantHistoryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantHistoryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantHistoryClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantHistoryClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantHistoryClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantHistoryClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantHistoryClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-history-x";
    expect(validateParticipantHistoryClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-history rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantHistoryClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-history";
    expect(validateParticipantHistoryClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "history-permission";
    expect(validateParticipantHistoryClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantHistoryClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_history_count", "notice_participant_history_count", "aggregate_participant_history_count",
      "pending_participant_history_count", "completed_participant_history_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantHistoryClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_history_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_history",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_history_notice_required", "history_immutable_required",
      "history_append_only_required", "history_confirmation_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantHistoryClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantHistoryClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_history_opened", "participant_history_applied", "notice_participant_history_applied",
      "aggregate_participant_history_applied", "external_participant_history_sent",
      "email_participant_history_sent", "sms_participant_history_sent", "push_participant_history_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_history_bypass_enabled", "auto_participant_history_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_history_opened", "delete_history_opened",
      "export_history_enabled",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantHistoryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantHistoryClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantHistoryClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantHistoryClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantHistoryClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_history_count;
    expect(validateParticipantHistoryClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantHistoryClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_history_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantHistoryClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_history_count"] = 0;
    expect(validateParticipantHistoryClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantHistoryClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantHistoryClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantHistoryClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantHistoryClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantHistoryClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantHistoryClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人历史数据";
    expect(validateParticipantHistoryClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantHistoryClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantHistoryClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantHistoryClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantHistoryClaim(c).ok).toBe(true);
    expect(participantHistoryLayout(c)).toEqual([]);
    expect(participantHistorySummary(c)).toBe("");
    expect(participantHistoryLayout(null)).toEqual([]);
    expect(participantHistorySummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantHistory({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantHistory({ participantHistoryCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantHistory({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantHistory({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantHistory({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantHistory(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantHistory(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantHistory({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("history专有: 历史不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantHistoryClaim();
    expect(validateParticipantHistoryClaim({ ...c, history_pagination_required: false }).defects)
      .toContain("history-pagination-not-required");
    expect(validateParticipantHistoryClaim({ ...c, history_retention_guardrail_required: false }).defects)
      .toContain("history-retention-guardrail-not-required");
    expect(validateParticipantHistoryClaim({ ...c, history_reference_required: false }).defects)
      .toContain("history-reference-not-required");
    expect(validateParticipantHistoryClaim({ ...c, edit_history_opened: true }).defects)
      .toContain("edit-history-claimed-opened");
    expect(participantHistorySummary(c)).toContain("历史不可篡改");
    expect(participantHistorySummary(c)).toContain("保留护栏防误删对账证据");
  });
});
