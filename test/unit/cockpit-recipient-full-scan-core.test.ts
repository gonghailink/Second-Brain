import { describe, expect, it } from "vitest";
import {
  currentRecipientFullScanClaim,
  planCockpitRecipientFullScan,
  recipientFullScanLayout,
  recipientFullScanSummary,
  validateRecipientFullScanClaim,
} from "../../src/lib/cockpit-recipient-full-scan-core";

const clone = () => structuredClone(currentRecipientFullScanClaim()) as any;

describe("cockpit recipient full_scan core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientFullScanClaim();
    expect(validateRecipientFullScanClaim(c).ok).toBe(true);
    expect(recipientFullScanLayout(c)).toEqual([
      ["full-scan-overview", "full-scan-info"],
    ]);
    expect(recipientFullScanSummary(c)).toContain("暂无接收方全量扫描记录");
    expect(recipientFullScanSummary(c)).toContain("全量扫描未开通");
    expect(recipientFullScanSummary(c)).toContain("身份须验证");
    expect(recipientFullScanSummary(c)).toContain("全量扫描须提前通知");
    expect(recipientFullScanSummary(c)).toContain("全量扫描不可篡改");
    expect(recipientFullScanSummary(c)).toContain("留痕须引用原记录");
    expect(recipientFullScanSummary(c)).toContain("全量扫描保留不清空不导出");
    expect(recipientFullScanSummary(c)).toContain("全量扫描须钉算法");
    expect(recipientFullScanSummary(c)).toContain("全量扫描不匹配须阻断");
    expect(recipientFullScanSummary(c)).toContain("全量覆盖不抽样不跳过");
    expect(recipientFullScanSummary(c)).toContain("须重算比对");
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
      c.full_scan_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientFullScanClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientFullScanClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientFullScanClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["full_scan_count", -1], ["full_scan_count", 10000],
      ["full_scan_count", "1"], ["full_scan_count", NaN],
      ["full_scan_count", Infinity], ["full_scan_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientFullScanClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientFullScanClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.full_scan_count = 2; a.completed_count = 1;
    expect(validateRecipientFullScanClaim(a).defects)
      .toContain("full-scan-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientFullScanClaim(b).defects)
      .toContain("hidden-empty-full-scan-claimed");
    const d = clone();
    d.full_scan_count = 1; d.pending_count = 1;
    expect(validateRecipientFullScanClaim(d).defects)
      .toContain("no-full-scan-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.full_scan_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.full_scan_count = 1; e.pending_count = 1;
    expect(validateRecipientFullScanClaim(e).defects)
      .toContain("free-tier-full-scan-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientFullScanClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.full_scan_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientFullScanClaim(a);
    expect(va.defects).toContain("full-scan-kind-mismatch");
    expect(va.defects).toContain("full-scan-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.full_scan_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientFullScanClaim(b).defects)
      .toContain("full-scan-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.full_scan_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientFullScanClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientFullScanClaim(e).ok).toBe(false);
    const f = clone(); f.full_scan_kind = "longer";
    expect(validateRecipientFullScanClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "checked_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientFullScanClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientFullScanClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientFullScanClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientFullScanClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "full-scan-confirm";
    expect(validateRecipientFullScanClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientFullScanClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientFullScanClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientFullScanClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_full_scan", "balance_not_cash",
      "full_scan_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "full_scan_immutable_required",
      "full_scan_trail_required", "full_scan_reference_required",
      "full_scan_retention_required", "full_scan_notice_required",
      "full_scan_algorithm_required", "full_scan_mismatch_blocks_required", "full_scan_coverage_required", "full_scan_no_sampling_required", "full_scan_recompute_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientFullScanClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "full_scan_opened",
      "clear_full_scan_opened", "auto_charge", "auto_full_scan",
      "cash_full_scan_opened", "full_scan_viewable", "export_full_scan_opened",
      "auto_full_scan_opened", "full_scan_skip_opened", "permanent_delete_on_full_scan_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientFullScanClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientFullScanClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientFullScanClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientFullScanClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientFullScanClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientFullScanClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientFullScanClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientFullScanClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientFullScanClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientFullScanClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientFullScanClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientFullScanClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientFullScanClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientFullScanClaim(v).ok).toBe(false);
      expect(recipientFullScanLayout(v)).toEqual([]);
      expect(recipientFullScanSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientFullScanLayout(c)).toEqual([]);
    expect(recipientFullScanSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientFullScan({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.full_scan_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientFullScan({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.full_scan_kind).toBe("longer-cycle");
    expect(planCockpitRecipientFullScan({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no full_scan
    expect(planCockpitRecipientFullScan({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientFullScan({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientFullScan({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
