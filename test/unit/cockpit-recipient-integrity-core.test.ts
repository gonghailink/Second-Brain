import { describe, expect, it } from "vitest";
import {
  currentRecipientIntegrityClaim,
  planCockpitRecipientIntegrity,
  recipientIntegrityLayout,
  recipientIntegritySummary,
  validateRecipientIntegrityClaim,
} from "../../src/lib/cockpit-recipient-integrity-core";

const clone = () => structuredClone(currentRecipientIntegrityClaim()) as any;

describe("cockpit recipient integrity core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientIntegrityClaim();
    expect(validateRecipientIntegrityClaim(c).ok).toBe(true);
    expect(recipientIntegrityLayout(c)).toEqual([
      ["integrity-overview", "integrity-info"],
    ]);
    expect(recipientIntegritySummary(c)).toContain("暂无接收方完整性记录");
    expect(recipientIntegritySummary(c)).toContain("完整性未开通");
    expect(recipientIntegritySummary(c)).toContain("身份须验证");
    expect(recipientIntegritySummary(c)).toContain("完整性须提前通知");
    expect(recipientIntegritySummary(c)).toContain("完整性不可篡改");
    expect(recipientIntegritySummary(c)).toContain("留痕须引用原记录");
    expect(recipientIntegritySummary(c)).toContain("完整性保留不清空不导出");
    expect(recipientIntegritySummary(c)).toContain("完整性须钉算法");
    expect(recipientIntegritySummary(c)).toContain("完整性不匹配须阻断");
    expect(recipientIntegritySummary(c)).toContain("完整性全量扫描");
    expect(recipientIntegritySummary(c)).toContain("须重算比对");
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
      c.integrity_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientIntegrityClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientIntegrityClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientIntegrityClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["integrity_count", -1], ["integrity_count", 10000],
      ["integrity_count", "1"], ["integrity_count", NaN],
      ["integrity_count", Infinity], ["integrity_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientIntegrityClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientIntegrityClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.integrity_count = 2; a.completed_count = 1;
    expect(validateRecipientIntegrityClaim(a).defects)
      .toContain("integrity-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientIntegrityClaim(b).defects)
      .toContain("hidden-empty-integrity-claimed");
    const d = clone();
    d.integrity_count = 1; d.pending_count = 1;
    expect(validateRecipientIntegrityClaim(d).defects)
      .toContain("no-integrity-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.integrity_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.integrity_count = 1; e.pending_count = 1;
    expect(validateRecipientIntegrityClaim(e).defects)
      .toContain("free-tier-integrity-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientIntegrityClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.integrity_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientIntegrityClaim(a);
    expect(va.defects).toContain("integrity-kind-mismatch");
    expect(va.defects).toContain("integrity-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.integrity_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientIntegrityClaim(b).defects)
      .toContain("integrity-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.integrity_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientIntegrityClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientIntegrityClaim(e).ok).toBe(false);
    const f = clone(); f.integrity_kind = "longer";
    expect(validateRecipientIntegrityClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "checked_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientIntegrityClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientIntegrityClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientIntegrityClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientIntegrityClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "integrity-confirm";
    expect(validateRecipientIntegrityClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientIntegrityClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientIntegrityClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientIntegrityClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_integrity", "balance_not_cash",
      "integrity_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "integrity_immutable_required",
      "integrity_trail_required", "integrity_reference_required",
      "integrity_retention_required", "integrity_notice_required",
      "integrity_algorithm_required", "integrity_mismatch_blocks_required", "integrity_full_scan_required", "integrity_recompute_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientIntegrityClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "integrity_opened",
      "clear_integrity_opened", "auto_charge", "auto_integrity",
      "cash_integrity_opened", "integrity_viewable", "export_integrity_opened",
      "auto_integrity_opened", "permanent_delete_on_integrity_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientIntegrityClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientIntegrityClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientIntegrityClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientIntegrityClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientIntegrityClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientIntegrityClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientIntegrityClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientIntegrityClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientIntegrityClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientIntegrityClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientIntegrityClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientIntegrityClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientIntegrityClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientIntegrityClaim(v).ok).toBe(false);
      expect(recipientIntegrityLayout(v)).toEqual([]);
      expect(recipientIntegritySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientIntegrityLayout(c)).toEqual([]);
    expect(recipientIntegritySummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientIntegrity({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.integrity_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientIntegrity({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.integrity_kind).toBe("longer-cycle");
    expect(planCockpitRecipientIntegrity({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no integrity
    expect(planCockpitRecipientIntegrity({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientIntegrity({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientIntegrity({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
