import { describe, expect, it } from "vitest";
import {
  currentParticipantFirstLinkClaim,
  participantFirstLinkLayout,
  participantFirstLinkSummary,
  planCockpitParticipantFirstLink,
  validateParticipantFirstLinkClaim,
} from "../../src/lib/cockpit-participant-first-link-core";

const good = () => structuredClone(currentParticipantFirstLinkClaim());

describe("cockpit-participant-first-link-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantFirstLinkClaim(good()).ok).toBe(true);
    expect(participantFirstLinkLayout(good())).toEqual([
      ["first-link-overview", "participant-first-link"], ["first-link-permission"],
    ]);
    expect(participantFirstLinkSummary(good())).toContain("暂无参与人首环记录");
    expect(participantFirstLinkSummary(good())).toContain("确认未开通参与人首环须提前提醒不罚不静默续期");
    expect(participantFirstLinkSummary(good())).toContain("仅掩码预览身份须验证首环不可篡改只追加不改删首环分页查看保留护栏防误删对账证据须引用原记录首环须提前通知首环须确认不清空不编辑不删首环不导出名单首环不等于删除首环可检索找回源数据保留不自动首环不永久删除首环须带哈希核对条目数须与参与人数对版不符须阻断不自动生成首环首环须钉算法须重算核对不许跳过校验首环须逐文件比对哈希算法须钉死哈希值不显须重算比对首环须为首条记录可信来源不许换首环首环须钉死不可移不许移锚忽略放行首环序号恒为一须引用创世锚点第二环须引用首环断首环须阻断不许伪造前环哈希不许跳号");
    expect(participantFirstLinkSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantFirstLinkClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantFirstLinkClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantFirstLinkClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantFirstLinkLayout(d)).toEqual([
      ["first-link-overview"], ["participant-first-link"], ["first-link-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantFirstLinkClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_first_link_count", "notice_participant_first_link_count", "aggregate_participant_first_link_count", "pending_participant_first_link_count", "completed_participant_first_link_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantFirstLinkClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantFirstLinkClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantFirstLinkClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantFirstLinkClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantFirstLinkClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantFirstLinkClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantFirstLinkClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantFirstLinkClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantFirstLinkClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-first-link-x";
    expect(validateParticipantFirstLinkClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-first-link rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantFirstLinkClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-first-link";
    expect(validateParticipantFirstLinkClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "first-link-permission";
    expect(validateParticipantFirstLinkClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantFirstLinkClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_first_link_count", "notice_participant_first_link_count", "aggregate_participant_first_link_count",
      "pending_participant_first_link_count", "completed_participant_first_link_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantFirstLinkClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_first_link_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_first_link",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_first_link_notice_required", "first_link_immutable_required",
      "first_link_append_only_required", "first_link_confirmation_required",
      "first_link_pagination_required", "first_link_retention_guardrail_required",
      "first_link_reference_required", "first_link_not_delete_required",
      "first_link_compare_required", "first_link_count_match_required",
      "first_link_mismatch_blocks_required", "first_link_algorithm_pinned_required",
      "first_link_recompute_required", "first_link_hash_not_shown_required",
      "first_link_first_entry_required", "first_link_trusted_source_required",
      "first_link_no_replacement_required", "first_link_pinned_required",
      "first_link_retrievable_required", "first_link_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantFirstLinkClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantFirstLinkClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_first_link_opened", "participant_first_link_applied", "notice_participant_first_link_applied",
      "aggregate_participant_first_link_applied", "external_participant_first_link_sent",
      "email_participant_first_link_sent", "sms_participant_first_link_sent", "push_participant_first_link_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_first_link_bypass_enabled", "auto_participant_first_link_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_first_link_opened", "delete_first_link_opened",
      "export_first_link_enabled", "edit_first_link_opened",
      "auto_first_link_opened", "delete_on_first_link_opened",
      "permanent_delete_on_first_link_opened", "first_link_mismatch_ignored_opened",
      "first_link_skip_opened", "first_link_replacement_opened",
      "first_link_move_ignored_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantFirstLinkClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantFirstLinkClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantFirstLinkClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantFirstLinkClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantFirstLinkClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_first_link_count;
    expect(validateParticipantFirstLinkClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantFirstLinkClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_first_link_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantFirstLinkClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_first_link_count"] = 0;
    expect(validateParticipantFirstLinkClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantFirstLinkClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantFirstLinkClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantFirstLinkClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantFirstLinkClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantFirstLinkClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantFirstLinkClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人首环数据";
    expect(validateParticipantFirstLinkClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantFirstLinkClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantFirstLinkClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantFirstLinkClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantFirstLinkClaim(c).ok).toBe(true);
    expect(participantFirstLinkLayout(c)).toEqual([]);
    expect(participantFirstLinkSummary(c)).toBe("");
    expect(participantFirstLinkLayout(null)).toEqual([]);
    expect(participantFirstLinkSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantFirstLink({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantFirstLink({ participantFirstLinkCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantFirstLink({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantFirstLink({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantFirstLink({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantFirstLink(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantFirstLink(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantFirstLink({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("first_link专有: 首环首条/可信来源/不许换首环/序号从首条起/钉死不可移, 首环不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantFirstLinkClaim();
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_pagination_required: false }).defects)
      .toContain("first_link-pagination-not-required");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_retention_guardrail_required: false }).defects)
      .toContain("first_link-retention-guardrail-not-required");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_reference_required: false }).defects)
      .toContain("first_link-reference-not-required");
    expect(validateParticipantFirstLinkClaim({ ...c, edit_first_link_opened: true }).defects)
      .toContain("edit-first_link-claimed-opened");
    expect(participantFirstLinkSummary(c)).toContain("首环不可篡改");
    expect(participantFirstLinkSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_not_delete_required: false }).defects)
      .toContain("first_link-is-delete-allowed");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_retrievable_required: false }).defects)
      .toContain("first_link-not-retrievable");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_source_retained_required: false }).defects)
      .toContain("first_link-source-not-retained");
    expect(validateParticipantFirstLinkClaim({ ...c, auto_first_link_opened: true }).defects)
      .toContain("auto-first_link-claimed-opened");
    expect(validateParticipantFirstLinkClaim({ ...c, delete_on_first_link_opened: true }).defects)
      .toContain("delete-on-first_link-claimed-opened");
    expect(validateParticipantFirstLinkClaim({ ...c, permanent_delete_on_first_link_opened: true }).defects)
      .toContain("permanent-delete-on-first_link-claimed-opened");
    expect(participantFirstLinkSummary(c)).toContain("首环不等于删除");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_compare_required: false }).defects)
      .toContain("first_link-compare-not-required");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_hash_not_shown_required: false }).defects)
      .toContain("first_link-hash-claimed-shown");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_algorithm_pinned_required: false }).defects)
      .toContain("first_link-algorithm-not-pinned");
    expect(participantFirstLinkSummary(c)).toContain("首环须逐文件比对哈希算法须钉死哈希值不显须重算比对首环须为首条记录可信来源不许换首环首环须钉死不可移不许移锚忽略放行首环序号恒为一须引用创世锚点第二环须引用首环断首环须阻断不许伪造前环哈希不许跳号");
    expect(participantFirstLinkSummary(c)).toContain("首环可检索找回");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_compare_required: false }).defects)
      .toContain("first_link-compare-not-required");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_count_match_required: false }).defects)
      .toContain("first_link-count-not-matched");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_mismatch_blocks_required: false }).defects)
      .toContain("first_link-mismatch-not-blocking");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_mismatch_ignored_opened: true }).defects)
      .toContain("first_link-mismatch-ignored-claimed-opened");
    expect(participantFirstLinkSummary(c)).toContain("首环须带哈希核对");
    expect(participantFirstLinkSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_algorithm_pinned_required: false }).defects)
      .toContain("first_link-algorithm-not-pinned");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_recompute_required: false }).defects)
      .toContain("first_link-recompute-not-required");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_skip_opened: true }).defects)
      .toContain("first_link-skip-claimed-opened");
    expect(participantFirstLinkSummary(c)).toContain("首环须钉算法须重算核对不许跳过校验");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_first_entry_required: false }).defects)
      .toContain("first_link-first-entry-not-required");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_trusted_source_required: false }).defects)
      .toContain("first_link-trusted-source-not-required");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_no_replacement_required: false }).defects)
      .toContain("first_link-replacement-allowed");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_pinned_required: false }).defects)
      .toContain("first_link-not-pinned");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_replacement_opened: true }).defects)
      .toContain("first_link-replacement-claimed-opened");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_move_ignored_opened: true }).defects)
      .toContain("first_link-move-ignored-claimed-opened");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_sequence_one_required: false }).defects)
      .toContain("first-link-sequence-not-one");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_anchor_reference_required: false }).defects)
      .toContain("first-link-anchor-reference-not-required");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_second_link_reference_required: false }).defects)
      .toContain("second-link-reference-not-required");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_break_blocks_required: false }).defects)
      .toContain("first-link-break-not-blocking");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_prev_hash_fabricated_opened: true }).defects)
      .toContain("first-link-prev-hash-fabricated-claimed-opened");
    expect(validateParticipantFirstLinkClaim({ ...c, first_link_sequence_skip_opened: true }).defects)
      .toContain("first-link-sequence-skip-claimed-opened");
    expect(participantFirstLinkSummary(c)).toContain("首环须为首条记录可信来源不许换首环首环须钉死不可移不许移锚忽略放行首环序号恒为一须引用创世锚点第二环须引用首环断首环须阻断不许伪造前环哈希不许跳号");
  });
});
