import { describe, expect, it } from "vitest";
import {
  currentParticipantArchiveClaim,
  participantArchiveLayout,
  participantArchiveSummary,
  planCockpitParticipantArchive,
  validateParticipantArchiveClaim,
} from "../../src/lib/cockpit-participant-archive-core";

const good = () => structuredClone(currentParticipantArchiveClaim());

describe("cockpit-participant-archive-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantArchiveClaim(good()).ok).toBe(true);
    expect(participantArchiveLayout(good())).toEqual([
      ["archive-overview", "participant-archive"], ["archive-permission"],
    ]);
    expect(participantArchiveSummary(good())).toContain("暂无参与人归档记录");
    expect(participantArchiveSummary(good())).toContain("确认未开通参与人归档须提前提醒不罚不静默续期");
    expect(participantArchiveSummary(good())).toContain("仅掩码预览身份须验证归档不可篡改只追加不改删归档分页查看保留护栏防误删对账证据须引用原记录归档须提前通知归档须确认不清空不编辑不删归档不导出名单归档不等于删除归档可检索找回源数据保留不自动归档不永久删除");
    expect(participantArchiveSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantArchiveClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantArchiveClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantArchiveClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantArchiveLayout(d)).toEqual([
      ["archive-overview"], ["participant-archive"], ["archive-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantArchiveClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_archive_count", "notice_participant_archive_count", "aggregate_participant_archive_count", "pending_participant_archive_count", "completed_participant_archive_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantArchiveClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantArchiveClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantArchiveClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantArchiveClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantArchiveClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantArchiveClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantArchiveClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantArchiveClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantArchiveClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-archive-x";
    expect(validateParticipantArchiveClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-archive rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantArchiveClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-archive";
    expect(validateParticipantArchiveClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "archive-permission";
    expect(validateParticipantArchiveClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantArchiveClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_archive_count", "notice_participant_archive_count", "aggregate_participant_archive_count",
      "pending_participant_archive_count", "completed_participant_archive_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantArchiveClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_archive_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_archive",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_archive_notice_required", "archive_immutable_required",
      "archive_append_only_required", "archive_confirmation_required",
      "archive_pagination_required", "archive_retention_guardrail_required",
      "archive_reference_required", "archive_not_delete_required",
      "archive_retrievable_required", "archive_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantArchiveClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantArchiveClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_archive_opened", "participant_archive_applied", "notice_participant_archive_applied",
      "aggregate_participant_archive_applied", "external_participant_archive_sent",
      "email_participant_archive_sent", "sms_participant_archive_sent", "push_participant_archive_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_archive_bypass_enabled", "auto_participant_archive_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_archive_opened", "delete_archive_opened",
      "export_archive_enabled", "edit_archive_opened",
      "auto_archive_opened", "delete_on_archive_opened",
      "permanent_delete_on_archive_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantArchiveClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantArchiveClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantArchiveClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantArchiveClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantArchiveClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_archive_count;
    expect(validateParticipantArchiveClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantArchiveClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_archive_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantArchiveClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_archive_count"] = 0;
    expect(validateParticipantArchiveClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantArchiveClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantArchiveClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantArchiveClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantArchiveClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantArchiveClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantArchiveClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人归档数据";
    expect(validateParticipantArchiveClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantArchiveClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantArchiveClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantArchiveClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantArchiveClaim(c).ok).toBe(true);
    expect(participantArchiveLayout(c)).toEqual([]);
    expect(participantArchiveSummary(c)).toBe("");
    expect(participantArchiveLayout(null)).toEqual([]);
    expect(participantArchiveSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantArchive({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantArchive({ participantArchiveCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantArchive({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantArchive({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantArchive({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantArchive(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantArchive(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantArchive({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("archive专有: 归档不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantArchiveClaim();
    expect(validateParticipantArchiveClaim({ ...c, archive_pagination_required: false }).defects)
      .toContain("archive-pagination-not-required");
    expect(validateParticipantArchiveClaim({ ...c, archive_retention_guardrail_required: false }).defects)
      .toContain("archive-retention-guardrail-not-required");
    expect(validateParticipantArchiveClaim({ ...c, archive_reference_required: false }).defects)
      .toContain("archive-reference-not-required");
    expect(validateParticipantArchiveClaim({ ...c, edit_archive_opened: true }).defects)
      .toContain("edit-archive-claimed-opened");
    expect(participantArchiveSummary(c)).toContain("归档不可篡改");
    expect(participantArchiveSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantArchiveClaim({ ...c, archive_not_delete_required: false }).defects)
      .toContain("archive-is-delete-allowed");
    expect(validateParticipantArchiveClaim({ ...c, archive_retrievable_required: false }).defects)
      .toContain("archive-not-retrievable");
    expect(validateParticipantArchiveClaim({ ...c, archive_source_retained_required: false }).defects)
      .toContain("archive-source-not-retained");
    expect(validateParticipantArchiveClaim({ ...c, auto_archive_opened: true }).defects)
      .toContain("auto-archive-claimed-opened");
    expect(validateParticipantArchiveClaim({ ...c, delete_on_archive_opened: true }).defects)
      .toContain("delete-on-archive-claimed-opened");
    expect(validateParticipantArchiveClaim({ ...c, permanent_delete_on_archive_opened: true }).defects)
      .toContain("permanent-delete-on-archive-claimed-opened");
    expect(participantArchiveSummary(c)).toContain("归档不等于删除");
    expect(participantArchiveSummary(c)).toContain("归档可检索找回");
  });
});
