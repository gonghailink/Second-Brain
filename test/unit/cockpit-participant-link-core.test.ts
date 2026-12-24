import { describe, expect, it } from "vitest";
import {
  currentParticipantLinkClaim,
  participantLinkLayout,
  participantLinkSummary,
  planCockpitParticipantLink,
  validateParticipantLinkClaim,
} from "../../src/lib/cockpit-participant-link-core";

const good = () => structuredClone(currentParticipantLinkClaim());

describe("cockpit-participant-link-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantLinkClaim(good()).ok).toBe(true);
    expect(participantLinkLayout(good())).toEqual([
      ["link-overview", "participant-link"], ["link-permission"],
    ]);
    expect(participantLinkSummary(good())).toContain("暂无参与人链环记录");
    expect(participantLinkSummary(good())).toContain("确认未开通参与人链环须提前提醒不罚不静默续期");
    expect(participantLinkSummary(good())).toContain("仅掩码预览身份须验证链环不可篡改只追加不改删链环分页查看保留护栏防误删对账证据须引用原记录链环须提前通知链环须确认不清空不编辑不删链环不导出名单链环不等于删除链环可检索找回源数据保留不自动链环不永久删除链环须带哈希核对条目数须与参与人数对版不符须阻断不自动生成链环链环须钉算法须重算核对不许跳过校验链环须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantLinkSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantLinkClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantLinkClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantLinkClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantLinkLayout(d)).toEqual([
      ["link-overview"], ["participant-link"], ["link-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantLinkClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_link_count", "notice_participant_link_count", "aggregate_participant_link_count", "pending_participant_link_count", "completed_participant_link_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantLinkClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantLinkClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantLinkClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantLinkClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantLinkClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantLinkClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantLinkClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantLinkClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantLinkClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-link-x";
    expect(validateParticipantLinkClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-link rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantLinkClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-link";
    expect(validateParticipantLinkClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "link-permission";
    expect(validateParticipantLinkClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantLinkClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_link_count", "notice_participant_link_count", "aggregate_participant_link_count",
      "pending_participant_link_count", "completed_participant_link_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantLinkClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_link_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_link",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_link_notice_required", "link_immutable_required",
      "link_append_only_required", "link_confirmation_required",
      "link_pagination_required", "link_retention_guardrail_required",
      "link_reference_required", "link_not_delete_required",
      "link_compare_required", "link_count_match_required",
      "link_mismatch_blocks_required", "link_algorithm_pinned_required",
      "link_recompute_required", "hash_value_not_shown_required",
      "link_continuous_required", "link_order_required",
      "link_anchor_required", "link_prev_hash_required",
      "link_break_blocks_required",
      "link_retrievable_required", "link_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantLinkClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantLinkClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_link_opened", "participant_link_applied", "notice_participant_link_applied",
      "aggregate_participant_link_applied", "external_participant_link_sent",
      "email_participant_link_sent", "sms_participant_link_sent", "push_participant_link_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_link_bypass_enabled", "auto_participant_link_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_link_opened", "delete_link_opened",
      "export_link_enabled", "edit_link_opened",
      "auto_link_opened", "delete_on_link_opened",
      "permanent_delete_on_link_opened", "link_mismatch_ignored_opened",
      "link_skip_opened", "link_gap_ignored_opened",
      "link_reorder_opened", "link_fork_ignored_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantLinkClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantLinkClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantLinkClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantLinkClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantLinkClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_link_count;
    expect(validateParticipantLinkClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantLinkClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_link_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantLinkClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_link_count"] = 0;
    expect(validateParticipantLinkClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantLinkClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantLinkClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantLinkClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantLinkClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantLinkClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantLinkClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人链环数据";
    expect(validateParticipantLinkClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantLinkClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantLinkClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantLinkClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantLinkClaim(c).ok).toBe(true);
    expect(participantLinkLayout(c)).toEqual([]);
    expect(participantLinkSummary(c)).toBe("");
    expect(participantLinkLayout(null)).toEqual([]);
    expect(participantLinkSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantLink({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantLink({ participantLinkCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantLink({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantLink({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantLink({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantLink(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantLink(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantLink({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("link专有: 链环不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantLinkClaim();
    expect(validateParticipantLinkClaim({ ...c, link_pagination_required: false }).defects)
      .toContain("link-pagination-not-required");
    expect(validateParticipantLinkClaim({ ...c, link_retention_guardrail_required: false }).defects)
      .toContain("link-retention-guardrail-not-required");
    expect(validateParticipantLinkClaim({ ...c, link_reference_required: false }).defects)
      .toContain("link-reference-not-required");
    expect(validateParticipantLinkClaim({ ...c, edit_link_opened: true }).defects)
      .toContain("edit-link-claimed-opened");
    expect(participantLinkSummary(c)).toContain("链环不可篡改");
    expect(participantLinkSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantLinkClaim({ ...c, link_not_delete_required: false }).defects)
      .toContain("link-is-delete-allowed");
    expect(validateParticipantLinkClaim({ ...c, link_retrievable_required: false }).defects)
      .toContain("link-not-retrievable");
    expect(validateParticipantLinkClaim({ ...c, link_source_retained_required: false }).defects)
      .toContain("link-source-not-retained");
    expect(validateParticipantLinkClaim({ ...c, auto_link_opened: true }).defects)
      .toContain("auto-link-claimed-opened");
    expect(validateParticipantLinkClaim({ ...c, delete_on_link_opened: true }).defects)
      .toContain("delete-on-link-claimed-opened");
    expect(validateParticipantLinkClaim({ ...c, permanent_delete_on_link_opened: true }).defects)
      .toContain("permanent-delete-on-link-claimed-opened");
    expect(participantLinkSummary(c)).toContain("链环不等于删除");
    expect(validateParticipantLinkClaim({ ...c, link_compare_required: false }).defects)
      .toContain("link-compare-not-required");
    expect(validateParticipantLinkClaim({ ...c, hash_value_not_shown_required: false }).defects)
      .toContain("hash-value-claimed-shown");
    expect(validateParticipantLinkClaim({ ...c, link_algorithm_pinned_required: false }).defects)
      .toContain("link-algorithm-not-pinned");
    expect(participantLinkSummary(c)).toContain("链环须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantLinkSummary(c)).toContain("链环可检索找回");
    expect(validateParticipantLinkClaim({ ...c, link_compare_required: false }).defects)
      .toContain("link-compare-not-required");
    expect(validateParticipantLinkClaim({ ...c, link_count_match_required: false }).defects)
      .toContain("link-count-not-matched");
    expect(validateParticipantLinkClaim({ ...c, link_mismatch_blocks_required: false }).defects)
      .toContain("link-mismatch-not-blocking");
    expect(validateParticipantLinkClaim({ ...c, link_mismatch_ignored_opened: true }).defects)
      .toContain("link-mismatch-ignored-claimed-opened");
    expect(participantLinkSummary(c)).toContain("链环须带哈希核对");
    expect(participantLinkSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantLinkClaim({ ...c, link_algorithm_pinned_required: false }).defects)
      .toContain("link-algorithm-not-pinned");
    expect(validateParticipantLinkClaim({ ...c, link_recompute_required: false }).defects)
      .toContain("link-recompute-not-required");
    expect(validateParticipantLinkClaim({ ...c, link_skip_opened: true }).defects)
      .toContain("link-skip-claimed-opened");
    expect(participantLinkSummary(c)).toContain("链环须钉算法须重算核对不许跳过校验");
    expect(validateParticipantLinkClaim({ ...c, link_continuous_required: false }).defects)
      .toContain("link-not-continuous");
    expect(validateParticipantLinkClaim({ ...c, link_order_required: false }).defects)
      .toContain("link-order-not-required");
    expect(validateParticipantLinkClaim({ ...c, link_anchor_required: false }).defects)
      .toContain("link-anchor-not-required");
    expect(validateParticipantLinkClaim({ ...c, link_prev_hash_required: false }).defects)
      .toContain("link-prev-hash-not-required");
    expect(validateParticipantLinkClaim({ ...c, link_break_blocks_required: false }).defects)
      .toContain("link-break-not-blocking");
    expect(validateParticipantLinkClaim({ ...c, link_gap_ignored_opened: true }).defects)
      .toContain("link-gap-ignored-claimed-opened");
    expect(validateParticipantLinkClaim({ ...c, link_reorder_opened: true }).defects)
      .toContain("link-reorder-claimed-opened");
    expect(validateParticipantLinkClaim({ ...c, link_fork_ignored_opened: true }).defects)
      .toContain("link-fork-ignored-claimed-opened");
    expect(participantLinkSummary(c)).toContain("链环须连续不断顺序不可乱链首须钉锚点每环须引用前环哈希断链须阻断缺口不许忽略放行不许重排链环分叉不许忽略放行不自动建链");
  });
});
