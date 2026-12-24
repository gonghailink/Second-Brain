import { describe, expect, it } from "vitest";
import {
  currentRecipientHashClaim,
  planCockpitRecipientHash,
  recipientHashLayout,
  recipientHashSummary,
  validateRecipientHashClaim,
} from "../../src/lib/cockpit-recipient-hash-core";

const clone = () => structuredClone(currentRecipientHashClaim()) as any;

describe("cockpit recipient hash core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientHashClaim();
    expect(validateRecipientHashClaim(c).ok).toBe(true);
    expect(recipientHashLayout(c)).toEqual([
      ["hash-overview", "hash-info"],
    ]);
    expect(recipientHashSummary(c)).toContain("暂无接收方哈希记录");
    expect(recipientHashSummary(c)).toContain("哈希未开通");
    expect(recipientHashSummary(c)).toContain("身份须验证");
    expect(recipientHashSummary(c)).toContain("哈希须提前通知");
    expect(recipientHashSummary(c)).toContain("哈希不可篡改");
    expect(recipientHashSummary(c)).toContain("留痕须引用原记录");
    expect(recipientHashSummary(c)).toContain("哈希保留不清空不导出");
    expect(recipientHashSummary(c)).toContain("哈希须钉算法");
    expect(recipientHashSummary(c)).toContain("哈希不匹配须阻断");
    expect(recipientHashSummary(c)).toContain("哈希值不显");
    expect(recipientHashSummary(c)).toContain("须重算比对");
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
      c.hash_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientHashClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientHashClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientHashClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["hash_count", -1], ["hash_count", 10000],
      ["hash_count", "1"], ["hash_count", NaN],
      ["hash_count", Infinity], ["hash_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientHashClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientHashClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.hash_count = 2; a.completed_count = 1;
    expect(validateRecipientHashClaim(a).defects)
      .toContain("hash-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientHashClaim(b).defects)
      .toContain("hidden-empty-hash-claimed");
    const d = clone();
    d.hash_count = 1; d.pending_count = 1;
    expect(validateRecipientHashClaim(d).defects)
      .toContain("no-hash-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.hash_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.hash_count = 1; e.pending_count = 1;
    expect(validateRecipientHashClaim(e).defects)
      .toContain("free-tier-hash-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientHashClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.hash_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientHashClaim(a);
    expect(va.defects).toContain("hash-kind-mismatch");
    expect(va.defects).toContain("hash-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.hash_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientHashClaim(b).defects)
      .toContain("hash-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.hash_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientHashClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientHashClaim(e).ok).toBe(false);
    const f = clone(); f.hash_kind = "longer";
    expect(validateRecipientHashClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientHashClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientHashClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientHashClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientHashClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "hash-confirm";
    expect(validateRecipientHashClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientHashClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientHashClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientHashClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_hash", "balance_not_cash",
      "hash_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "hash_immutable_required",
      "hash_trail_required", "hash_reference_required",
      "hash_retention_required", "hash_notice_required",
      "hash_algorithm_required", "hash_mismatch_blocks_required", "hash_value_not_shown_required", "hash_recompute_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientHashClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "hash_opened",
      "clear_hash_opened", "auto_charge", "auto_hash",
      "cash_hash_opened", "hash_viewable", "export_hash_opened",
      "auto_hash_opened", "permanent_delete_on_hash_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientHashClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientHashClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientHashClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientHashClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientHashClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientHashClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientHashClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientHashClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientHashClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientHashClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientHashClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientHashClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientHashClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientHashClaim(v).ok).toBe(false);
      expect(recipientHashLayout(v)).toEqual([]);
      expect(recipientHashSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientHashLayout(c)).toEqual([]);
    expect(recipientHashSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientHash({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.hash_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientHash({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.hash_kind).toBe("longer-cycle");
    expect(planCockpitRecipientHash({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no hash
    expect(planCockpitRecipientHash({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientHash({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientHash({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});

describe("recipient hash specific", () => {
  it("pins length/canonical/not-credential", () => {
    const c:any=currentRecipientHashClaim();
    expect(validateRecipientHashClaim(c).ok).toBe(true);
    for (const k of ["hash_length_pinned_required","hash_input_canonical_required","hash_not_credential_required"]) {
      expect(validateRecipientHashClaim({...c,[k]:false}).ok).toBe(false);
    }
    for (const k of ["hash_as_credential_opened","hash_truncation_ignored_opened"]) {
      expect(validateRecipientHashClaim({...c,[k]:true}).ok).toBe(false);
    }
    expect(recipientHashSummary(c)).toContain("哈希长度须钉死");
    expect(recipientHashSummary(c)).toContain("输入须规范化");
  });
});
