import { describe, expect, it } from "vitest";
import {
  currentRecipientAnchorClaim,
  planCockpitRecipientAnchor,
  recipientAnchorLayout,
  recipientAnchorSummary,
  validateRecipientAnchorClaim,
} from "../../src/lib/cockpit-recipient-anchor-core";

const clone = () => structuredClone(currentRecipientAnchorClaim()) as any;

describe("cockpit recipient anchor core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientAnchorClaim();
    expect(validateRecipientAnchorClaim(c).ok).toBe(true);
    expect(recipientAnchorLayout(c)).toEqual([
      ["anchor-overview", "anchor-info"],
    ]);
    expect(recipientAnchorSummary(c)).toContain("暂无接收方锚点记录");
    expect(recipientAnchorSummary(c)).toContain("锚点未开通");
    expect(recipientAnchorSummary(c)).toContain("身份须验证");
    expect(recipientAnchorSummary(c)).toContain("锚点须提前通知");
    expect(recipientAnchorSummary(c)).toContain("锚点不可篡改");
    expect(recipientAnchorSummary(c)).toContain("留痕须引用原记录");
    expect(recipientAnchorSummary(c)).toContain("锚点保留不清空不导出");
    expect(recipientAnchorSummary(c)).toContain("锚点须钉算法");
    expect(recipientAnchorSummary(c)).toContain("锚点不匹配须阻断");
    expect(recipientAnchorSummary(c)).toContain("锚点须为链首创世锚点·锚点来源须可信·不许替换锚点");
    expect(recipientAnchorSummary(c)).toContain("须重算比对");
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
      c.anchor_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientAnchorClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientAnchorClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientAnchorClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["anchor_count", -1], ["anchor_count", 10000],
      ["anchor_count", "1"], ["anchor_count", NaN],
      ["anchor_count", Infinity], ["anchor_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientAnchorClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientAnchorClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.anchor_count = 2; a.completed_count = 1;
    expect(validateRecipientAnchorClaim(a).defects)
      .toContain("anchor-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientAnchorClaim(b).defects)
      .toContain("hidden-empty-anchor-claimed");
    const d = clone();
    d.anchor_count = 1; d.pending_count = 1;
    expect(validateRecipientAnchorClaim(d).defects)
      .toContain("no-anchor-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.anchor_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.anchor_count = 1; e.pending_count = 1;
    expect(validateRecipientAnchorClaim(e).defects)
      .toContain("free-tier-anchor-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientAnchorClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.anchor_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientAnchorClaim(a);
    expect(va.defects).toContain("anchor-kind-mismatch");
    expect(va.defects).toContain("anchor-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.anchor_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientAnchorClaim(b).defects)
      .toContain("anchor-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.anchor_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientAnchorClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientAnchorClaim(e).ok).toBe(false);
    const f = clone(); f.anchor_kind = "longer";
    expect(validateRecipientAnchorClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "checked_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientAnchorClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientAnchorClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientAnchorClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientAnchorClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "anchor-confirm";
    expect(validateRecipientAnchorClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientAnchorClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientAnchorClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientAnchorClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_anchor", "balance_not_cash",
      "anchor_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "anchor_immutable_required",
      "anchor_trail_required", "anchor_reference_required",
      "anchor_retention_required", "anchor_notice_required",
      "anchor_algorithm_required", "anchor_mismatch_blocks_required", "anchor_genesis_required", "anchor_trusted_source_required", "anchor_recompute_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientAnchorClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "anchor_opened",
      "clear_anchor_opened", "auto_charge", "auto_anchor",
      "cash_anchor_opened", "anchor_viewable", "export_anchor_opened",
      "auto_anchor_opened", "anchor_replace_opened", "permanent_delete_on_anchor_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientAnchorClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientAnchorClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientAnchorClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientAnchorClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientAnchorClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientAnchorClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientAnchorClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientAnchorClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientAnchorClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientAnchorClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientAnchorClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientAnchorClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientAnchorClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientAnchorClaim(v).ok).toBe(false);
      expect(recipientAnchorLayout(v)).toEqual([]);
      expect(recipientAnchorSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientAnchorLayout(c)).toEqual([]);
    expect(recipientAnchorSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientAnchor({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.anchor_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientAnchor({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.anchor_kind).toBe("longer-cycle");
    expect(planCockpitRecipientAnchor({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no anchor
    expect(planCockpitRecipientAnchor({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientAnchor({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientAnchor({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
