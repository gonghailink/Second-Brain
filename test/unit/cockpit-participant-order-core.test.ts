import { describe, expect, it } from "vitest";
import {
  currentParticipantOrderClaim,
  participantOrderLayout,
  participantOrderSummary,
  planCockpitParticipantOrder,
  validateParticipantOrderClaim,
} from "../../src/lib/cockpit-participant-order-core";

const good = () => structuredClone(currentParticipantOrderClaim());

describe("cockpit-participant-order-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantOrderClaim(good()).ok).toBe(true);
    expect(participantOrderLayout(good())).toEqual([
      ["order-overview", "participant-order"], ["order-permission"],
    ]);
    expect(participantOrderSummary(good())).toContain("暂无参与人顺序记录");
    expect(participantOrderSummary(good())).toContain("确认未开通参与人顺序须提前提醒不罚不静默续期");
    expect(participantOrderSummary(good())).toContain("仅掩码预览身份须验证顺序不可篡改只追加不改删顺序分页查看保留护栏防误删对账证据须引用原记录顺序须提前通知顺序须确认不清空不编辑不删顺序不导出名单顺序不等于删除顺序可检索找回源数据保留不自动顺序不永久删除顺序须带哈希核对条目数须与参与人数对版不符须阻断不自动生成顺序顺序须钉算法须重算核对不许跳过校验顺序须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantOrderSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantOrderClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantOrderClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantOrderClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantOrderLayout(d)).toEqual([
      ["order-overview"], ["participant-order"], ["order-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantOrderClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_order_count", "notice_participant_order_count", "aggregate_participant_order_count", "pending_participant_order_count", "completed_participant_order_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantOrderClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantOrderClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantOrderClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantOrderClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantOrderClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantOrderClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantOrderClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantOrderClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantOrderClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-order-x";
    expect(validateParticipantOrderClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-order rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantOrderClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-order";
    expect(validateParticipantOrderClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "order-permission";
    expect(validateParticipantOrderClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantOrderClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_order_count", "notice_participant_order_count", "aggregate_participant_order_count",
      "pending_participant_order_count", "completed_participant_order_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantOrderClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_order_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_order",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_order_notice_required", "order_immutable_required",
      "order_append_only_required", "order_confirmation_required",
      "order_pagination_required", "order_retention_guardrail_required",
      "order_reference_required", "order_not_delete_required",
      "order_compare_required", "order_count_match_required",
      "order_mismatch_blocks_required", "order_algorithm_pinned_required",
      "order_recompute_required", "hash_value_not_shown_required",
      "order_start_one_required", "order_unique_required",
      "order_monotonic_required", "order_contiguous_required",
      "order_no_reuse_after_remove_required",
      "order_retrievable_required", "order_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantOrderClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantOrderClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_order_opened", "participant_order_applied", "notice_participant_order_applied",
      "aggregate_participant_order_applied", "external_participant_order_sent",
      "email_participant_order_sent", "sms_participant_order_sent", "push_participant_order_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_order_bypass_enabled", "auto_participant_order_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_order_opened", "delete_order_opened",
      "export_order_enabled", "edit_order_opened",
      "auto_order_opened", "delete_on_order_opened",
      "permanent_delete_on_order_opened", "order_mismatch_ignored_opened",
      "order_skip_opened", "order_gap_ignored_opened",
      "order_reorder_opened", "order_duplicate_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantOrderClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantOrderClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantOrderClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantOrderClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantOrderClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_order_count;
    expect(validateParticipantOrderClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantOrderClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_order_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantOrderClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_order_count"] = 0;
    expect(validateParticipantOrderClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantOrderClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantOrderClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantOrderClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantOrderClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantOrderClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantOrderClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人顺序数据";
    expect(validateParticipantOrderClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantOrderClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantOrderClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantOrderClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantOrderClaim(c).ok).toBe(true);
    expect(participantOrderLayout(c)).toEqual([]);
    expect(participantOrderSummary(c)).toBe("");
    expect(participantOrderLayout(null)).toEqual([]);
    expect(participantOrderSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantOrder({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantOrder({ participantOrderCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantOrder({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantOrder({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantOrder({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantOrder(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantOrder(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantOrder({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("order专有: 顺序不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantOrderClaim();
    expect(validateParticipantOrderClaim({ ...c, order_pagination_required: false }).defects)
      .toContain("order-pagination-not-required");
    expect(validateParticipantOrderClaim({ ...c, order_retention_guardrail_required: false }).defects)
      .toContain("order-retention-guardrail-not-required");
    expect(validateParticipantOrderClaim({ ...c, order_reference_required: false }).defects)
      .toContain("order-reference-not-required");
    expect(validateParticipantOrderClaim({ ...c, edit_order_opened: true }).defects)
      .toContain("edit-order-claimed-opened");
    expect(participantOrderSummary(c)).toContain("顺序不可篡改");
    expect(participantOrderSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantOrderClaim({ ...c, order_not_delete_required: false }).defects)
      .toContain("order-is-delete-allowed");
    expect(validateParticipantOrderClaim({ ...c, order_retrievable_required: false }).defects)
      .toContain("order-not-retrievable");
    expect(validateParticipantOrderClaim({ ...c, order_source_retained_required: false }).defects)
      .toContain("order-source-not-retained");
    expect(validateParticipantOrderClaim({ ...c, auto_order_opened: true }).defects)
      .toContain("auto-order-claimed-opened");
    expect(validateParticipantOrderClaim({ ...c, delete_on_order_opened: true }).defects)
      .toContain("delete-on-order-claimed-opened");
    expect(validateParticipantOrderClaim({ ...c, permanent_delete_on_order_opened: true }).defects)
      .toContain("permanent-delete-on-order-claimed-opened");
    expect(participantOrderSummary(c)).toContain("顺序不等于删除");
    expect(validateParticipantOrderClaim({ ...c, order_compare_required: false }).defects)
      .toContain("order-compare-not-required");
    expect(validateParticipantOrderClaim({ ...c, hash_value_not_shown_required: false }).defects)
      .toContain("hash-value-claimed-shown");
    expect(validateParticipantOrderClaim({ ...c, order_algorithm_pinned_required: false }).defects)
      .toContain("order-algorithm-not-pinned");
    expect(participantOrderSummary(c)).toContain("顺序须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantOrderSummary(c)).toContain("顺序可检索找回");
    expect(validateParticipantOrderClaim({ ...c, order_compare_required: false }).defects)
      .toContain("order-compare-not-required");
    expect(validateParticipantOrderClaim({ ...c, order_count_match_required: false }).defects)
      .toContain("order-count-not-matched");
    expect(validateParticipantOrderClaim({ ...c, order_mismatch_blocks_required: false }).defects)
      .toContain("order-mismatch-not-blocking");
    expect(validateParticipantOrderClaim({ ...c, order_mismatch_ignored_opened: true }).defects)
      .toContain("order-mismatch-ignored-claimed-opened");
    expect(participantOrderSummary(c)).toContain("顺序须带哈希核对");
    expect(participantOrderSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantOrderClaim({ ...c, order_algorithm_pinned_required: false }).defects)
      .toContain("order-algorithm-not-pinned");
    expect(validateParticipantOrderClaim({ ...c, order_recompute_required: false }).defects)
      .toContain("order-recompute-not-required");
    expect(validateParticipantOrderClaim({ ...c, order_skip_opened: true }).defects)
      .toContain("order-skip-claimed-opened");
    expect(participantOrderSummary(c)).toContain("顺序须钉算法须重算核对不许跳过校验");
    expect(validateParticipantOrderClaim({ ...c, order_start_one_required: false }).defects)
      .toContain("order-not-start-one");
    expect(validateParticipantOrderClaim({ ...c, order_unique_required: false }).defects)
      .toContain("order-not-unique");
    expect(validateParticipantOrderClaim({ ...c, order_monotonic_required: false }).defects)
      .toContain("order-not-monotonic");
    expect(validateParticipantOrderClaim({ ...c, order_contiguous_required: false }).defects)
      .toContain("order-not-contiguous");
    expect(validateParticipantOrderClaim({ ...c, order_no_reuse_after_remove_required: false }).defects)
      .toContain("order-reuse-after-remove-allowed");
    expect(validateParticipantOrderClaim({ ...c, order_gap_ignored_opened: true }).defects)
      .toContain("order-gap-ignored-claimed-opened");
    expect(validateParticipantOrderClaim({ ...c, order_reorder_opened: true }).defects)
      .toContain("order-reorder-claimed-opened");
    expect(validateParticipantOrderClaim({ ...c, order_duplicate_opened: true }).defects)
      .toContain("order-duplicate-claimed-opened");
    expect(participantOrderSummary(c)).toContain("顺序须从一开始顺序须唯一顺序须单调递增顺序须连续无缺口删除后顺序不许复用缺口不许忽略放行不许重排顺序重复顺序不许忽略放行不自动编排顺序");
  });
  it("order-specific stable total tie-breaker ascending deterministic pinned", () => {
    const c = good();
    for (const k of ["order_stable_required","order_total_required","order_tie_breaker_required","order_ascending_required","order_deterministic_required"]) {
      expect(validateParticipantOrderClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["order_queue_jump_opened","order_random_opened","order_reverse_opened"]) {
      expect(validateParticipantOrderClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(participantOrderSummary(c)).toContain("顺序须稳定全序同刻须钉死决胜规则按时间升序结果须确定可复现不许插队不许随机倒序");
  });

});
