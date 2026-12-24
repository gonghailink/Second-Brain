import { describe, expect, it } from "vitest";
import {
  currentRecipientManifestClaim,
  planCockpitRecipientManifest,
  recipientManifestLayout,
  recipientManifestSummary,
  validateRecipientManifestClaim,
} from "../../src/lib/cockpit-recipient-manifest-core";

const clone = () => structuredClone(currentRecipientManifestClaim()) as any;

describe("cockpit recipient manifest core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientManifestClaim();
    expect(validateRecipientManifestClaim(c).ok).toBe(true);
    expect(recipientManifestLayout(c)).toEqual([
      ["manifest-overview", "manifest-info"],
    ]);
    expect(recipientManifestSummary(c)).toContain("暂无接收方清单记录");
    expect(recipientManifestSummary(c)).toContain("清单未开通");
    expect(recipientManifestSummary(c)).toContain("身份须验证");
    expect(recipientManifestSummary(c)).toContain("清单须提前通知");
    expect(recipientManifestSummary(c)).toContain("清单不可篡改");
    expect(recipientManifestSummary(c)).toContain("留痕须引用原记录");
    expect(recipientManifestSummary(c)).toContain("清单保留不清空不导出");
    expect(recipientManifestSummary(c)).toContain("清单须带哈希核对");
    expect(recipientManifestSummary(c)).toContain("清单分页查看");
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
      c.manifest_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientManifestClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientManifestClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientManifestClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["manifest_count", -1], ["manifest_count", 10000],
      ["manifest_count", "1"], ["manifest_count", NaN],
      ["manifest_count", Infinity], ["manifest_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientManifestClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientManifestClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.manifest_count = 2; a.completed_count = 1;
    expect(validateRecipientManifestClaim(a).defects)
      .toContain("manifest-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientManifestClaim(b).defects)
      .toContain("hidden-empty-manifest-claimed");
    const d = clone();
    d.manifest_count = 1; d.pending_count = 1;
    expect(validateRecipientManifestClaim(d).defects)
      .toContain("no-manifest-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.manifest_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.manifest_count = 1; e.pending_count = 1;
    expect(validateRecipientManifestClaim(e).defects)
      .toContain("free-tier-manifest-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientManifestClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.manifest_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientManifestClaim(a);
    expect(va.defects).toContain("manifest-kind-mismatch");
    expect(va.defects).toContain("manifest-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.manifest_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientManifestClaim(b).defects)
      .toContain("manifest-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.manifest_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientManifestClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientManifestClaim(e).ok).toBe(false);
    const f = clone(); f.manifest_kind = "longer";
    expect(validateRecipientManifestClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "listed_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientManifestClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientManifestClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientManifestClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientManifestClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "manifest-confirm";
    expect(validateRecipientManifestClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientManifestClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientManifestClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientManifestClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_manifest", "balance_not_cash",
      "manifest_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "manifest_immutable_required",
      "manifest_trail_required", "manifest_reference_required",
      "manifest_retention_required", "manifest_notice_required",
      "manifest_hash_required", "manifest_pagination_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientManifestClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "manifest_opened",
      "clear_manifest_opened", "auto_charge", "auto_manifest",
      "cash_manifest_opened", "manifest_viewable", "export_manifest_opened",
      "auto_manifest_opened", "permanent_delete_on_manifest_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientManifestClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientManifestClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientManifestClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientManifestClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientManifestClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientManifestClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientManifestClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientManifestClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientManifestClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientManifestClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientManifestClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientManifestClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientManifestClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientManifestClaim(v).ok).toBe(false);
      expect(recipientManifestLayout(v)).toEqual([]);
      expect(recipientManifestSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientManifestLayout(c)).toEqual([]);
    expect(recipientManifestSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientManifest({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.manifest_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientManifest({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.manifest_kind).toBe("longer-cycle");
    expect(planCockpitRecipientManifest({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no manifest
    expect(planCockpitRecipientManifest({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientManifest({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientManifest({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
