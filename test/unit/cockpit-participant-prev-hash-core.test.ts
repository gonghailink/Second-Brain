import { describe, expect, it } from "vitest";
import {
  currentParticipantPrevHashClaim,
  participantPrevHashLayout,
  participantPrevHashSummary,
  planCockpitParticipantPrevHash,
  validateParticipantPrevHashClaim,
} from "../../src/lib/cockpit-participant-prev-hash-core";

const good = () => structuredClone(currentParticipantPrevHashClaim());

describe("cockpit-participant-prev-hash-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantPrevHashClaim(good()).ok).toBe(true);
    expect(participantPrevHashLayout(good())).toEqual([
      ["prev-hash-overview", "participant-prev-hash"], ["prev-hash-permission"],
    ]);
    expect(participantPrevHashSummary(good())).toContain("暂无参与人前环哈希记录");
    expect(participantPrevHashSummary(good())).toContain("确认未开通参与人前环哈希须提前提醒不罚不静默续期");
    expect(participantPrevHashSummary(good())).toContain("仅掩码预览身份须验证前环哈希不可篡改只追加不改删前环哈希分页查看保留护栏防误删对账证据须引用原记录前环哈希须提前通知前环哈希须确认不清空不编辑不删前环哈希不导出名单前环哈希不等于删除前环哈希可检索找回源数据保留不自动前环哈希不永久删除前环哈希须带哈希核对条目数须与参与人数对版不符须阻断不自动生成前环哈希须钉算法须重算核对不许跳过校验前环哈希须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantPrevHashSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantPrevHashClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantPrevHashClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantPrevHashClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantPrevHashLayout(d)).toEqual([
      ["prev-hash-overview"], ["participant-prev-hash"], ["prev-hash-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantPrevHashClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_prev_hash_count", "notice_participant_prev_hash_count", "aggregate_participant_prev_hash_count", "pending_participant_prev_hash_count", "completed_participant_prev_hash_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantPrevHashClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantPrevHashClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantPrevHashClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantPrevHashClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantPrevHashClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantPrevHashClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantPrevHashClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantPrevHashClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantPrevHashClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-prev-hash-x";
    expect(validateParticipantPrevHashClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-prev-hash rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantPrevHashClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-prev-hash";
    expect(validateParticipantPrevHashClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "prev-hash-permission";
    expect(validateParticipantPrevHashClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantPrevHashClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_prev_hash_count", "notice_participant_prev_hash_count", "aggregate_participant_prev_hash_count",
      "pending_participant_prev_hash_count", "completed_participant_prev_hash_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantPrevHashClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_prev_hash_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_prev_hash",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_prev_hash_notice_required", "prev_hash_immutable_required",
      "prev_hash_append_only_required", "prev_hash_confirmation_required",
      "prev_hash_pagination_required", "prev_hash_retention_guardrail_required",
      "prev_hash_reference_required", "prev_hash_not_delete_required",
      "prev_hash_compare_required", "prev_hash_count_match_required",
      "prev_hash_mismatch_blocks_required", "prev_hash_algorithm_pinned_required",
      "prev_hash_recompute_required", "hash_value_not_shown_required",
      "prev_hash_continuous_required", "prev_hash_order_required",
      "prev_hash_anchor_required", "prev_hash_link_required",
      "prev_hash_break_blocks_required", "prev_hash_genesis_zero_required",
      "prev_hash_retrievable_required", "prev_hash_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantPrevHashClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantPrevHashClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_prev_hash_opened", "participant_prev_hash_applied", "notice_participant_prev_hash_applied",
      "aggregate_participant_prev_hash_applied", "external_participant_prev_hash_sent",
      "email_participant_prev_hash_sent", "sms_participant_prev_hash_sent", "push_participant_prev_hash_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_prev_hash_bypass_enabled", "auto_participant_prev_hash_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_prev_hash_opened", "delete_prev_hash_opened",
      "export_prev_hash_enabled", "edit_prev_hash_opened",
      "auto_prev_hash_opened", "delete_on_prev_hash_opened",
      "permanent_delete_on_prev_hash_opened", "prev_hash_mismatch_ignored_opened",
      "prev_hash_skip_opened", "prev_hash_gap_ignored_opened",
      "prev_hash_reorder_opened", "prev_hash_fork_ignored_opened",
      "prev_hash_missing_ignored_opened", "prev_hash_self_reference_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantPrevHashClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantPrevHashClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantPrevHashClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantPrevHashClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantPrevHashClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_prev_hash_count;
    expect(validateParticipantPrevHashClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantPrevHashClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_prev_hash_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantPrevHashClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_prev_hash_count"] = 0;
    expect(validateParticipantPrevHashClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantPrevHashClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantPrevHashClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantPrevHashClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantPrevHashClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantPrevHashClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantPrevHashClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人前环哈希数据";
    expect(validateParticipantPrevHashClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantPrevHashClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantPrevHashClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantPrevHashClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantPrevHashClaim(c).ok).toBe(true);
    expect(participantPrevHashLayout(c)).toEqual([]);
    expect(participantPrevHashSummary(c)).toBe("");
    expect(participantPrevHashLayout(null)).toEqual([]);
    expect(participantPrevHashSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantPrevHash({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantPrevHash({ participantPrevHashCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantPrevHash({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantPrevHash({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantPrevHash({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantPrevHash(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantPrevHash(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantPrevHash({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("prev-hash专有: 前环哈希不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantPrevHashClaim();
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_pagination_required: false }).defects)
      .toContain("prev-hash-pagination-not-required");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_retention_guardrail_required: false }).defects)
      .toContain("prev-hash-retention-guardrail-not-required");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_reference_required: false }).defects)
      .toContain("prev-hash-reference-not-required");
    expect(validateParticipantPrevHashClaim({ ...c, edit_prev_hash_opened: true }).defects)
      .toContain("edit-prev-hash-claimed-opened");
    expect(participantPrevHashSummary(c)).toContain("前环哈希不可篡改");
    expect(participantPrevHashSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_not_delete_required: false }).defects)
      .toContain("prev-hash-is-delete-allowed");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_retrievable_required: false }).defects)
      .toContain("prev-hash-not-retrievable");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_source_retained_required: false }).defects)
      .toContain("prev-hash-source-not-retained");
    expect(validateParticipantPrevHashClaim({ ...c, auto_prev_hash_opened: true }).defects)
      .toContain("auto-prev-hash-claimed-opened");
    expect(validateParticipantPrevHashClaim({ ...c, delete_on_prev_hash_opened: true }).defects)
      .toContain("delete-on-prev-hash-claimed-opened");
    expect(validateParticipantPrevHashClaim({ ...c, permanent_delete_on_prev_hash_opened: true }).defects)
      .toContain("permanent-delete-on-prev-hash-claimed-opened");
    expect(participantPrevHashSummary(c)).toContain("前环哈希不等于删除");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_compare_required: false }).defects)
      .toContain("prev-hash-compare-not-required");
    expect(validateParticipantPrevHashClaim({ ...c, hash_value_not_shown_required: false }).defects)
      .toContain("hash-value-claimed-shown");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_algorithm_pinned_required: false }).defects)
      .toContain("prev-hash-algorithm-not-pinned");
    expect(participantPrevHashSummary(c)).toContain("前环哈希须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantPrevHashSummary(c)).toContain("前环哈希可检索找回");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_compare_required: false }).defects)
      .toContain("prev-hash-compare-not-required");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_count_match_required: false }).defects)
      .toContain("prev-hash-count-not-matched");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_mismatch_blocks_required: false }).defects)
      .toContain("prev-hash-mismatch-not-blocking");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_mismatch_ignored_opened: true }).defects)
      .toContain("prev-hash-mismatch-ignored-claimed-opened");
    expect(participantPrevHashSummary(c)).toContain("前环哈希须带哈希核对");
    expect(participantPrevHashSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_algorithm_pinned_required: false }).defects)
      .toContain("prev-hash-algorithm-not-pinned");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_recompute_required: false }).defects)
      .toContain("prev-hash-recompute-not-required");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_skip_opened: true }).defects)
      .toContain("prev-hash-skip-claimed-opened");
    expect(participantPrevHashSummary(c)).toContain("前环哈希须钉算法须重算核对不许跳过校验");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_continuous_required: false }).defects)
      .toContain("prev-hash-not-continuous");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_order_required: false }).defects)
      .toContain("prev-hash-order-not-required");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_anchor_required: false }).defects)
      .toContain("prev-hash-anchor-not-required");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_link_required: false }).defects)
      .toContain("prev-hash-prev-hash-not-required");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_break_blocks_required: false }).defects)
      .toContain("prev-hash-break-not-blocking");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_gap_ignored_opened: true }).defects)
      .toContain("prev-hash-gap-ignored-claimed-opened");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_reorder_opened: true }).defects)
      .toContain("prev-hash-reorder-claimed-opened");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_fork_ignored_opened: true }).defects)
      .toContain("prev-hash-fork-ignored-claimed-opened");
    expect(participantPrevHashSummary(c)).toContain("前环哈希须连续不断顺序不可乱链首须钉锚点每环须引用前环哈希断链须阻断缺口不许忽略放行不许重排前环哈希分叉不许忽略放行不自动建链");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_genesis_zero_required: false }).defects)
      .toContain("prev-hash-genesis-zero-not-required");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_missing_ignored_opened: true }).defects)
      .toContain("prev-hash-missing-ignored-claimed-opened");
    expect(validateParticipantPrevHashClaim({ ...c, prev_hash_self_reference_opened: true }).defects)
      .toContain("prev-hash-self-reference-claimed-opened");
    expect(participantPrevHashSummary(c)).toContain("创世环前环哈希须为零哈希前环哈希缺失不许忽略放行不许自引用");
  });
});
