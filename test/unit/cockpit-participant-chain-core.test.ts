import { describe, expect, it } from "vitest";
import {
  currentParticipantChainClaim,
  participantChainLayout,
  participantChainSummary,
  planCockpitParticipantChain,
  validateParticipantChainClaim,
} from "../../src/lib/cockpit-participant-chain-core";

const good = () => structuredClone(currentParticipantChainClaim());

describe("cockpit-participant-chain-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantChainClaim(good()).ok).toBe(true);
    expect(participantChainLayout(good())).toEqual([
      ["chain-overview", "participant-chain"], ["chain-permission"],
    ]);
    expect(participantChainSummary(good())).toContain("暂无参与人链条记录");
    expect(participantChainSummary(good())).toContain("确认未开通参与人链条须提前提醒不罚不静默续期");
    expect(participantChainSummary(good())).toContain("仅掩码预览身份须验证链条不可篡改只追加不改删链条分页查看保留护栏防误删对账证据须引用原记录链条须提前通知链条须确认不清空不编辑不删链条不导出名单链条不等于删除链条可检索找回源数据保留不自动链条不永久删除链条须带哈希核对条目数须与参与人数对版不符须阻断不自动生成链条链条须钉算法须重算核对不许跳过校验链条须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantChainSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantChainClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantChainClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantChainClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantChainLayout(d)).toEqual([
      ["chain-overview"], ["participant-chain"], ["chain-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantChainClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_chain_count", "notice_participant_chain_count", "aggregate_participant_chain_count", "pending_participant_chain_count", "completed_participant_chain_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantChainClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantChainClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantChainClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantChainClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantChainClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantChainClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantChainClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantChainClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantChainClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-chain-x";
    expect(validateParticipantChainClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-chain rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantChainClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-chain";
    expect(validateParticipantChainClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "chain-permission";
    expect(validateParticipantChainClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantChainClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_chain_count", "notice_participant_chain_count", "aggregate_participant_chain_count",
      "pending_participant_chain_count", "completed_participant_chain_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantChainClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_chain_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_chain",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_chain_notice_required", "chain_immutable_required",
      "chain_append_only_required", "chain_confirmation_required",
      "chain_pagination_required", "chain_retention_guardrail_required",
      "chain_reference_required", "chain_not_delete_required",
      "chain_compare_required", "chain_count_match_required",
      "chain_mismatch_blocks_required", "chain_algorithm_pinned_required",
      "chain_recompute_required", "hash_value_not_shown_required",
      "chain_continuous_required", "chain_order_required",
      "chain_anchor_required", "chain_prev_hash_required",
      "chain_break_blocks_required",
      "chain_retrievable_required", "chain_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantChainClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantChainClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_chain_opened", "participant_chain_applied", "notice_participant_chain_applied",
      "aggregate_participant_chain_applied", "external_participant_chain_sent",
      "email_participant_chain_sent", "sms_participant_chain_sent", "push_participant_chain_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_chain_bypass_enabled", "auto_participant_chain_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_chain_opened", "delete_chain_opened",
      "export_chain_enabled", "edit_chain_opened",
      "auto_chain_opened", "delete_on_chain_opened",
      "permanent_delete_on_chain_opened", "chain_mismatch_ignored_opened",
      "chain_skip_opened", "chain_gap_ignored_opened",
      "chain_reorder_opened", "chain_fork_ignored_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantChainClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantChainClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantChainClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantChainClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantChainClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_chain_count;
    expect(validateParticipantChainClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantChainClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_chain_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantChainClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_chain_count"] = 0;
    expect(validateParticipantChainClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantChainClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantChainClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantChainClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantChainClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantChainClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantChainClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人链条数据";
    expect(validateParticipantChainClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantChainClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantChainClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantChainClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantChainClaim(c).ok).toBe(true);
    expect(participantChainLayout(c)).toEqual([]);
    expect(participantChainSummary(c)).toBe("");
    expect(participantChainLayout(null)).toEqual([]);
    expect(participantChainSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantChain({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantChain({ participantChainCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantChain({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantChain({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantChain({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantChain(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantChain(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantChain({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("chain专有: 链条不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantChainClaim();
    expect(validateParticipantChainClaim({ ...c, chain_pagination_required: false }).defects)
      .toContain("chain-pagination-not-required");
    expect(validateParticipantChainClaim({ ...c, chain_retention_guardrail_required: false }).defects)
      .toContain("chain-retention-guardrail-not-required");
    expect(validateParticipantChainClaim({ ...c, chain_reference_required: false }).defects)
      .toContain("chain-reference-not-required");
    expect(validateParticipantChainClaim({ ...c, edit_chain_opened: true }).defects)
      .toContain("edit-chain-claimed-opened");
    expect(participantChainSummary(c)).toContain("链条不可篡改");
    expect(participantChainSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantChainClaim({ ...c, chain_not_delete_required: false }).defects)
      .toContain("chain-is-delete-allowed");
    expect(validateParticipantChainClaim({ ...c, chain_retrievable_required: false }).defects)
      .toContain("chain-not-retrievable");
    expect(validateParticipantChainClaim({ ...c, chain_source_retained_required: false }).defects)
      .toContain("chain-source-not-retained");
    expect(validateParticipantChainClaim({ ...c, auto_chain_opened: true }).defects)
      .toContain("auto-chain-claimed-opened");
    expect(validateParticipantChainClaim({ ...c, delete_on_chain_opened: true }).defects)
      .toContain("delete-on-chain-claimed-opened");
    expect(validateParticipantChainClaim({ ...c, permanent_delete_on_chain_opened: true }).defects)
      .toContain("permanent-delete-on-chain-claimed-opened");
    expect(participantChainSummary(c)).toContain("链条不等于删除");
    expect(validateParticipantChainClaim({ ...c, chain_compare_required: false }).defects)
      .toContain("chain-compare-not-required");
    expect(validateParticipantChainClaim({ ...c, hash_value_not_shown_required: false }).defects)
      .toContain("hash-value-claimed-shown");
    expect(validateParticipantChainClaim({ ...c, chain_algorithm_pinned_required: false }).defects)
      .toContain("chain-algorithm-not-pinned");
    expect(participantChainSummary(c)).toContain("链条须逐文件比对哈希算法须钉死哈希值不显须重算比对");
    expect(participantChainSummary(c)).toContain("链条可检索找回");
    expect(validateParticipantChainClaim({ ...c, chain_compare_required: false }).defects)
      .toContain("chain-compare-not-required");
    expect(validateParticipantChainClaim({ ...c, chain_count_match_required: false }).defects)
      .toContain("chain-count-not-matched");
    expect(validateParticipantChainClaim({ ...c, chain_mismatch_blocks_required: false }).defects)
      .toContain("chain-mismatch-not-blocking");
    expect(validateParticipantChainClaim({ ...c, chain_mismatch_ignored_opened: true }).defects)
      .toContain("chain-mismatch-ignored-claimed-opened");
    expect(participantChainSummary(c)).toContain("链条须带哈希核对");
    expect(participantChainSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantChainClaim({ ...c, chain_algorithm_pinned_required: false }).defects)
      .toContain("chain-algorithm-not-pinned");
    expect(validateParticipantChainClaim({ ...c, chain_recompute_required: false }).defects)
      .toContain("chain-recompute-not-required");
    expect(validateParticipantChainClaim({ ...c, chain_skip_opened: true }).defects)
      .toContain("chain-skip-claimed-opened");
    expect(participantChainSummary(c)).toContain("链条须钉算法须重算核对不许跳过校验");
    expect(validateParticipantChainClaim({ ...c, chain_continuous_required: false }).defects)
      .toContain("chain-not-continuous");
    expect(validateParticipantChainClaim({ ...c, chain_order_required: false }).defects)
      .toContain("chain-order-not-required");
    expect(validateParticipantChainClaim({ ...c, chain_anchor_required: false }).defects)
      .toContain("chain-anchor-not-required");
    expect(validateParticipantChainClaim({ ...c, chain_prev_hash_required: false }).defects)
      .toContain("chain-prev-hash-not-required");
    expect(validateParticipantChainClaim({ ...c, chain_break_blocks_required: false }).defects)
      .toContain("chain-break-not-blocking");
    expect(validateParticipantChainClaim({ ...c, chain_gap_ignored_opened: true }).defects)
      .toContain("chain-gap-ignored-claimed-opened");
    expect(validateParticipantChainClaim({ ...c, chain_reorder_opened: true }).defects)
      .toContain("chain-reorder-claimed-opened");
    expect(validateParticipantChainClaim({ ...c, chain_fork_ignored_opened: true }).defects)
      .toContain("chain-fork-ignored-claimed-opened");
    expect(participantChainSummary(c)).toContain("链条须连续不断顺序不可乱链首须钉锚点每环须引用前环哈希断链须阻断缺口不许忽略放行不许重排链条分叉不许忽略放行不自动建链");
  });
});
