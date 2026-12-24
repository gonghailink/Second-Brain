import { describe, expect, it } from "vitest";
import {
  currentRecipientReaddClaim,
  planCockpitRecipientReadd,
  recipientReaddLayout,
  recipientReaddSummary,
  validateRecipientReaddClaim,
} from "../../src/lib/cockpit-recipient-readd-core";

const clone = () => structuredClone(currentRecipientReaddClaim()) as any;

describe("cockpit recipient readd core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientReaddClaim();
    expect(validateRecipientReaddClaim(c).ok).toBe(true);
    expect(recipientReaddLayout(c)).toEqual([
      ["readd-overview", "readd-info"],
    ]);
    expect(recipientReaddSummary(c)).toContain("暂无接收方重新添加记录");
    expect(recipientReaddSummary(c)).toContain("重新添加未开通");
    expect(recipientReaddSummary(c)).toContain("身份须重新验证");
    expect(recipientReaddSummary(c)).toContain("重新添加须提前通知");
    expect(recipientReaddSummary(c)).toContain("不沿用旧验证");
    expect(recipientReaddSummary(c)).toContain("不沿用旧同意");
    expect(recipientReaddSummary(c)).toContain("不自动恢复旧权限");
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
      c.readd_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientReaddClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientReaddClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientReaddClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["readd_count", -1], ["readd_count", 10000],
      ["readd_count", "1"], ["readd_count", NaN],
      ["readd_count", Infinity], ["readd_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientReaddClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientReaddClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.readd_count = 2; a.completed_count = 1;
    expect(validateRecipientReaddClaim(a).defects)
      .toContain("readd-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientReaddClaim(b).defects)
      .toContain("hidden-empty-readd-claimed");
    const d = clone();
    d.readd_count = 1; d.pending_count = 1;
    expect(validateRecipientReaddClaim(d).defects)
      .toContain("no-readd-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.readd_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.readd_count = 1; e.pending_count = 1;
    expect(validateRecipientReaddClaim(e).defects)
      .toContain("free-tier-readd-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientReaddClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.readd_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientReaddClaim(a);
    expect(va.defects).toContain("readd-kind-mismatch");
    expect(va.defects).toContain("readd-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.readd_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientReaddClaim(b).defects)
      .toContain("readd-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.readd_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientReaddClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientReaddClaim(e).ok).toBe(false);
    const f = clone(); f.readd_kind = "longer";
    expect(validateRecipientReaddClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "readded_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientReaddClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientReaddClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientReaddClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientReaddClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "readd-confirm";
    expect(validateRecipientReaddClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientReaddClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientReaddClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientReaddClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_readd", "balance_not_cash",
      "readd_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "fresh_verification_required",
      "old_verification_not_reused", "old_consent_not_reused",
      "recipient_confirmation_required", "readd_notice_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientReaddClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "readd_opened",
      "delete_history_on_readd", "auto_charge", "auto_readd",
      "cash_readd_opened", "readdable", "restore_old_permissions_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientReaddClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientReaddClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientReaddClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientReaddClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientReaddClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientReaddClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientReaddClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientReaddClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientReaddClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientReaddClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientReaddClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientReaddClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientReaddClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientReaddClaim(v).ok).toBe(false);
      expect(recipientReaddLayout(v)).toEqual([]);
      expect(recipientReaddSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientReaddLayout(c)).toEqual([]);
    expect(recipientReaddSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientReadd({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.readd_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientReadd({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.readd_kind).toBe("longer-cycle");
    expect(planCockpitRecipientReadd({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no readd
    expect(planCockpitRecipientReadd({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientReadd({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientReadd({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
