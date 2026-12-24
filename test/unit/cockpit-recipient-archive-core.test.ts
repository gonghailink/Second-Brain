import { describe, expect, it } from "vitest";
import {
  currentRecipientArchiveClaim,
  planCockpitRecipientArchive,
  recipientArchiveLayout,
  recipientArchiveSummary,
  validateRecipientArchiveClaim,
} from "../../src/lib/cockpit-recipient-archive-core";

const clone = () => structuredClone(currentRecipientArchiveClaim()) as any;

describe("cockpit recipient archive core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientArchiveClaim();
    expect(validateRecipientArchiveClaim(c).ok).toBe(true);
    expect(recipientArchiveLayout(c)).toEqual([
      ["archive-overview", "archive-info"],
    ]);
    expect(recipientArchiveSummary(c)).toContain("暂无接收方归档记录");
    expect(recipientArchiveSummary(c)).toContain("归档未开通");
    expect(recipientArchiveSummary(c)).toContain("身份须验证");
    expect(recipientArchiveSummary(c)).toContain("归档须提前通知");
    expect(recipientArchiveSummary(c)).toContain("归档不可篡改");
    expect(recipientArchiveSummary(c)).toContain("留痕须引用原记录");
    expect(recipientArchiveSummary(c)).toContain("归档保留不清空不导出");
    expect(recipientArchiveSummary(c)).toContain("归档不等于删除");
    expect(recipientArchiveSummary(c)).toContain("归档可检索找回");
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
      c.archive_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientArchiveClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientArchiveClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientArchiveClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["archive_count", -1], ["archive_count", 10000],
      ["archive_count", "1"], ["archive_count", NaN],
      ["archive_count", Infinity], ["archive_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientArchiveClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientArchiveClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.archive_count = 2; a.completed_count = 1;
    expect(validateRecipientArchiveClaim(a).defects)
      .toContain("archive-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientArchiveClaim(b).defects)
      .toContain("hidden-empty-archive-claimed");
    const d = clone();
    d.archive_count = 1; d.pending_count = 1;
    expect(validateRecipientArchiveClaim(d).defects)
      .toContain("no-archive-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.archive_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.archive_count = 1; e.pending_count = 1;
    expect(validateRecipientArchiveClaim(e).defects)
      .toContain("free-tier-archive-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientArchiveClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.archive_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientArchiveClaim(a);
    expect(va.defects).toContain("archive-kind-mismatch");
    expect(va.defects).toContain("archive-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.archive_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientArchiveClaim(b).defects)
      .toContain("archive-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.archive_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientArchiveClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientArchiveClaim(e).ok).toBe(false);
    const f = clone(); f.archive_kind = "longer";
    expect(validateRecipientArchiveClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "archived_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientArchiveClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientArchiveClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientArchiveClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientArchiveClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "archive-confirm";
    expect(validateRecipientArchiveClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientArchiveClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientArchiveClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientArchiveClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_archive", "balance_not_cash",
      "archive_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "archive_immutable_required",
      "archive_trail_required", "archive_reference_required",
      "archive_retention_required", "archive_notice_required",
      "archive_not_delete_required", "archive_retrievable_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientArchiveClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "archive_opened",
      "clear_archive_opened", "auto_charge", "auto_archive",
      "cash_archive_opened", "archive_viewable", "export_archive_opened",
      "delete_on_archive_opened", "permanent_delete_on_archive_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientArchiveClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientArchiveClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientArchiveClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientArchiveClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientArchiveClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientArchiveClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientArchiveClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientArchiveClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientArchiveClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientArchiveClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientArchiveClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientArchiveClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientArchiveClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientArchiveClaim(v).ok).toBe(false);
      expect(recipientArchiveLayout(v)).toEqual([]);
      expect(recipientArchiveSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientArchiveLayout(c)).toEqual([]);
    expect(recipientArchiveSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientArchive({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.archive_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientArchive({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.archive_kind).toBe("longer-cycle");
    expect(planCockpitRecipientArchive({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no archive
    expect(planCockpitRecipientArchive({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientArchive({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientArchive({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
