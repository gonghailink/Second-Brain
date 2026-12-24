import { describe, expect, it } from "vitest";
import {
  currentRecipientChecksumClaim,
  planCockpitRecipientChecksum,
  recipientChecksumLayout,
  recipientChecksumSummary,
  validateRecipientChecksumClaim,
} from "../../src/lib/cockpit-recipient-checksum-core";

const clone = () => structuredClone(currentRecipientChecksumClaim()) as any;

describe("cockpit recipient checksum core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientChecksumClaim();
    expect(validateRecipientChecksumClaim(c).ok).toBe(true);
    expect(recipientChecksumLayout(c)).toEqual([
      ["checksum-overview", "checksum-info"],
    ]);
    expect(recipientChecksumSummary(c)).toContain("暂无接收方校验和记录");
    expect(recipientChecksumSummary(c)).toContain("校验和未开通");
    expect(recipientChecksumSummary(c)).toContain("身份须验证");
    expect(recipientChecksumSummary(c)).toContain("校验和须提前通知");
    expect(recipientChecksumSummary(c)).toContain("校验和不可篡改");
    expect(recipientChecksumSummary(c)).toContain("留痕须引用原记录");
    expect(recipientChecksumSummary(c)).toContain("校验和保留不清空不导出");
    expect(recipientChecksumSummary(c)).toContain("校验和须钉算法");
    expect(recipientChecksumSummary(c)).toContain("校验和不匹配须阻断");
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
      c.checksum_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientChecksumClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientChecksumClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientChecksumClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["checksum_count", -1], ["checksum_count", 10000],
      ["checksum_count", "1"], ["checksum_count", NaN],
      ["checksum_count", Infinity], ["checksum_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientChecksumClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientChecksumClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.checksum_count = 2; a.completed_count = 1;
    expect(validateRecipientChecksumClaim(a).defects)
      .toContain("checksum-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientChecksumClaim(b).defects)
      .toContain("hidden-empty-checksum-claimed");
    const d = clone();
    d.checksum_count = 1; d.pending_count = 1;
    expect(validateRecipientChecksumClaim(d).defects)
      .toContain("no-checksum-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.checksum_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.checksum_count = 1; e.pending_count = 1;
    expect(validateRecipientChecksumClaim(e).defects)
      .toContain("free-tier-checksum-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientChecksumClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.checksum_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientChecksumClaim(a);
    expect(va.defects).toContain("checksum-kind-mismatch");
    expect(va.defects).toContain("checksum-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.checksum_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientChecksumClaim(b).defects)
      .toContain("checksum-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.checksum_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientChecksumClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientChecksumClaim(e).ok).toBe(false);
    const f = clone(); f.checksum_kind = "longer";
    expect(validateRecipientChecksumClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "checked_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientChecksumClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientChecksumClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientChecksumClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientChecksumClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "checksum-confirm";
    expect(validateRecipientChecksumClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientChecksumClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientChecksumClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientChecksumClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_checksum", "balance_not_cash",
      "checksum_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "checksum_immutable_required",
      "checksum_trail_required", "checksum_reference_required",
      "checksum_retention_required", "checksum_notice_required",
      "checksum_algorithm_required", "checksum_mismatch_blocks_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientChecksumClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "checksum_opened",
      "clear_checksum_opened", "auto_charge", "auto_checksum",
      "cash_checksum_opened", "checksum_viewable", "export_checksum_opened",
      "auto_checksum_opened", "permanent_delete_on_checksum_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientChecksumClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientChecksumClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientChecksumClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientChecksumClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientChecksumClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientChecksumClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientChecksumClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientChecksumClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientChecksumClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientChecksumClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientChecksumClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientChecksumClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientChecksumClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientChecksumClaim(v).ok).toBe(false);
      expect(recipientChecksumLayout(v)).toEqual([]);
      expect(recipientChecksumSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientChecksumLayout(c)).toEqual([]);
    expect(recipientChecksumSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientChecksum({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.checksum_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientChecksum({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.checksum_kind).toBe("longer-cycle");
    expect(planCockpitRecipientChecksum({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no checksum
    expect(planCockpitRecipientChecksum({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientChecksum({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientChecksum({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
