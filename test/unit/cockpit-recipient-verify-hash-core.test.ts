import { describe, expect, it } from "vitest";
import {
  currentRecipientVerifyHashClaim,
  planCockpitRecipientVerifyHash,
  recipientVerifyHashLayout,
  recipientVerifyHashSummary,
  validateRecipientVerifyHashClaim,
} from "../../src/lib/cockpit-recipient-verify-hash-core";

const clone = () => structuredClone(currentRecipientVerifyHashClaim()) as any;

describe("cockpit recipient verify_hash core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientVerifyHashClaim();
    expect(validateRecipientVerifyHashClaim(c).ok).toBe(true);
    expect(recipientVerifyHashLayout(c)).toEqual([
      ["verify_hash-overview", "verify_hash-info"],
    ]);
    expect(recipientVerifyHashSummary(c)).toContain("暂无接收方哈希校验记录");
    expect(recipientVerifyHashSummary(c)).toContain("哈希校验未开通");
    expect(recipientVerifyHashSummary(c)).toContain("身份须验证");
    expect(recipientVerifyHashSummary(c)).toContain("哈希校验须提前通知");
    expect(recipientVerifyHashSummary(c)).toContain("哈希校验不可篡改");
    expect(recipientVerifyHashSummary(c)).toContain("留痕须引用原记录");
    expect(recipientVerifyHashSummary(c)).toContain("哈希校验保留不清空不导出");
    expect(recipientVerifyHashSummary(c)).toContain("哈希校验须钉算法");
    expect(recipientVerifyHashSummary(c)).toContain("哈希校验不匹配须阻断");
    expect(recipientVerifyHashSummary(c)).toContain("哈希值不显");
    expect(recipientVerifyHashSummary(c)).toContain("须重算比对");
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
      c.verify_hash_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientVerifyHashClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientVerifyHashClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientVerifyHashClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["verify_hash_count", -1], ["verify_hash_count", 10000],
      ["verify_hash_count", "1"], ["verify_hash_count", NaN],
      ["verify_hash_count", Infinity], ["verify_hash_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientVerifyHashClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientVerifyHashClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.verify_hash_count = 2; a.completed_count = 1;
    expect(validateRecipientVerifyHashClaim(a).defects)
      .toContain("verify_hash-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientVerifyHashClaim(b).defects)
      .toContain("hidden-empty-verify_hash-claimed");
    const d = clone();
    d.verify_hash_count = 1; d.pending_count = 1;
    expect(validateRecipientVerifyHashClaim(d).defects)
      .toContain("no-verify_hash-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.verify_hash_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.verify_hash_count = 1; e.pending_count = 1;
    expect(validateRecipientVerifyHashClaim(e).defects)
      .toContain("free-tier-verify_hash-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientVerifyHashClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.verify_hash_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientVerifyHashClaim(a);
    expect(va.defects).toContain("verify_hash-kind-mismatch");
    expect(va.defects).toContain("verify_hash-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.verify_hash_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientVerifyHashClaim(b).defects)
      .toContain("verify_hash-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.verify_hash_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientVerifyHashClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientVerifyHashClaim(e).ok).toBe(false);
    const f = clone(); f.verify_hash_kind = "longer";
    expect(validateRecipientVerifyHashClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientVerifyHashClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientVerifyHashClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientVerifyHashClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientVerifyHashClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "verify_hash-confirm";
    expect(validateRecipientVerifyHashClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientVerifyHashClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientVerifyHashClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientVerifyHashClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_verify_hash", "balance_not_cash",
      "verify_hash_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "verify_hash_immutable_required",
      "verify_hash_trail_required", "verify_hash_reference_required",
      "verify_hash_retention_required", "verify_hash_notice_required",
      "verify_hash_algorithm_required", "verify_hash_mismatch_blocks_required", "hash_value_not_shown_required", "verify_hash_recompute_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientVerifyHashClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "verify_hash_opened",
      "clear_verify_hash_opened", "auto_charge", "auto_verify_hash",
      "cash_verify_hash_opened", "verify_hash_viewable", "export_verify_hash_opened",
      "auto_verify_hash_opened", "permanent_delete_on_verify_hash_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientVerifyHashClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientVerifyHashClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientVerifyHashClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientVerifyHashClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientVerifyHashClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientVerifyHashClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientVerifyHashClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientVerifyHashClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientVerifyHashClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientVerifyHashClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientVerifyHashClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientVerifyHashClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientVerifyHashClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientVerifyHashClaim(v).ok).toBe(false);
      expect(recipientVerifyHashLayout(v)).toEqual([]);
      expect(recipientVerifyHashSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientVerifyHashLayout(c)).toEqual([]);
    expect(recipientVerifyHashSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientVerifyHash({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.verify_hash_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientVerifyHash({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.verify_hash_kind).toBe("longer-cycle");
    expect(planCockpitRecipientVerifyHash({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no verify_hash
    expect(planCockpitRecipientVerifyHash({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientVerifyHash({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientVerifyHash({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
