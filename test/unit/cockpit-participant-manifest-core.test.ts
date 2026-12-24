import { describe, expect, it } from "vitest";
import {
  currentParticipantManifestClaim,
  participantManifestLayout,
  participantManifestSummary,
  planCockpitParticipantManifest,
  validateParticipantManifestClaim,
} from "../../src/lib/cockpit-participant-manifest-core";

const good = () => structuredClone(currentParticipantManifestClaim());

describe("cockpit-participant-manifest-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantManifestClaim(good()).ok).toBe(true);
    expect(participantManifestLayout(good())).toEqual([
      ["manifest-overview", "participant-manifest"], ["manifest-permission"],
    ]);
    expect(participantManifestSummary(good())).toContain("暂无参与人清单记录");
    expect(participantManifestSummary(good())).toContain("确认未开通参与人清单须提前提醒不罚不静默续期");
    expect(participantManifestSummary(good())).toContain("仅掩码预览身份须验证清单不可篡改只追加不改删清单分页查看保留护栏防误删对账证据须引用原记录清单须提前通知清单须确认不清空不编辑不删清单不导出名单清单不等于删除清单可检索找回源数据保留不自动清单不永久删除清单须带哈希核对条目数须与参与人数对版不符须阻断不自动生成清单");
    expect(participantManifestSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantManifestClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantManifestClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantManifestClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantManifestLayout(d)).toEqual([
      ["manifest-overview"], ["participant-manifest"], ["manifest-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantManifestClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_manifest_count", "notice_participant_manifest_count", "aggregate_participant_manifest_count", "pending_participant_manifest_count", "completed_participant_manifest_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantManifestClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantManifestClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantManifestClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantManifestClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantManifestClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantManifestClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantManifestClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantManifestClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantManifestClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-manifest-x";
    expect(validateParticipantManifestClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-manifest rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantManifestClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-manifest";
    expect(validateParticipantManifestClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "manifest-permission";
    expect(validateParticipantManifestClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantManifestClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_manifest_count", "notice_participant_manifest_count", "aggregate_participant_manifest_count",
      "pending_participant_manifest_count", "completed_participant_manifest_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantManifestClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_manifest_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_manifest",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_manifest_notice_required", "manifest_immutable_required",
      "manifest_append_only_required", "manifest_confirmation_required",
      "manifest_pagination_required", "manifest_retention_guardrail_required",
      "manifest_reference_required", "manifest_not_delete_required",
      "manifest_hash_required", "manifest_count_match_required",
      "manifest_mismatch_blocks_required",
      "manifest_retrievable_required", "manifest_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantManifestClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantManifestClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_manifest_opened", "participant_manifest_applied", "notice_participant_manifest_applied",
      "aggregate_participant_manifest_applied", "external_participant_manifest_sent",
      "email_participant_manifest_sent", "sms_participant_manifest_sent", "push_participant_manifest_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_manifest_bypass_enabled", "auto_participant_manifest_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_manifest_opened", "delete_manifest_opened",
      "export_manifest_enabled", "edit_manifest_opened",
      "auto_manifest_opened", "delete_on_manifest_opened",
      "permanent_delete_on_manifest_opened", "manifest_mismatch_ignored_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantManifestClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantManifestClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantManifestClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantManifestClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantManifestClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_manifest_count;
    expect(validateParticipantManifestClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantManifestClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_manifest_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantManifestClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_manifest_count"] = 0;
    expect(validateParticipantManifestClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantManifestClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantManifestClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantManifestClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantManifestClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantManifestClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantManifestClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人清单数据";
    expect(validateParticipantManifestClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantManifestClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantManifestClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantManifestClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantManifestClaim(c).ok).toBe(true);
    expect(participantManifestLayout(c)).toEqual([]);
    expect(participantManifestSummary(c)).toBe("");
    expect(participantManifestLayout(null)).toEqual([]);
    expect(participantManifestSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantManifest({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantManifest({ participantManifestCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantManifest({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantManifest({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantManifest({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantManifest(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantManifest(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantManifest({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("manifest专有: 清单不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantManifestClaim();
    expect(validateParticipantManifestClaim({ ...c, manifest_pagination_required: false }).defects)
      .toContain("manifest-pagination-not-required");
    expect(validateParticipantManifestClaim({ ...c, manifest_retention_guardrail_required: false }).defects)
      .toContain("manifest-retention-guardrail-not-required");
    expect(validateParticipantManifestClaim({ ...c, manifest_reference_required: false }).defects)
      .toContain("manifest-reference-not-required");
    expect(validateParticipantManifestClaim({ ...c, edit_manifest_opened: true }).defects)
      .toContain("edit-manifest-claimed-opened");
    expect(participantManifestSummary(c)).toContain("清单不可篡改");
    expect(participantManifestSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantManifestClaim({ ...c, manifest_not_delete_required: false }).defects)
      .toContain("manifest-is-delete-allowed");
    expect(validateParticipantManifestClaim({ ...c, manifest_retrievable_required: false }).defects)
      .toContain("manifest-not-retrievable");
    expect(validateParticipantManifestClaim({ ...c, manifest_source_retained_required: false }).defects)
      .toContain("manifest-source-not-retained");
    expect(validateParticipantManifestClaim({ ...c, auto_manifest_opened: true }).defects)
      .toContain("auto-manifest-claimed-opened");
    expect(validateParticipantManifestClaim({ ...c, delete_on_manifest_opened: true }).defects)
      .toContain("delete-on-manifest-claimed-opened");
    expect(validateParticipantManifestClaim({ ...c, permanent_delete_on_manifest_opened: true }).defects)
      .toContain("permanent-delete-on-manifest-claimed-opened");
    expect(participantManifestSummary(c)).toContain("清单不等于删除");
    expect(participantManifestSummary(c)).toContain("清单可检索找回");
    expect(validateParticipantManifestClaim({ ...c, manifest_hash_required: false }).defects)
      .toContain("manifest-hash-not-required");
    expect(validateParticipantManifestClaim({ ...c, manifest_count_match_required: false }).defects)
      .toContain("manifest-count-not-matched");
    expect(validateParticipantManifestClaim({ ...c, manifest_mismatch_blocks_required: false }).defects)
      .toContain("manifest-mismatch-not-blocking");
    expect(validateParticipantManifestClaim({ ...c, manifest_mismatch_ignored_opened: true }).defects)
      .toContain("manifest-mismatch-ignored-claimed-opened");
    expect(participantManifestSummary(c)).toContain("清单须带哈希核对");
    expect(participantManifestSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
  });
});
