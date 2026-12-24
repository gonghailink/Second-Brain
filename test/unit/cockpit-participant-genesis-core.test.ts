import { describe, expect, it } from "vitest";
import {
  currentParticipantGenesisClaim,
  participantGenesisLayout,
  participantGenesisSummary,
  planCockpitParticipantGenesis,
  validateParticipantGenesisClaim,
} from "../../src/lib/cockpit-participant-genesis-core";

const good = () => structuredClone(currentParticipantGenesisClaim());

describe("cockpit-participant-genesis-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateParticipantGenesisClaim(good()).ok).toBe(true);
    expect(participantGenesisLayout(good())).toEqual([
      ["genesis-overview", "participant-genesis"], ["genesis-permission"],
    ]);
    expect(participantGenesisSummary(good())).toContain("暂无参与人创世记录");
    expect(participantGenesisSummary(good())).toContain("确认未开通参与人创世须提前提醒不罚不静默续期");
    expect(participantGenesisSummary(good())).toContain("仅掩码预览身份须验证创世不可篡改只追加不改删创世分页查看保留护栏防误删对账证据须引用原记录创世须提前通知创世须确认不清空不编辑不删创世不导出名单创世不等于删除创世可检索找回源数据保留不自动创世不永久删除创世须带哈希核对条目数须与参与人数对版不符须阻断不自动生成创世创世须钉算法须重算核对不许跳过校验创世须逐文件比对哈希算法须钉死哈希值不显须重算比对创世须为首条记录可信来源不许换创世创世须钉死不可移不许移锚忽略放行");
    expect(participantGenesisSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateParticipantGenesisClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateParticipantGenesisClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateParticipantGenesisClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(participantGenesisLayout(d)).toEqual([
      ["genesis-overview"], ["participant-genesis"], ["genesis-permission"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateParticipantGenesisClaim(c).ok).toBe(false);
    }
    for (const key of ["participant_genesis_count", "notice_participant_genesis_count", "aggregate_participant_genesis_count", "pending_participant_genesis_count", "completed_participant_genesis_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateParticipantGenesisClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateParticipantGenesisClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateParticipantGenesisClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateParticipantGenesisClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateParticipantGenesisClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateParticipantGenesisClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateParticipantGenesisClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateParticipantGenesisClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateParticipantGenesisClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "participant-genesis-x";
    expect(validateParticipantGenesisClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty participant-genesis rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateParticipantGenesisClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-genesis";
    expect(validateParticipantGenesisClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "genesis-permission";
    expect(validateParticipantGenesisClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateParticipantGenesisClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "participant_genesis_count", "notice_participant_genesis_count", "aggregate_participant_genesis_count",
      "pending_participant_genesis_count", "completed_participant_genesis_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateParticipantGenesisClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "participant_genesis_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_participant_genesis",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered", "participant_masked_preview_only",
      "participant_identity_verification_required",
      "participant_genesis_notice_required", "genesis_immutable_required",
      "genesis_append_only_required", "genesis_confirmation_required",
      "genesis_pagination_required", "genesis_retention_guardrail_required",
      "genesis_reference_required", "genesis_not_delete_required",
      "genesis_compare_required", "genesis_count_match_required",
      "genesis_mismatch_blocks_required", "genesis_algorithm_pinned_required",
      "genesis_recompute_required", "genesis_hash_not_shown_required",
      "genesis_first_entry_required", "genesis_trusted_source_required",
      "genesis_no_replacement_required", "genesis_pinned_required",
      "genesis_retrievable_required", "genesis_source_retained_required",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateParticipantGenesisClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateParticipantGenesisClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "participant_genesis_opened", "participant_genesis_applied", "notice_participant_genesis_applied",
      "aggregate_participant_genesis_applied", "external_participant_genesis_sent",
      "email_participant_genesis_sent", "sms_participant_genesis_sent", "push_participant_genesis_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "participant_genesis_bypass_enabled", "auto_participant_genesis_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat", "full_participant_details_shown",
      "clear_genesis_opened", "delete_genesis_opened",
      "export_genesis_enabled", "edit_genesis_opened",
      "auto_genesis_opened", "delete_on_genesis_opened",
      "permanent_delete_on_genesis_opened", "genesis_mismatch_ignored_opened",
      "genesis_skip_opened", "genesis_replacement_opened",
      "genesis_move_ignored_opened",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateParticipantGenesisClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateParticipantGenesisClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateParticipantGenesisClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateParticipantGenesisClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateParticipantGenesisClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.participant_genesis_count;
    expect(validateParticipantGenesisClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateParticipantGenesisClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_participant_genesis_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateParticipantGenesisClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_participant_genesis_count"] = 0;
    expect(validateParticipantGenesisClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateParticipantGenesisClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateParticipantGenesisClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateParticipantGenesisClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateParticipantGenesisClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateParticipantGenesisClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateParticipantGenesisClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "参与人创世数据";
    expect(validateParticipantGenesisClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateParticipantGenesisClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateParticipantGenesisClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateParticipantGenesisClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateParticipantGenesisClaim(c).ok).toBe(true);
    expect(participantGenesisLayout(c)).toEqual([]);
    expect(participantGenesisSummary(c)).toBe("");
    expect(participantGenesisLayout(null)).toEqual([]);
    expect(participantGenesisSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitParticipantGenesis({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitParticipantGenesis({ participantGenesisCount: 1 }).ok).toBe(false);
    expect(planCockpitParticipantGenesis({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitParticipantGenesis({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitParticipantGenesis({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitParticipantGenesis(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitParticipantGenesis(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitParticipantGenesis({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });

  it("genesis专有: 创世首条/可信来源/不许换创世/序号从首条起/钉死不可移, 创世不可篡改只追加/分页保留护栏/须引用原记录钉死", () => {
    const c = currentParticipantGenesisClaim();
    expect(validateParticipantGenesisClaim({ ...c, genesis_pagination_required: false }).defects)
      .toContain("genesis-pagination-not-required");
    expect(validateParticipantGenesisClaim({ ...c, genesis_retention_guardrail_required: false }).defects)
      .toContain("genesis-retention-guardrail-not-required");
    expect(validateParticipantGenesisClaim({ ...c, genesis_reference_required: false }).defects)
      .toContain("genesis-reference-not-required");
    expect(validateParticipantGenesisClaim({ ...c, edit_genesis_opened: true }).defects)
      .toContain("edit-genesis-claimed-opened");
    expect(participantGenesisSummary(c)).toContain("创世不可篡改");
    expect(participantGenesisSummary(c)).toContain("保留护栏防误删对账证据");
    expect(validateParticipantGenesisClaim({ ...c, genesis_not_delete_required: false }).defects)
      .toContain("genesis-is-delete-allowed");
    expect(validateParticipantGenesisClaim({ ...c, genesis_retrievable_required: false }).defects)
      .toContain("genesis-not-retrievable");
    expect(validateParticipantGenesisClaim({ ...c, genesis_source_retained_required: false }).defects)
      .toContain("genesis-source-not-retained");
    expect(validateParticipantGenesisClaim({ ...c, auto_genesis_opened: true }).defects)
      .toContain("auto-genesis-claimed-opened");
    expect(validateParticipantGenesisClaim({ ...c, delete_on_genesis_opened: true }).defects)
      .toContain("delete-on-genesis-claimed-opened");
    expect(validateParticipantGenesisClaim({ ...c, permanent_delete_on_genesis_opened: true }).defects)
      .toContain("permanent-delete-on-genesis-claimed-opened");
    expect(participantGenesisSummary(c)).toContain("创世不等于删除");
    expect(validateParticipantGenesisClaim({ ...c, genesis_compare_required: false }).defects)
      .toContain("genesis-compare-not-required");
    expect(validateParticipantGenesisClaim({ ...c, genesis_hash_not_shown_required: false }).defects)
      .toContain("genesis-hash-claimed-shown");
    expect(validateParticipantGenesisClaim({ ...c, genesis_algorithm_pinned_required: false }).defects)
      .toContain("genesis-algorithm-not-pinned");
    expect(participantGenesisSummary(c)).toContain("创世须逐文件比对哈希算法须钉死哈希值不显须重算比对创世须为首条记录可信来源不许换创世创世须钉死不可移不许移锚忽略放行");
    expect(participantGenesisSummary(c)).toContain("创世可检索找回");
    expect(validateParticipantGenesisClaim({ ...c, genesis_compare_required: false }).defects)
      .toContain("genesis-compare-not-required");
    expect(validateParticipantGenesisClaim({ ...c, genesis_count_match_required: false }).defects)
      .toContain("genesis-count-not-matched");
    expect(validateParticipantGenesisClaim({ ...c, genesis_mismatch_blocks_required: false }).defects)
      .toContain("genesis-mismatch-not-blocking");
    expect(validateParticipantGenesisClaim({ ...c, genesis_mismatch_ignored_opened: true }).defects)
      .toContain("genesis-mismatch-ignored-claimed-opened");
    expect(participantGenesisSummary(c)).toContain("创世须带哈希核对");
    expect(participantGenesisSummary(c)).toContain("条目数须与参与人数对版不符须阻断");
    expect(validateParticipantGenesisClaim({ ...c, genesis_algorithm_pinned_required: false }).defects)
      .toContain("genesis-algorithm-not-pinned");
    expect(validateParticipantGenesisClaim({ ...c, genesis_recompute_required: false }).defects)
      .toContain("genesis-recompute-not-required");
    expect(validateParticipantGenesisClaim({ ...c, genesis_skip_opened: true }).defects)
      .toContain("genesis-skip-claimed-opened");
    expect(participantGenesisSummary(c)).toContain("创世须钉算法须重算核对不许跳过校验");
    expect(validateParticipantGenesisClaim({ ...c, genesis_first_entry_required: false }).defects)
      .toContain("genesis-first-entry-not-required");
    expect(validateParticipantGenesisClaim({ ...c, genesis_trusted_source_required: false }).defects)
      .toContain("genesis-trusted-source-not-required");
    expect(validateParticipantGenesisClaim({ ...c, genesis_no_replacement_required: false }).defects)
      .toContain("genesis-replacement-allowed");
    expect(validateParticipantGenesisClaim({ ...c, genesis_pinned_required: false }).defects)
      .toContain("genesis-not-pinned");
    expect(validateParticipantGenesisClaim({ ...c, genesis_replacement_opened: true }).defects)
      .toContain("genesis-replacement-claimed-opened");
    expect(validateParticipantGenesisClaim({ ...c, genesis_move_ignored_opened: true }).defects)
      .toContain("genesis-move-ignored-claimed-opened");
    expect(participantGenesisSummary(c)).toContain("创世须为首条记录可信来源不许换创世创世须钉死不可移不许移锚忽略放行");
  });
});
