import { describe, expect, it } from "vitest";
import {
  currentConsentReviewClaim,
  consentReviewLayout,
  consentReviewSummary,
  planCockpitConsentReview,
  validateConsentReviewClaim,
} from "../../src/lib/cockpit-consent-review-core";

const good = () => structuredClone(currentConsentReviewClaim());

describe("cockpit-consent-review-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateConsentReviewClaim(good()).ok).toBe(true);
    expect(consentReviewLayout(good())).toEqual([
      ["review-overview", "review-notice"], ["review-aggregate"],
    ]);
    expect(consentReviewSummary(good())).toContain("暂无同意复核记录");
    expect(consentReviewSummary(good())).toContain("确认未开通复核不罚不静默续期");
    expect(consentReviewSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateConsentReviewClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateConsentReviewClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateConsentReviewClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(consentReviewLayout(d)).toEqual([
      ["review-overview"], ["review-notice"], ["review-aggregate"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateConsentReviewClaim(c).ok).toBe(false);
    }
    for (const key of ["review_count", "notice_review_count", "aggregate_review_count", "pending_review_count", "completed_review_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateConsentReviewClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.review_remaining_days = bad as never;
      expect(validateConsentReviewClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.review_interval_days = bad as never;
      expect(validateConsentReviewClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateConsentReviewClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateConsentReviewClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateConsentReviewClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateConsentReviewClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateConsentReviewClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateConsentReviewClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "consent-review";
    expect(validateConsentReviewClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty consent-review rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateConsentReviewClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-review";
    expect(validateConsentReviewClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "review-aggregate";
    expect(validateConsentReviewClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateConsentReviewClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "review_count", "notice_review_count", "aggregate_review_count",
      "pending_review_count", "completed_review_count",
      "review_remaining_days", "review_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateConsentReviewClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "review_visible", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_review",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateConsentReviewClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateConsentReviewClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "review_opened", "review_applied", "notice_review_applied",
      "aggregate_review_applied", "external_review_sent",
      "email_review_sent", "sms_review_sent", "push_review_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "review_bypass_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateConsentReviewClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateConsentReviewClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateConsentReviewClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateConsentReviewClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateConsentReviewClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.review_count;
    expect(validateConsentReviewClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateConsentReviewClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_review_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateConsentReviewClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_review_count"] = 0;
    expect(validateConsentReviewClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateConsentReviewClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒejoin_count"] = 0;
    expect(validateConsentReviewClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateConsentReviewClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateConsentReviewClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateConsentReviewClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateConsentReviewClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "聚合同意复核数据";
    expect(validateConsentReviewClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateConsentReviewClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateConsentReviewClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateConsentReviewClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateConsentReviewClaim(c).ok).toBe(true);
    expect(consentReviewLayout(c)).toEqual([]);
    expect(consentReviewSummary(c)).toBe("");
    expect(consentReviewLayout(null)).toEqual([]);
    expect(consentReviewSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitConsentReview({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitConsentReview({ reviewCount: 1 }).ok).toBe(false);
    expect(planCockpitConsentReview({ reviewRemainingDays: 1 }).ok).toBe(false);
    expect(planCockpitConsentReview({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitConsentReview({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitConsentReview(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitConsentReview(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitConsentReview({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });
});
