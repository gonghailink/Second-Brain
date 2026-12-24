import { describe, expect, it } from "vitest";
import {
  currentRecipientGenesisClaim,
  planCockpitRecipientGenesis,
  recipientGenesisLayout,
  recipientGenesisSummary,
  validateRecipientGenesisClaim,
} from "../../src/lib/cockpit-recipient-genesis-core";

const clone = () => structuredClone(currentRecipientGenesisClaim()) as any;

describe("cockpit recipient genesis core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientGenesisClaim();
    expect(validateRecipientGenesisClaim(c).ok).toBe(true);
    expect(recipientGenesisLayout(c)).toEqual([
      ["genesis-overview", "genesis-info"],
    ]);
    expect(recipientGenesisSummary(c)).toContain("暂无接收方创世记录");
    expect(recipientGenesisSummary(c)).toContain("创世未开通");
    expect(recipientGenesisSummary(c)).toContain("身份须验证");
    expect(recipientGenesisSummary(c)).toContain("创世须提前通知");
    expect(recipientGenesisSummary(c)).toContain("创世不可篡改");
    expect(recipientGenesisSummary(c)).toContain("留痕须引用原记录");
    expect(recipientGenesisSummary(c)).toContain("创世保留不清空不导出");
    expect(recipientGenesisSummary(c)).toContain("创世须钉算法");
    expect(recipientGenesisSummary(c)).toContain("创世不匹配须阻断");
    expect(recipientGenesisSummary(c)).toContain("创世须为链首第一环·创世无前环哈希·不许重写创世");
    expect(recipientGenesisSummary(c)).toContain("须重算比对");
    expect(c.total_cents).toBe(0);
    expect(c.price).toBeNull();
  });
  it("boundaries tiers cycles kinds months", () => {
    for (const [curT, tgtT, curC, tgtC, months, kind] of [
      ["entry", "mid", "monthly", "monthly", 1, "upgrade"],
      ["mid", "mid", "monthly", "annual", 12, "longer-cycle"],
      ["entry", "high", "quarterly", "annual", 12, "upgrade-and-longer"],
      ["mid", "mid", "quarterly", "quarterly", 3, "none"],
    ] as const) {
      const c = clone();
      c.current_tier = curT; c.target_tier = tgtT;
      c.current_cycle = curC; c.target_cycle = tgtC;
      c.target_cycle_months = months;
      c.genesis_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientGenesisClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientGenesisClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientGenesisClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["genesis_count", -1], ["genesis_count", 10000],
      ["genesis_count", "1"], ["genesis_count", NaN],
      ["genesis_count", Infinity], ["genesis_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientGenesisClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientGenesisClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.genesis_count = 2; a.completed_count = 1;
    expect(validateRecipientGenesisClaim(a).defects)
      .toContain("genesis-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientGenesisClaim(b).defects)
      .toContain("hidden-empty-genesis-claimed");
    const d = clone();
    d.genesis_count = 1; d.pending_count = 1;
    expect(validateRecipientGenesisClaim(d).defects)
      .toContain("no-genesis-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.genesis_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.genesis_count = 1; e.pending_count = 1;
    expect(validateRecipientGenesisClaim(e).defects)
      .toContain("free-tier-genesis-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientGenesisClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.genesis_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientGenesisClaim(a);
    expect(va.defects).toContain("genesis-kind-mismatch");
    expect(va.defects).toContain("genesis-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.genesis_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientGenesisClaim(b).defects)
      .toContain("genesis-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.genesis_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientGenesisClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientGenesisClaim(e).ok).toBe(false);
    const f = clone(); f.genesis_kind = "longer";
    expect(validateRecipientGenesisClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "checked_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientGenesisClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientGenesisClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientGenesisClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientGenesisClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "genesis-confirm";
    expect(validateRecipientGenesisClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientGenesisClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientGenesisClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientGenesisClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_genesis", "balance_not_cash",
      "genesis_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "genesis_immutable_required",
      "genesis_trail_required", "genesis_reference_required",
      "genesis_retention_required", "genesis_notice_required",
      "genesis_algorithm_required", "genesis_mismatch_blocks_required", "genesis_first_link_required", "genesis_no_prev_hash_required", "genesis_recompute_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientGenesisClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "genesis_opened",
      "clear_genesis_opened", "auto_charge", "auto_genesis",
      "cash_genesis_opened", "genesis_viewable", "export_genesis_opened",
      "auto_genesis_opened", "genesis_rewrite_opened", "permanent_delete_on_genesis_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientGenesisClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientGenesisClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientGenesisClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientGenesisClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientGenesisClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientGenesisClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientGenesisClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientGenesisClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientGenesisClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientGenesisClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientGenesisClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientGenesisClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientGenesisClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientGenesisClaim(v).ok).toBe(false);
      expect(recipientGenesisLayout(v)).toEqual([]);
      expect(recipientGenesisSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientGenesisLayout(c)).toEqual([]);
    expect(recipientGenesisSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientGenesis({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.genesis_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientGenesis({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.genesis_kind).toBe("longer-cycle");
    expect(planCockpitRecipientGenesis({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no genesis
    expect(planCockpitRecipientGenesis({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientGenesis({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientGenesis({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
