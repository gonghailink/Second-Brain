import { describe, expect, it } from "vitest";
import {
  currentRecipientPrevHashClaim,
  planCockpitRecipientPrevHash,
  recipientPrevHashLayout,
  recipientPrevHashSummary,
  validateRecipientPrevHashClaim,
} from "../../src/lib/cockpit-recipient-prev-hash-core";

const clone = () => structuredClone(currentRecipientPrevHashClaim()) as any;

describe("cockpit recipient prev-hash core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientPrevHashClaim();
    expect(validateRecipientPrevHashClaim(c).ok).toBe(true);
    expect(recipientPrevHashLayout(c)).toEqual([
      ["prev-hash-overview", "prev-hash-info"],
    ]);
    expect(recipientPrevHashSummary(c)).toContain("暂无接收方前环哈希记录");
    expect(recipientPrevHashSummary(c)).toContain("前环哈希未开通");
    expect(recipientPrevHashSummary(c)).toContain("身份须验证");
    expect(recipientPrevHashSummary(c)).toContain("前环哈希须提前通知");
    expect(recipientPrevHashSummary(c)).toContain("前环哈希不可篡改");
    expect(recipientPrevHashSummary(c)).toContain("留痕须引用原记录");
    expect(recipientPrevHashSummary(c)).toContain("前环哈希保留不清空不导出");
    expect(recipientPrevHashSummary(c)).toContain("前环哈希须钉算法");
    expect(recipientPrevHashSummary(c)).toContain("前环哈希不匹配须阻断");
    expect(recipientPrevHashSummary(c)).toContain("每环须引用前环哈希·创世环无前环为例外·前环哈希值不显·不许跳过前环引用");
    expect(recipientPrevHashSummary(c)).toContain("须重算比对");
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
      c.prev_hash_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientPrevHashClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientPrevHashClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientPrevHashClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["prev_hash_count", -1], ["prev_hash_count", 10000],
      ["prev_hash_count", "1"], ["prev_hash_count", NaN],
      ["prev_hash_count", Infinity], ["prev_hash_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientPrevHashClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientPrevHashClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.prev_hash_count = 2; a.completed_count = 1;
    expect(validateRecipientPrevHashClaim(a).defects)
      .toContain("prev-hash-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientPrevHashClaim(b).defects)
      .toContain("hidden-empty-prev-hash-claimed");
    const d = clone();
    d.prev_hash_count = 1; d.pending_count = 1;
    expect(validateRecipientPrevHashClaim(d).defects)
      .toContain("no-prev-hash-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.prev_hash_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.prev_hash_count = 1; e.pending_count = 1;
    expect(validateRecipientPrevHashClaim(e).defects)
      .toContain("free-tier-prev-hash-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientPrevHashClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.prev_hash_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientPrevHashClaim(a);
    expect(va.defects).toContain("prev-hash-kind-mismatch");
    expect(va.defects).toContain("prev-hash-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.prev_hash_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientPrevHashClaim(b).defects)
      .toContain("prev-hash-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.prev_hash_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientPrevHashClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientPrevHashClaim(e).ok).toBe(false);
    const f = clone(); f.prev_hash_kind = "longer";
    expect(validateRecipientPrevHashClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "checked_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientPrevHashClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientPrevHashClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientPrevHashClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientPrevHashClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "prev-hash-confirm";
    expect(validateRecipientPrevHashClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientPrevHashClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientPrevHashClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientPrevHashClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_prev_hash", "balance_not_cash",
      "prev_hash_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "prev_hash_immutable_required",
      "prev_hash_trail_required", "prev_hash_reference_required",
      "prev_hash_retention_required", "prev_hash_notice_required",
      "prev_hash_algorithm_required", "prev_hash_mismatch_blocks_required", "prev_hash_link_required", "prev_hash_genesis_exception_required", "prev_hash_recompute_required", "prev_hash_value_not_shown_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientPrevHashClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "prev_hash_opened",
      "clear_prev_hash_opened", "auto_charge", "auto_prev_hash",
      "cash_prev_hash_opened", "prev_hash_viewable", "export_prev_hash_opened",
      "auto_prev_hash_opened", "prev_hash_skip_opened", "permanent_delete_on_prev_hash_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientPrevHashClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientPrevHashClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientPrevHashClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientPrevHashClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientPrevHashClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientPrevHashClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientPrevHashClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientPrevHashClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientPrevHashClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientPrevHashClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientPrevHashClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientPrevHashClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientPrevHashClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientPrevHashClaim(v).ok).toBe(false);
      expect(recipientPrevHashLayout(v)).toEqual([]);
      expect(recipientPrevHashSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientPrevHashLayout(c)).toEqual([]);
    expect(recipientPrevHashSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientPrevHash({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.prev_hash_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientPrevHash({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.prev_hash_kind).toBe("longer-cycle");
    expect(planCockpitRecipientPrevHash({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no prev_hash
    expect(planCockpitRecipientPrevHash({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientPrevHash({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientPrevHash({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
