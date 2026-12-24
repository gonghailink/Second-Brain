import { describe, expect, it } from "vitest";
import {
  currentRecipientKeyClaim,
  planCockpitRecipientKey,
  recipientKeyLayout,
  recipientKeySummary,
  validateRecipientKeyClaim,
} from "../../src/lib/cockpit-recipient-key-core";

const clone = () => structuredClone(currentRecipientKeyClaim()) as any;

describe("cockpit recipient key core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientKeyClaim();
    expect(validateRecipientKeyClaim(c).ok).toBe(true);
    expect(recipientKeyLayout(c)).toEqual([
      ["key-overview", "key-info"],
    ]);
    expect(recipientKeySummary(c)).toContain("暂无接收方密钥记录");
    expect(recipientKeySummary(c)).toContain("密钥未开通");
    expect(recipientKeySummary(c)).toContain("身份须验证");
    expect(recipientKeySummary(c)).toContain("密钥须提前通知");
    expect(recipientKeySummary(c)).toContain("密钥不可篡改");
    expect(recipientKeySummary(c)).toContain("留痕须引用原记录");
    expect(recipientKeySummary(c)).toContain("密钥保留不清空不导出");
    expect(recipientKeySummary(c)).toContain("密钥须钉算法");
    expect(recipientKeySummary(c)).toContain("密钥不匹配须阻断");
    expect(recipientKeySummary(c)).toContain("密钥须为链首创世密钥·密钥来源须可信·不许替换密钥");
    expect(recipientKeySummary(c)).toContain("须重算比对");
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
      c.key_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientKeyClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientKeyClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientKeyClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["key_count", -1], ["key_count", 10000],
      ["key_count", "1"], ["key_count", NaN],
      ["key_count", Infinity], ["key_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientKeyClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientKeyClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.key_count = 2; a.completed_count = 1;
    expect(validateRecipientKeyClaim(a).defects)
      .toContain("key-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientKeyClaim(b).defects)
      .toContain("hidden-empty-key-claimed");
    const d = clone();
    d.key_count = 1; d.pending_count = 1;
    expect(validateRecipientKeyClaim(d).defects)
      .toContain("no-key-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.key_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.key_count = 1; e.pending_count = 1;
    expect(validateRecipientKeyClaim(e).defects)
      .toContain("free-tier-key-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientKeyClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.key_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientKeyClaim(a);
    expect(va.defects).toContain("key-kind-mismatch");
    expect(va.defects).toContain("key-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.key_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientKeyClaim(b).defects)
      .toContain("key-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.key_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientKeyClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientKeyClaim(e).ok).toBe(false);
    const f = clone(); f.key_kind = "longer";
    expect(validateRecipientKeyClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "checked_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientKeyClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientKeyClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientKeyClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientKeyClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "key-confirm";
    expect(validateRecipientKeyClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientKeyClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientKeyClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientKeyClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_key", "balance_not_cash",
      "key_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "key_immutable_required",
      "key_trail_required", "key_reference_required",
      "key_retention_required", "key_notice_required",
      "key_algorithm_required", "key_mismatch_blocks_required", "key_genesis_required", "key_trusted_source_required", "key_recompute_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientKeyClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "key_opened",
      "clear_key_opened", "auto_charge", "auto_key",
      "cash_key_opened", "key_viewable", "export_key_opened",
      "auto_key_opened", "key_replace_opened", "permanent_delete_on_key_opened",
      "full_details_shown"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientKeyClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientKeyClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientKeyClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientKeyClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientKeyClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientKeyClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientKeyClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientKeyClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientKeyClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientKeyClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientKeyClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientKeyClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientKeyClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientKeyClaim(v).ok).toBe(false);
      expect(recipientKeyLayout(v)).toEqual([]);
      expect(recipientKeySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientKeyLayout(c)).toEqual([]);
    expect(recipientKeySummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientKey({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.key_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientKey({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.key_kind).toBe("longer-cycle");
    expect(planCockpitRecipientKey({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no key
    expect(planCockpitRecipientKey({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientKey({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientKey({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });

  it("key-specific: value not shown/stored, fingerprint only, rotation on cause, revocable, scope pinned", () => {
    const base = currentRecipientKeyClaim();
    expect(validateRecipientKeyClaim(base).ok).toBe(true);
    for (const k of [
      "key_value_not_shown_required", "key_value_not_stored_required",
      "key_fingerprint_only_required", "key_rotation_on_cause_required",
      "key_revocation_required", "key_scope_pinned_required",
    ] as const) {
      const bad = { ...base, [k]: false };
      expect(validateRecipientKeyClaim(bad).ok, k).toBe(false);
    }
    for (const k of [
      "key_calendar_rotation_opened", "key_value_export_opened",
      "key_shared_opened",
    ] as const) {
      const bad = { ...base, [k]: true };
      expect(validateRecipientKeyClaim(bad).ok, k).toBe(false);
    }
    expect(recipientKeySummary(base)).toContain("密钥值不存不显仅指纹掩码");
    expect(recipientKeySummary(base)).toContain("轮换只因真故不按日历");
    expect(recipientKeySummary(base)).toContain("可撤销");
  });
});
