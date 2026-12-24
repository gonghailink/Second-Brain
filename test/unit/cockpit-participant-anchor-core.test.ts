import { describe, expect, it } from "vitest";
import {
  currentParticipantAnchorClaim,
  participantAnchorLayout,
  participantAnchorSummary,
  planCockpitParticipantAnchor,
  validateParticipantAnchorClaim,
} from "../../src/lib/cockpit-participant-anchor-core";

const good = () => structuredClone(currentParticipantAnchorClaim());

describe("cockpit-participant-anchor-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantAnchorClaim(good()).ok).toBe(true);
    expect(participantAnchorLayout(good())).toEqual([
      ["anchor-overview", "participant-anchor"], ["anchor-permission"],
    ]);
    expect(participantAnchorSummary(good())).toContain("暂无参与人锚点记录");
    expect(participantAnchorSummary(good())).toContain("确认未开通参与人锚点须提前提醒不罚不静默续期");
    expect(participantAnchorSummary(good())).toContain("仅掩码预览身份须验证锚点不可篡改只追加不改删锚点分页查看保留护栏防误删对账证据须引用原记录锚点须提前通知锚点须确认不清空不编辑不删锚点不导出名单锚点不等于删除锚点可检索找回源数据保留不自动锚点不永久删除锚点须带哈希核对条目数须与参与人数对版不符须阻断不自动生成锚点锚点须钉算法须重算核对不许跳过校验锚点须逐文件比对哈希算法须钉死哈希值不显须重算比对锚点须创世锚定可信来源不许换锚锚点须钉死不可移不许移锚忽略放行");
    expect(participantAnchorSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantAnchorClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantAnchorClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantAnchorClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantAnchorLayout(d)).toEqual([
      ["anchor-overview"], ["participant-anchor"], ["anchor-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantAnchorClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_anchor_count", "notice_participant_anchor_count", "aggregate_participant_anchor_count", "pending_participant_anchor_count", "completed_participant_anchor_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantAnchorClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantAnchorClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantAnchorClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantAnchorClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantAnchorClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantAnchorClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantAnchorClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantAnchorClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantAnchorClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-anchor-x";
    expect(validateParticipantAnchorClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-anchor rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantAnchorClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-anchor";
    expect(validateParticipantAnchorClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "anchor-permission";
    expect(validateParticipantAnchorClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantAnchorClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_anchor_count", "notice_participant_anchor_count", "aggregate_participant_anchor_count",
      "pending_participant_anchor_count", "completed_participant_anchor_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantAnchorClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_anchor_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_anchor",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_anchor_notice_required", "anchor_immutable_required",
      "anchor_append_only_required", "anchor_confirmation_required",
      "anchor_pagination_required", "anchor_retention_guardrail_required",
      "anchor_reference_required", "anchor_not_delete_required",
      "anchor_compare_required", "anchor_count_match_required",
      "anchor_mismatch_blocks_required", "anchor_algorithm_pinned_required",
      "anchor_recompute_required", "anchor_hash_not_shown_required",
      "anchor_genesis_required", "anchor_trusted_source_required",
      "anchor_no_replacement_required", "anchor_pinned_required",
      "anchor_retrievable_required", "anchor_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantAnchorClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantAnchorClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_anchor_opened", "participant_anchor_applied", "notice_participant_anchor_applied",
      "aggregate_participant_anchor_applied", "external_participant_anchor_sent",
      "email_participant_anchor_sent", "sms_participant_anchor_sent", "push_participant_anchor_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_anchor_bypass_enabled", "auto_participant_anchor_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_anchor_opened", "delete_anchor_opened",
      "export_anchor_enabled", "edit_anchor_opened",
      "auto_anchor_opened", "delete_on_anchor_opened",
      "permanent_delete_on_anchor_opened", "anchor_mismatch_ignored_opened",
      "anchor_skip_opened", "anchor_replacement_opened",
      "anchor_move_ignored_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantAnchorClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantAnchorClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantAnchorClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantAnchorClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantAnchorClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_anchor_count;
    expect(validateParticipantAnchorClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantAnchorClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_anchor_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantAnchorClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_anchor_count"] = 0;
    expect(validateParticipantAnchorClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantAnchorClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantAnchorClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantAnchorClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantAnchorClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantAnchorClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantAnchorClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人锚点数据";
    expect(validateParticipantAnchorClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantAnchorClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantAnchorClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantAnchorClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantAnchorClaim(c).ok).toBe(true);
    expect(participantAnchorLayout(c)).toEqual([]);
    expect(participantAnchorSummary(c)).toBe("");
    expect(participantAnchorLayout(null)).toEqual([]);
    expect(participantAnchorSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantAnchor({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantAnchor({ participantAnchorCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantAnchor({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantAnchor({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantAnchor({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantAnchor(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantAnchor(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantAnchor({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("anchor专有: 创世锚定/可信来源/不许换锚/钉死不可移, 锚点不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantAnchorClaim();
    expect(validateParticipantAnchorClaim({ ...c, anchor_pagination_required: false }).defects)
      .toContain("anchor-pagination-not-required");
    expect(validateParticipantAnchorClaim({ ...c, anchor_retention_guardrail_required: false }).defects)
      .toContain("anchor-retention-guardrail-not-required");
    expect(validateParticipantAnchorClaim({ ...c, anchor_reference_required: false }).defects)
      .toContain("anchor-reference-not-required");
    expect(validateParticipantAnchorClaim({ ...c, edit_anchor_opened: true }).defects)
      .toContain("edit-anchor-claimed-opened");
    expect(participantAnchorSummary(c)).toContain("锚点不可篡改");
    expect(participantAnchorSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantAnchorClaim({ ...c, anchor_not_delete_required: false }).defects)
      .toContain("anchor-is-delete-allowed");
    expect(validateParticipantAnchorClaim({ ...c, anchor_retrievable_required: false }).defects)
      .toContain("anchor-not-retrievable");
    expect(validateParticipantAnchorClaim({ ...c, anchor_source_retained_required: false }).defects)
      .toContain("anchor-source-not-retained");
    expect(validateParticipantAnchorClaim({ ...c, auto_anchor_opened: true }).defects)
      .toContain("auto-anchor-claimed-opened");
    expect(validateParticipantAnchorClaim({ ...c, delete_on_anchor_opened: true }).defects)
      .toContain("delete-on-anchor-claimed-opened");
    expect(validateParticipantAnchorClaim({ ...c, permanent_delete_on_anchor_opened: true }).defects)
      .toContain("permanent-delete-on-anchor-claimed-opened");
    expect(participantAnchorSummary(c)).toContain("锚点不等于删除");
    expect(validateParticipantAnchorClaim({ ...c, anchor_compare_required: false }).defects)
      .toContain("anchor-compare-not-required");
    expect(validateParticipantAnchorClaim({ ...c, anchor_hash_not_shown_required: false }).defects)
      .toContain("anchor-hash-claimed-shown");
    expect(validateParticipantAnchorClaim({ ...c, anchor_algorithm_pinned_required: false }).defects)
      .toContain("anchor-algorithm-not-pinned");
    expect(participantAnchorSummary(c)).toContain("锚点须逐文件比对哈希算法须钉死哈希值不显须重算比对锚点须创世锚定可信来源不许换锚锚点须钉死不可移不许移锚忽略放行");
    expect(participantAnchorSummary(c)).toContain("锚点可检索找回");
    expect(validateParticipantAnchorClaim({ ...c, anchor_compare_required: false }).defects)
      .toContain("anchor-compare-not-required");
    expect(validateParticipantAnchorClaim({ ...c, anchor_count_match_required: false }).defects)
      .toContain("anchor-count-not-matched");
    expect(validateParticipantAnchorClaim({ ...c, anchor_mismatch_blocks_required: false }).defects)
      .toContain("anchor-mismatch-not-blocking");
    expect(validateParticipantAnchorClaim({ ...c, anchor_mismatch_ignored_opened: true }).defects)
      .toContain("anchor-mismatch-ignored-claimed-opened");
    expect(participantAnchorSummary(c)).toContain("锚点须带哈希核对");
    expect(participantAnchorSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantAnchorClaim({ ...c, anchor_algorithm_pinned_required: false }).defects)
      .toContain("anchor-algorithm-not-pinned");
    expect(validateParticipantAnchorClaim({ ...c, anchor_recompute_required: false }).defects)
      .toContain("anchor-recompute-not-required");
    expect(validateParticipantAnchorClaim({ ...c, anchor_skip_opened: true }).defects)
      .toContain("anchor-skip-claimed-opened");
    expect(participantAnchorSummary(c)).toContain("锚点须钉算法须重算核对不许跳过校验");
    expect(validateParticipantAnchorClaim({ ...c, anchor_genesis_required: false }).defects)
      .toContain("anchor-genesis-not-required");
    expect(validateParticipantAnchorClaim({ ...c, anchor_trusted_source_required: false }).defects)
      .toContain("anchor-trusted-source-not-required");
    expect(validateParticipantAnchorClaim({ ...c, anchor_no_replacement_required: false }).defects)
      .toContain("anchor-replacement-allowed");
    expect(validateParticipantAnchorClaim({ ...c, anchor_pinned_required: false }).defects)
      .toContain("anchor-not-pinned");
    expect(validateParticipantAnchorClaim({ ...c, anchor_replacement_opened: true }).defects)
      .toContain("anchor-replacement-claimed-opened");
    expect(validateParticipantAnchorClaim({ ...c, anchor_move_ignored_opened: true }).defects)
      .toContain("anchor-move-ignored-claimed-opened");
    expect(participantAnchorSummary(c)).toContain("锚点须创世锚定可信来源不许换锚锚点须钉死不可移不许移锚忽略放行");
  });
});
