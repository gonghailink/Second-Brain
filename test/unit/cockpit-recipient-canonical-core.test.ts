import { describe, expect, it } from "vitest";
import {
  currentRecipientCanonicalClaim,
  planCockpitRecipientCanonical,
  recipientCanonicalLayout,
  recipientCanonicalSummary,
  validateRecipientCanonicalClaim,
} from "../../src/lib/cockpit-recipient-canonical-core";

const clone = () => structuredClone(currentRecipientCanonicalClaim()) as any;

describe("cockpit recipient canonical core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientCanonicalClaim();
    expect(validateRecipientCanonicalClaim(c).ok).toBe(true);
    expect(recipientCanonicalLayout(c)).toEqual([
      ["canonical-overview", "canonical-info"],
    ]);
    expect(recipientCanonicalSummary(c)).toContain("暂无接收方规范形式记录");
    expect(recipientCanonicalSummary(c)).toContain("规范形式未开通");
    expect(recipientCanonicalSummary(c)).toContain("身份须验证");
    expect(recipientCanonicalSummary(c)).toContain("规范形式须提前通知");
    expect(recipientCanonicalSummary(c)).toContain("规范形式不可篡改");
    expect(recipientCanonicalSummary(c)).toContain("留痕须引用原记录");
    expect(recipientCanonicalSummary(c)).toContain("规范形式保留不清空不导出");
    expect(recipientCanonicalSummary(c)).toContain("规范化规则须钉死");
    expect(recipientCanonicalSummary(c)).toContain("不匹配须阻断");
    expect(recipientCanonicalSummary(c)).toContain("非规范形式须拒");
    expect(recipientCanonicalSummary(c)).toContain("比较只认规范形式");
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
      c.canonical_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientCanonicalClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientCanonicalClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientCanonicalClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["canonical_count", -1], ["canonical_count", 10000],
      ["canonical_count", "1"], ["canonical_count", NaN],
      ["canonical_count", Infinity], ["canonical_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientCanonicalClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientCanonicalClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.canonical_count = 2; a.completed_count = 1;
    expect(validateRecipientCanonicalClaim(a).defects)
      .toContain("canonical-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientCanonicalClaim(b).defects)
      .toContain("hidden-empty-canonical-claimed");
    const d = clone();
    d.canonical_count = 1; d.pending_count = 1;
    expect(validateRecipientCanonicalClaim(d).defects)
      .toContain("no-canonical-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.canonical_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.canonical_count = 1; e.pending_count = 1;
    expect(validateRecipientCanonicalClaim(e).defects)
      .toContain("free-tier-canonical-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientCanonicalClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.canonical_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientCanonicalClaim(a);
    expect(va.defects).toContain("canonical-kind-mismatch");
    expect(va.defects).toContain("canonical-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.canonical_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientCanonicalClaim(b).defects)
      .toContain("canonical-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.canonical_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientCanonicalClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientCanonicalClaim(e).ok).toBe(false);
    const f = clone(); f.canonical_kind = "longer";
    expect(validateRecipientCanonicalClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientCanonicalClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientCanonicalClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientCanonicalClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientCanonicalClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "canonical-confirm";
    expect(validateRecipientCanonicalClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientCanonicalClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientCanonicalClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientCanonicalClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_canonical", "balance_not_cash",
      "canonical_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "canonical_immutable_required",
      "canonical_trail_required", "canonical_reference_required",
      "canonical_retention_required", "canonical_notice_required",
      "canonical_normalization_pinned_required", "canonical_mismatch_blocks_required", "canonical_noncanonical_rejected_required", "canonical_case_separator_order_pinned_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientCanonicalClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "canonical_opened",
      "clear_canonical_opened", "auto_charge", "auto_canonical",
      "cash_canonical_opened", "canonical_viewable", "export_canonical_opened",
      "auto_canonical_opened", "permanent_delete_on_canonical_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientCanonicalClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientCanonicalClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientCanonicalClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientCanonicalClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientCanonicalClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientCanonicalClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientCanonicalClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientCanonicalClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientCanonicalClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientCanonicalClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientCanonicalClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientCanonicalClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientCanonicalClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientCanonicalClaim(v).ok).toBe(false);
      expect(recipientCanonicalLayout(v)).toEqual([]);
      expect(recipientCanonicalSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientCanonicalLayout(c)).toEqual([]);
    expect(recipientCanonicalSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientCanonical({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.canonical_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientCanonical({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.canonical_kind).toBe("longer-cycle");
    expect(planCockpitRecipientCanonical({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no canonical
    expect(planCockpitRecipientCanonical({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientCanonical({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientCanonical({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});

describe("recipient canonical specific", () => {
  it("pins single-form/idempotent/comparison-only", () => {
    const c:any=currentRecipientCanonicalClaim();
    expect(validateRecipientCanonicalClaim(c).ok).toBe(true);
    for (const k of ["canonical_single_form_required","canonical_idempotent_required","canonical_comparison_required"]) {
      expect(validateRecipientCanonicalClaim({...c,[k]:false}).ok).toBe(false);
    }
    for (const k of ["canonical_loose_compare_opened","canonical_noncanonical_allowed_opened"]) {
      expect(validateRecipientCanonicalClaim({...c,[k]:true}).ok).toBe(false);
    }
    expect(recipientCanonicalSummary(c)).toContain("唯一规范形式");
    expect(recipientCanonicalSummary(c)).toContain("规范化须幂等");
  });
});
