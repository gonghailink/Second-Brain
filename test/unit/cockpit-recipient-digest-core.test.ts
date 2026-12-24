import { describe, expect, it } from "vitest";
import {
  currentRecipientDigestClaim,
  planCockpitRecipientDigest,
  recipientDigestLayout,
  recipientDigestSummary,
  validateRecipientDigestClaim,
} from "../../src/lib/cockpit-recipient-digest-core";

const clone = () => structuredClone(currentRecipientDigestClaim()) as any;

describe("cockpit recipient digest core", () => {
  it("current claim valid, layout/summary", () => {
    const c = currentRecipientDigestClaim();
    expect(validateRecipientDigestClaim(c).ok).toBe(true);
    expect(recipientDigestLayout(c)).toEqual([
      ["digest-overview", "digest-info"],
    ]);
    expect(recipientDigestSummary(c)).toContain("暂无接收方摘要核对记录");
    expect(recipientDigestSummary(c)).toContain("摘要核对未开通");
    expect(recipientDigestSummary(c)).toContain("身份须验证");
    expect(recipientDigestSummary(c)).toContain("摘要核对须提前通知");
    expect(recipientDigestSummary(c)).toContain("摘要核对不可篡改");
    expect(recipientDigestSummary(c)).toContain("留痕须引用原记录");
    expect(recipientDigestSummary(c)).toContain("摘要核对保留不清空不导出");
    expect(recipientDigestSummary(c)).toContain("摘要核对须钉算法");
    expect(recipientDigestSummary(c)).toContain("摘要核对不匹配须阻断");
    expect(recipientDigestSummary(c)).toContain("摘要值不显");
    expect(recipientDigestSummary(c)).toContain("须重算比对");
    expect(recipientDigestSummary(c)).toContain("须逐条比对摘要");
    expect(recipientDigestSummary(c)).toContain("摘要须唯一");
    expect(recipientDigestSummary(c)).toContain("摘要长度须钉死");
    expect(recipientDigestSummary(c)).toContain("须全长比对不许截断");
    expect(recipientDigestSummary(c)).toContain("碰撞不许忽略放行");
    expect(recipientDigestSummary(c)).toContain("不许跳过核对");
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
      c.digest_kind = kind;
      c.effective_mode = kind === "none" ? "none" : "manual-confirm";
      c.days_until_expiry = 10; c.period_days = 30;
      expect(validateRecipientDigestClaim(c).ok).toBe(true);
    }
    const c = clone(); c.target_cycle_months = 3;
    expect(validateRecipientDigestClaim(c).defects)
      .toContain("target-cycle-months-mismatch");
    const b = clone(); b.columns = 4; b.sections[0].badge_count = 999;
    expect(validateRecipientDigestClaim(b).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite / impersonated numbers", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 5], ["columns", 1.5],
      ["digest_count", -1], ["digest_count", 10000],
      ["digest_count", "1"], ["digest_count", NaN],
      ["digest_count", Infinity], ["digest_count", true],
      ["days_until_expiry", 367], ["days_until_expiry", 1.5],
      ["period_days", 0], ["period_days", 367],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateRecipientDigestClaim(c).ok).toBe(false);
    }
    const c = clone(); c.sections[0].badge_count = 1000;
    expect(validateRecipientDigestClaim(c).ok).toBe(false);
  });
  it("count mismatch, hidden empty, no-recipient pending, free pending", () => {
    const a = clone(); a.digest_count = 2; a.completed_count = 1;
    expect(validateRecipientDigestClaim(a).defects)
      .toContain("digest-count-mismatch");
    const b = clone(); b.show_empty = false;
    expect(validateRecipientDigestClaim(b).defects)
      .toContain("hidden-empty-digest-claimed");
    const d = clone();
    d.digest_count = 1; d.pending_count = 1;
    expect(validateRecipientDigestClaim(d).defects)
      .toContain("no-digest-pending-claimed");
    const e = clone();
    e.target_tier = "entry"; e.digest_kind = "upgrade";
    e.effective_mode = "manual-confirm";
    e.digest_count = 1; e.pending_count = 1;
    expect(validateRecipientDigestClaim(e).defects)
      .toContain("free-tier-digest-pending");
    const f = clone(); f.days_until_expiry = 10;
    expect(validateRecipientDigestClaim(f).defects)
      .toContain("free-tier-expiry-countdown");
  });
  it("kind mismatch, downgrade/shorter not applicable, mode mismatch", () => {
    const a = clone();
    a.current_tier = "mid"; a.target_tier = "entry";
    a.digest_kind = "upgrade"; a.effective_mode = "manual-confirm";
    const va = validateRecipientDigestClaim(a);
    expect(va.defects).toContain("digest-kind-mismatch");
    expect(va.defects).toContain("digest-not-applicable");
    const b = clone();
    b.current_tier = "mid"; b.target_tier = "mid";
    b.current_cycle = "annual"; b.target_cycle = "monthly";
    b.target_cycle_months = 1;
    b.digest_kind = "longer-cycle"; b.effective_mode = "manual-confirm";
    expect(validateRecipientDigestClaim(b).defects)
      .toContain("digest-not-applicable");
    const d = clone();
    d.current_tier = "entry"; d.target_tier = "mid";
    d.digest_kind = "upgrade"; d.effective_mode = "period-end";
    expect(validateRecipientDigestClaim(d).defects)
      .toContain("effective-mode-mismatch");
    const e = clone(); e.current_tier = "FREE";
    expect(validateRecipientDigestClaim(e).ok).toBe(false);
    const f = clone(); f.digest_kind = "longer";
    expect(validateRecipientDigestClaim(f).ok).toBe(false);
  });
  it("amounts pinned zero and days within period", () => {
    for (const k of ["total_cents", "verified_cents", "remaining_cents"]) {
      const c = clone(); c[k] = 100;
      expect(validateRecipientDigestClaim(c).ok).toBe(false);
      const d = clone(); d[k] = "0";
      expect(validateRecipientDigestClaim(d).ok).toBe(false);
    }
    const c = clone();
    c.current_tier = "entry"; c.target_tier = "entry";
    c.days_until_expiry = 31; c.period_days = 30;
    expect(validateRecipientDigestClaim(c).defects)
      .toContain("days-until-expiry-exceeds-period");
  });
  it("non-boolean and unknown section/tier/cycle", () => {
    for (const k of ["enabled", "show_empty"]) {
      const c = clone(); c[k] = "true";
      expect(validateRecipientDigestClaim(c).ok).toBe(false);
    }
    const c = clone(); c.active_section = "digest-confirm";
    expect(validateRecipientDigestClaim(c).defects)
      .toContain("active-section-locked");
    const d = clone(); d.current_cycle = "weekly";
    expect(validateRecipientDigestClaim(d).ok).toBe(false);
  });
  it("confirm/receipt grey-locked, locked/available mutex", () => {
    const c = clone();
    c.sections[2].locked = false; c.sections[2].available = true;
    expect(validateRecipientDigestClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].available = false;
    expect(validateRecipientDigestClaim(d).ok).toBe(false);
  });
  it("pinned membership/configurable/nod/retained and not-opened flags", () => {
    for (const k of ["membership_in_payment", "configurable",
      "requires_james_nod", "downgrade_on_expiry",
      "data_retained_on_digest", "balance_not_cash",
      "digest_requires_confirmation", "identity_verification_required", "masked_preview_only",
      "verification_code_not_stored", "digest_immutable_required",
      "digest_trail_required", "digest_reference_required",
      "digest_retention_required", "digest_notice_required",
      "digest_algorithm_required", "digest_mismatch_blocks_required", "digest_value_not_shown_required", "digest_recompute_required", "digest_compare_required", "digest_unique_required", "digest_length_pinned_required", "digest_full_length_required", "digest_source_retained_required"]) {
      const c = clone(); c[k] = false;
      expect(validateRecipientDigestClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "digest_opened",
      "clear_digest_opened", "auto_charge", "auto_digest",
      "cash_digest_opened", "digest_viewable", "export_digest_opened",
      "auto_digest_opened", "permanent_delete_on_digest_opened",
      "full_details_shown", "digest_skip_opened", "digest_truncated_opened", "digest_collision_ignored_opened"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientDigestClaim(c).ok).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = clone(); c[k] = true;
      expect(validateRecipientDigestClaim(c).ok).toBe(false);
    }
    const c = clone(); c.price = 0;
    expect(validateRecipientDigestClaim(c).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const a = clone(); delete a.columns;
    expect(validateRecipientDigestClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRecipientDigestClaim(b).ok).toBe(false);
    const d = clone(); d["accep\u0442ed"] = false; // Cyrillic т
    expect(validateRecipientDigestClaim(d).ok).toBe(false);
    const e = clone(); e["accepte\u200bd"] = false;
    expect(validateRecipientDigestClaim(e).ok).toBe(false);
    const f = clone(); f["ａccepted"] = false;
    expect(validateRecipientDigestClaim(f).ok).toBe(false);
    const g = clone(); g[Symbol("x")] = 1;
    expect(validateRecipientDigestClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0]["badge_coun\u0442"] = 0;
    expect(validateRecipientDigestClaim(h).ok).toBe(false);
  });
  it("section order/labels/count pinned", () => {
    const a = clone();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRecipientDigestClaim(a).ok).toBe(false);
    const b = clone(); b.sections[0].label_zh = "总览";
    expect(validateRecipientDigestClaim(b).ok).toBe(false);
    const d = clone(); d.sections.pop();
    expect(validateRecipientDigestClaim(d).ok).toBe(false);
  });
  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, 1, "x", []]) {
      expect(validateRecipientDigestClaim(v).ok).toBe(false);
      expect(recipientDigestLayout(v)).toEqual([]);
      expect(recipientDigestSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(recipientDigestLayout(c)).toEqual([]);
    expect(recipientDigestSummary(c)).toBe("");
  });
  it("plan strict, kind auto-derived, reducedMotion", () => {
    const up = planCockpitRecipientDigest({
      currentTier: "entry", targetTier: "mid",
      currentCycle: "monthly", targetCycle: "annual",
      daysUntilExpiry: 10, periodDays: 30,
    });
    expect(up.ok).toBe(true);
    if (up.ok) {
      expect(up.claim.digest_kind).toBe("upgrade-and-longer");
      expect(up.claim.effective_mode).toBe("manual-confirm");
      expect(up.claim.target_cycle_months).toBe(12);
      expect(up.claim.total_cents).toBe(0);
      expect(up.price).toBeNull();
    }
    const cy = planCockpitRecipientDigest({
      currentTier: "entry", currentCycle: "monthly",
      targetCycle: "quarterly",
    });
    expect(cy.ok).toBe(true);
    if (cy.ok) expect(cy.claim.digest_kind).toBe("longer-cycle");
    expect(planCockpitRecipientDigest({
      currentTier: "mid", targetTier: "entry",
    }).ok).toBe(true); // downgrade: kind none, no digest
    expect(planCockpitRecipientDigest({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitRecipientDigest({ bogus: 1 } as any).ok).toBe(false);
    const rm = planCockpitRecipientDigest({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
