import { describe, expect, it } from "vitest";
import {
  currentAckGenesisClaim,
  planCockpitAckGenesis,
  ackGenesisEnabledPct,
  ackGenesisLayout,
  ackGenesisSummary,
  validateAckGenesisClaim,
} from "../../src/lib/cockpit-ack-genesis-core";

const clone = () => structuredClone(currentAckGenesisClaim()) as any;

describe("cockpit-ack-genesis-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentAckGenesisClaim();
    expect(validateAckGenesisClaim(c).ok).toBe(true);
    expect(ackGenesisLayout(c)).toEqual([["overview"]]);
    expect(ackGenesisEnabledPct(c)).toBeNull();
    expect(ackGenesisSummary(c)).toContain("暂无创世记录");
    expect(ackGenesisSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateAckGenesisClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateAckGenesisClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateAckGenesisClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateAckGenesisClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateAckGenesisClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateAckGenesisClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateAckGenesisClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.verified_done_count = v;
      expect(validateAckGenesisClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateAckGenesisClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateAckGenesisClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateAckGenesisClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.verified_done_count = 1; c.genesis_count = 1;
    c.system_genesis_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateAckGenesisClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.genesis_active = true;
    expect(validateAckGenesisClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=ack, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.verified_done_count = 2; c.pending_count = 1;
    c.genesis_count = 9; c.system_genesis_count = 0;
    c.team_genesis_count = 0; c.sections[0].badge_count = 1;
    const v = validateAckGenesisClaim(c);
    expect(v.defects).toContain("genesis-counts-mismatch");
    expect(v.defects).toContain("genesis-kind-counts-mismatch");
    const m = clone(); m.retained_genesis_count = 1;
    expect(validateAckGenesisClaim(m).defects)
      .toContain("verified-genesis-exceeds-genesis");
    const d = clone(); d.max_genesis = 0;
    expect(validateAckGenesisClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateAckGenesisClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateAckGenesisClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_genesis_opened", "export_genesis_opened", "delete_genesis_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "genesis_opened", "genesis_replace_opened", "genesis_fork_ignored_opened", "auto_genesis_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateAckGenesisClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "genesis_trail_required", "genesis_immutable", "commander_notification_required", "commander_ack_required", "genesis_reference_required", "genesis_required", "remind_before_escalation_required", "genesis_append_only_required", "genesis_pagination_required", "genesis_masked_preview_only", "genesis_retention_guardrail_required", "genesis_source_retained_required", "genesis_hash_required", "genesis_count_match_required", "genesis_compare_required", "genesis_mismatch_blocks_required", "genesis_algorithm_pinned_required", "genesis_first_required", "genesis_trusted_source_required", "genesis_pinned_required", "genesis_no_prev_hash_required", "genesis_break_blocks_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateAckGenesisClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateAckGenesisClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateAckGenesisClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAckGenesisClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateAckGenesisClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateAckGenesisClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateAckGenesisClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateAckGenesisClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateAckGenesisClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/ack grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateAckGenesisClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateAckGenesisClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateAckGenesisClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateAckGenesisClaim(f).defects)
      .toContain("genesis-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateAckGenesisClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateAckGenesisClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(ackGenesisLayout(c)).toEqual([]);
    expect(ackGenesisSummary(c)).toBe("");
    const d = clone(); d.show_genesis = false;
    expect(ackGenesisLayout(d)).toEqual([]);
  });

  it("remind 1min before escalate 5min pinned", () => {
    const c = clone();
    expect(c.remind_after_minutes).toBe(1);
    expect(c.escalate_after_minutes).toBe(5);
    expect(validateAckGenesisClaim(c).ok).toBe(true);
    const d = clone(); d.remind_after_minutes = 5;
    expect(validateAckGenesisClaim(d).defects)
      .toContain("remind-not-before-escalation");
    const e = clone(); e.escalate_after_minutes = 10081;
    expect(validateAckGenesisClaim(e).ok).toBe(false);
    expect(ackGenesisSummary(c)).toContain("1分钟提醒5分钟升级");
    expect(ackGenesisSummary(c)).toContain("创世只追加不改删");
    expect(ackGenesisSummary(c)).toContain("创世分页查看");
    expect(ackGenesisSummary(c)).toContain("仅掩码预览");
    expect(ackGenesisSummary(c)).toContain("保留护栏防误删对账证据");
    const f = clone(); f.genesis_append_only_required = false;
    expect(validateAckGenesisClaim(f).defects)
      .toContain("genesis-append-only-required-denied");
    const g = clone(); g.genesis_pagination_required = false;
    expect(validateAckGenesisClaim(g).defects)
      .toContain("genesis-pagination-required-denied");
    const h = clone(); h.genesis_masked_preview_only = false;
    expect(validateAckGenesisClaim(h).defects)
      .toContain("genesis-masked-preview-only-denied");
    const i = clone(); i.genesis_retention_guardrail_required = false;
    expect(validateAckGenesisClaim(i).defects)
      .toContain("genesis-retention-guardrail-required-denied");
    const j = clone(); j.edit_genesis_opened = true;
    expect(validateAckGenesisClaim(j).defects)
      .toContain("edit-genesis-opened-claimed");
    expect(ackGenesisSummary(c)).toContain("创世源数据保留不删");
    expect(ackGenesisSummary(c)).toContain("到期不自动删除");
    const k = clone(); k.genesis_source_retained_required = false;
    expect(validateAckGenesisClaim(k).defects)
      .toContain("genesis-source-retained-required-denied");
    const l = clone(); l.auto_genesis_delete_opened = true;
    expect(validateAckGenesisClaim(l).defects)
      .toContain("auto-genesis-delete-opened-claimed");
    expect(ackGenesisSummary(c)).toContain("创世须逐文件比对哈希");
    expect(ackGenesisSummary(c)).toContain("算法须钉死");
    expect(ackGenesisSummary(c)).toContain("不符须阻断不放行");
    expect(ackGenesisSummary(c)).toContain("不许跳过校验");
    expect(ackGenesisSummary(c)).toContain("创世须为链首且唯一");
    expect(ackGenesisSummary(c)).toContain("创世来源须可信·创世须钉死不可替换·创世无前环哈希·断链须阻断");
    expect(ackGenesisSummary(c)).toContain("缺口不许忽略放行");
    expect(ackGenesisSummary(c)).toContain("不许替换创世");
    expect(ackGenesisSummary(c)).toContain("分叉不许忽略放行");
    expect(ackGenesisSummary(c)).toContain("创世须钉死不可替换");
    expect(ackGenesisSummary(c)).toContain("创世无前环哈希");
    expect(ackGenesisSummary(c)).toContain("断链须阻断");
    expect(ackGenesisSummary(c)).toContain("不自动建创世");
    const m = clone(); m.genesis_hash_required = false;
    expect(validateAckGenesisClaim(m).defects)
      .toContain("genesis-hash-required-denied");
    const n = clone(); n.genesis_count_match_required = false;
    expect(validateAckGenesisClaim(n).defects)
      .toContain("genesis-count-match-required-denied");
    const o = clone(); o.genesis_mismatch_ignored_opened = true;
    expect(validateAckGenesisClaim(o).defects)
      .toContain("genesis-mismatch-ignored-opened-claimed");
    const q = clone(); q.genesis_compare_required = false;
    expect(validateAckGenesisClaim(q).defects)
      .toContain("genesis-compare-required-denied");
    const r2 = clone(); r2.genesis_mismatch_blocks_required = false;
    expect(validateAckGenesisClaim(r2).defects)
      .toContain("genesis-mismatch-blocks-required-denied");
    const s2 = clone(); s2.genesis_algorithm_pinned_required = false;
    expect(validateAckGenesisClaim(s2).defects)
      .toContain("genesis-algorithm-pinned-required-denied");
    const t = clone(); t.genesis_skip_opened = true;
    expect(validateAckGenesisClaim(t).defects)
      .toContain("genesis-skip-opened-claimed");
    const u = clone(); u.genesis_first_required = false;
    expect(validateAckGenesisClaim(u).defects)
      .toContain("genesis-first-required-denied");
    const v = clone(); v.genesis_trusted_source_required = false;
    expect(validateAckGenesisClaim(v).defects)
      .toContain("genesis-trusted-source-required-denied");
    const w = clone(); w.genesis_gap_ignored_opened = true;
    expect(validateAckGenesisClaim(w).defects)
      .toContain("genesis-gap-ignored-opened-claimed");
    const x = clone(); x.genesis_replace_opened = true;
    expect(validateAckGenesisClaim(x).defects)
      .toContain("genesis-replace-opened-claimed");
    const y = clone(); y.genesis_fork_ignored_opened = true;
    expect(validateAckGenesisClaim(y).defects)
      .toContain("genesis-fork-ignored-opened-claimed");
    const z1 = clone(); z1.genesis_pinned_required = false;
    expect(validateAckGenesisClaim(z1).defects)
      .toContain("genesis-pinned-required-denied");
    const z2 = clone(); z2.genesis_no_prev_hash_required = false;
    expect(validateAckGenesisClaim(z2).defects)
      .toContain("genesis-no-prev-hash-required-denied");
    const z3 = clone(); z3.genesis_break_blocks_required = false;
    expect(validateAckGenesisClaim(z3).defects)
      .toContain("genesis-break-blocks-required-denied");
    const z4 = clone(); z4.auto_genesis_opened = true;
    expect(validateAckGenesisClaim(z4).defects)
      .toContain("auto-genesis-opened-claimed");
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitAckGenesis({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitAckGenesis({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitAckGenesis({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitAckGenesis({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
