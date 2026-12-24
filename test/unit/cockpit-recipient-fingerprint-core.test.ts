import { describe, expect, it } from "vitest";
import {
  currentRecipientFingerprintClaim,
  planCockpitRecipientFingerprint,
  recipientFingerprintLayout,
  recipientFingerprintSummary,
  validateRecipientFingerprintClaim,
} from "../../src/lib/cockpit-recipient-fingerprint-core";

const clone = () => structuredClone(currentRecipientFingerprintClaim()) as any;

describe("cockpit recipient fingerprint core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientFingerprintClaim();
    expect(validateRecipientFingerprintClaim(c).ok).toBe(true);
    expect(recipientFingerprintLayout(c)).toEqual([
      ["fingerprint-overview", "fingerprint-info"],
    ]);
    expect(recipientFingerprintSummary(c)).toContain("暂无接收方指纹核对记录");
    expect(recipientFingerprintSummary(c)).toContain("指纹核对未开通");
    expect(recipientFingerprintSummary(c)).toContain("身份须验证");
    expect(recipientFingerprintSummary(c)).toContain("指纹核对须提前通知");
    expect(recipientFingerprintSummary(c)).toContain("指纹核对不可篡改");
    expect(recipientFingerprintSummary(c)).toContain("留痕须引用原记录");
    expect(recipientFingerprintSummary(c)).toContain("指纹核对保留不清空不导出");
    expect(recipientFingerprintSummary(c)).toContain("指纹核对须钉算法");
    expect(recipientFingerprintSummary(c)).toContain("指纹核对不匹配须阻断");
    expect(recipientFingerprintSummary(c)).toContain("指纹值不显");
    expect(recipientFingerprintSummary(c)).toContain("须重算比对");
    expect(recipientFingerprintSummary(c)).toContain("须逐条比对指纹");
    expect(recipientFingerprintSummary(c)).toContain("指纹须唯一");
    expect(recipientFingerprintSummary(c)).toContain("不许跳过核对");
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
      c.fingerprint_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientFingerprintClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientFingerprintClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientFingerprintClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["fingerprint_count", -1], ["fingerprint_count", 10000],
      ["fingerprint_count", "1"], ["fingerprint_count", NaN],
      ["fingerprint_count", Infinity], ["fingerprint_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientFingerprintClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientFingerprintClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.fingerprint_count = 2; a.completed_count = 1;
    expect(validateRecipientFingerprintClaim(a).defects)
      .toContain("fingerprint-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientFingerprintClaim(b).defects)
      .toContain("hidden-empty-fingerprint-claimed");
    const d = clone();
    d.fingerprint_count = 1; d.pending_count = 1;
    expect(validateRecipientFingerprintClaim(d).defects)
      .toContain("no-fingerprint-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.fingerprint_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.fingerprint_count = 1; e.pending_count = 1;
    expect(validateRecipientFingerprintClaim(e).defects)
      .toContain("free-tier-fingerprint-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientFingerprintClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.fingerprint_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientFingerprintClaim(a);
    expect(va.defects).toContain("fingerprint-kind-mismatch");
    expect(va.defects).toContain("fingerprint-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.fingerprint_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientFingerprintClaim(b).defects)
      .toContain("fingerprint-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.fingerprint_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientFingerprintClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientFingerprintClaim(e).ok).toBe(false);
    const f = clone(); f.fingerprint_kind = "longer";
    expect(validateRecipientFingerprintClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientFingerprintClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientFingerprintClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientFingerprintClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientFingerprintClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "fingerprint-confirm";
    expect(validateRecipientFingerprintClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientFingerprintClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientFingerprintClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientFingerprintClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_fingerprint", "balance_not_cash",
      "fingerprint_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "fingerprint_immutable_required",
      "fingerprint_trail_required", "fingerprint_reference_required",
      "fingerprint_retention_required", "fingerprint_notice_required",
      "fingerprint_algorithm_required", "fingerprint_mismatch_blocks_required", "fingerprint_value_not_shown_required", "fingerprint_recompute_required", "fingerprint_compare_required", "fingerprint_unique_required", "fingerprint_source_retained_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientFingerprintClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "fingerprint_opened",
      "clear_fingerprint_opened", "auto_charge", "auto_fingerprint",
      "cash_fingerprint_opened", "fingerprint_viewable", "export_fingerprint_opened",
      "auto_fingerprint_opened", "permanent_delete_on_fingerprint_opened",
      "full_details_shown", "fingerprint_skip_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientFingerprintClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientFingerprintClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientFingerprintClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientFingerprintClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientFingerprintClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientFingerprintClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientFingerprintClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientFingerprintClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientFingerprintClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientFingerprintClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientFingerprintClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientFingerprintClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientFingerprintClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientFingerprintClaim(v).ok).toBe(false);
      expect(recipientFingerprintLayout(v)).toEqual([]);
      expect(recipientFingerprintSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientFingerprintLayout(c)).toEqual([]);
    expect(recipientFingerprintSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientFingerprint({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.fingerprint_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientFingerprint({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.fingerprint_kind).toBe("longer-cycle");
    expect(planCockpitRecipientFingerprint({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no fingerprint
    expect(planCockpitRecipientFingerprint({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientFingerprint({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientFingerprint({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
