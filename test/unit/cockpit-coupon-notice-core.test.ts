import { describe, expect, it } from "vitest";
import {
  couponNoticeLayout,
  couponNoticeSummary,
  currentCouponNoticeClaim,
  planCockpitCouponNotice,
  validateCouponNoticeClaim,
} from "../../src/lib/cockpit-coupon-notice-core";

const good = () => structuredClone(currentCouponNoticeClaim());

describe("cockpit-coupon-notice-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateCouponNoticeClaim(good()).ok).toBe(true);
    expect(couponNoticeLayout(good())).toEqual([
      ["notice-overview", "expiring-notice"], ["expired-notice"],
    ]);
    expect(couponNoticeSummary(good())).toContain("暂无优惠券");
    expect(couponNoticeSummary(good())).toContain("过期须提前提醒不自动延期");
    expect(couponNoticeSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateCouponNoticeClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateCouponNoticeClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateCouponNoticeClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(couponNoticeLayout(d)).toEqual([
      ["notice-overview"], ["expiring-notice"], ["expired-notice"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateCouponNoticeClaim(c).ok).toBe(false);
    }
    for (const key of ["coupon_count", "notice_count", "pending_notice_count", "sent_notice_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateCouponNoticeClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.notice_lead_days = bad as never;
      expect(validateCouponNoticeClaim(c).ok).toBe(false);
    }
    for (const key of ["repeat_interval_days"] as const) {
      for (const bad of [-1, 31, 2.5, "7", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateCouponNoticeClaim(c).ok).toBe(false);
      }
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateCouponNoticeClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateCouponNoticeClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateCouponNoticeClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateCouponNoticeClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "notice";
    expect(validateCouponNoticeClaim(e).ok).toBe(false);
  });

  it("settings grey-lock, active grey and empty notice rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateCouponNoticeClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "notice-settings";
    expect(validateCouponNoticeClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "expired-notice";
    expect(validateCouponNoticeClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateCouponNoticeClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "coupon_count", "notice_count", "pending_notice_count",
      "sent_notice_count", "notice_lead_days",
      "repeat_interval_days", "max_notice_count",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateCouponNoticeClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable", "requires_checkout",
      "stacking_forbidden", "transfer_forbidden",
      "expiry_notice_required", "notice_before_expiry",
      "expired_not_redeemable",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateCouponNoticeClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateCouponNoticeClaim(d).ok).toBe(false);
    }
    for (const key of [
      "notice_open", "notice_sent", "external_notice_sent",
      "email_notice_sent", "sms_notice_sent", "push_notice_sent",
      "coupon_issued", "coupon_claimed",
      "coupon_redeemed", "coupon_expired", "auto_extend",
      "transferable", "stackable",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateCouponNoticeClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateCouponNoticeClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateCouponNoticeClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateCouponNoticeClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateCouponNoticeClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.coupon_count;
    expect(validateCouponNoticeClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateCouponNoticeClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in sent_notice_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateCouponNoticeClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_notice_count"] = 0;
    expect(validateCouponNoticeClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["coupon\u200b_count"] = 0;
    expect(validateCouponNoticeClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｃoupon_count"] = 0;
    expect(validateCouponNoticeClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateCouponNoticeClaim(g).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateCouponNoticeClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "过期了";
    expect(validateCouponNoticeClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateCouponNoticeClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateCouponNoticeClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateCouponNoticeClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateCouponNoticeClaim(c).ok).toBe(true);
    expect(couponNoticeLayout(c)).toEqual([]);
    expect(couponNoticeSummary(c)).toBe("");
    expect(couponNoticeLayout(null)).toEqual([]);
    expect(couponNoticeSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitCouponNotice({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitCouponNotice({ couponCount: 1 }).ok).toBe(false);
    expect(planCockpitCouponNotice({ noticeLeadDays: 7 }).ok).toBe(false);
    expect(planCockpitCouponNotice({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitCouponNotice(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitCouponNotice(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitCouponNotice({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });
});
