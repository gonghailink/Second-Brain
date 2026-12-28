import { describe, expect, it } from "vitest";
import {
  SHARE_SUBSCRIPTION_LABELS_ZH,
  SHARE_SUBSCRIPTION_SECTION_IDS,
  currentShareSubscriptionClaim,
  shareSubscriptionLayout,
  shareSubscriptionSummary,
  planCockpitShareSubscription,
  validateShareSubscriptionClaim,
} from "../../src/lib/cockpit-share-subscription-core";

const clone = () => structuredClone(currentShareSubscriptionClaim()) as any;
const bad = (mut: (c: any) => void) => {
  const c = clone(); mut(c);
  expect(validateShareSubscriptionClaim(c).ok).toBe(false);
};

describe("cockpit-share-subscription-core", () => {
  it("current guest claim valid, layout and summary", () => {
    const c = currentShareSubscriptionClaim();
    expect(validateShareSubscriptionClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(shareSubscriptionLayout(c)).toHaveLength(4);
    expect(shareSubscriptionSummary(c)).toContain("无订阅可分享");
    expect(shareSubscriptionSummary(c)).toContain("不沿用旧同意");
    expect(shareSubscriptionSummary(c)).toContain("被分享方身份须验证");
    expect(shareSubscriptionSummary(c)).toContain("不重复扣费·分享总额度不增加");
    expect(shareSubscriptionSummary(c)).toContain("不转移所有权原持有人保留·分享可撤销须设到期·最小范围·不许转分享");
    expect(c.facade_ready).toBe(false);
    expect(c.accepted).toBe(false);
    expect(c.purchasable).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks plans only, confirm/records stay locked", () => {
    const c = planCockpitShareSubscription({ signedIn: true, columns: 2 });
    expect(validateShareSubscriptionClaim(c).ok).toBe(true);
    expect(c.sections.map((s) => s.locked)).toEqual([false, false, true, true]);
    expect(shareSubscriptionLayout(c)).toHaveLength(2);
    expect(shareSubscriptionSummary(c)).toContain("已登录");
  });

  it("boundaries: columns, badge, min cohort, recovery", () => {
    bad((c) => { c.columns = 0; });
    bad((c) => { c.columns = 5; });
    bad((c) => { c.min_cohort_size = 4; });
    bad((c) => { c.min_cohort_size = 1001; });
    bad((c) => { c.recovery_window_days = 29; });
    const ok = planCockpitShareSubscription({ minCohortSize: 5, columns: 4 });
    expect(validateShareSubscriptionClaim(ok).ok).toBe(true);
  });

  it("impersonated numbers and non-booleans rejected", () => {
    bad((c) => { c.category_count = "3"; });
    bad((c) => { c.report_count = Number.NaN; });
    bad((c) => { c.columns = 1.5; });
    bad((c) => { c.subscriber_count = true; });
    bad((c) => { c.enabled = "true"; });
    bad((c) => { c.industry_data_opened = 0; });
  });

  it("pinned guards: oauth, read scope, raw data, consent, strategist API", () => {
    bad((c) => { c.primary_method = "token"; });
    bad((c) => { c.scope = "mcp:write"; });
    bad((c) => { c.write_scope_enabled = true; });
    bad((c) => { c.credential_in_chat = true; });
    bad((c) => { c.raw_data_sold = true; });
    bad((c) => { c.raw_data_screened = true; });
    bad((c) => { c.admin_sees_raw = true; });
    bad((c) => { c.blanket_consent = true; });
    bad((c) => { c.default_off = false; });
    bad((c) => { c.strategist_api_sold = true; });
    bad((c) => { c.membership_in_payment = false; });
    bad((c) => { c.configurable = false; });
    bad((c) => { c.checkout_open = true; });
    bad((c) => { c.payment_opened = true; });
    bad((c) => { c.auto_renew = true; });
    bad((c) => { c.card_details_in_chat = true; });
    bad((c) => { c.data_source = "real-brain"; });
    bad((c) => { c.judgment = "passed"; });
    bad((c) => { c.selected_tier = "vip"; });
    bad((c) => { c.billing_cycle = "weekly"; });
  });

  it("not opened: zero published/reports/partners/subscribers", () => {
    bad((c) => { c.industry_data_opened = true; });
    bad((c) => { c.report_available = true; });
    bad((c) => { c.subscription_opened = true; });
    bad((c) => { c.share_subscription_opened = true; });
    bad((c) => { c.share_available = true; });
    bad((c) => { c.confirm_available = true; });
    bad((c) => { c.data_retained_on_share = false; });
    bad((c) => { c.delete_on_share = true; });
    bad((c) => { c.share_notice_required = false; });
    bad((c) => { c.immediate_charge = true; });
    bad((c) => { c.immediate_termination = true; });
    bad((c) => { c.share_effective_at_period_end = false; });
    bad((c) => { c.share_requires_manual_confirm = false; });
    bad((c) => { c.auto_share_enabled = true; });
    bad((c) => { c.old_consent_not_reused_on_share = false; });
    bad((c) => { c.sharee_fresh_consent_required = false; });
    bad((c) => { c.silent_share_enabled = true; });
    bad((c) => { c.share_recipient_identity_verification_required = false; });
    bad((c) => { c.source_data_retained_on_share = false; });
    bad((c) => { c.duplicate_charge_on_share = true; });
    bad((c) => { c.share_total_not_increased_required = false; });
    bad((c) => { c.owner_retains_access_required = false; });
    bad((c) => { c.share_revocable_required = false; });
    bad((c) => { c.share_scope_limited_required = false; });
    bad((c) => { c.share_expiry_required = false; });
    bad((c) => { c.reshare_opened = true; });
    bad((c) => { c.payment_method_required_for_share = true; });
    bad((c) => { c.paused_subscription_count = 1; });
    bad((c) => { c.published_category_count = 1; c.category_count = 1; });
    bad((c) => { c.report_count = 1; });
    bad((c) => { c.partner_count = 1; });
    bad((c) => { c.subscriber_count = 1; });
    bad((c) => { c.subscription_count = 1; });
    bad((c) => { c.active_subscription_count = 1; });
    bad((c) => { c.expired_subscription_count = 1; });
    bad((c) => { c.share_pending_subscription_count = 1; });
    bad((c) => { c.share_notice_days = 7; });
    bad((c) => { c.share_remaining_days = 7; });
    bad((c) => { c.share_notice_days = 91; });
    bad((c) => { c.share_notice_days = "7"; });
    bad((c) => { c.published_category_count = 2; c.category_count = 1; });
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    bad((c) => { c.facade_ready = true; });
    bad((c) => { c.accepted = true; });
    bad((c) => { c.purchasable = true; });
    bad((c) => { c.price = 0; });
    bad((c) => { c.price = "0"; });
  });

  it("exact keys: missing/extra/homoglyph/zero-width/fullwidth/symbol", () => {
    bad((c) => { delete c.scope; });
    bad((c) => { c.extra = 1; });
    bad((c) => { c["accep\u0442ed"] = false; });
    bad((c) => { c["accep\u200bted"] = false; });
    bad((c) => { c["ａccepted"] = false; });
    const c = clone(); c[Symbol("x")] = 1;
    expect(validateShareSubscriptionClaim(c).ok).toBe(false);
    bad((c2) => { c2.sections[0]["badge_coun\u0442"] = 0; });
  });

  it("section order, labels, badge sum, overview visible, confirm/records locked", () => {
    expect(SHARE_SUBSCRIPTION_SECTION_IDS).toEqual([
      "share-overview", "share-guide",
      "share-confirm", "share-records",
    ]);
    expect(SHARE_SUBSCRIPTION_LABELS_ZH["share-confirm"]).toBe("确认分享");
    bad((c) => { c.sections.reverse(); });
    bad((c) => { c.sections[0].label_zh = "总览"; });
    bad((c) => { c.sections[0].locked = true; });
    bad((c) => { c.sections[2].locked = false; });
    bad((c) => { c.sections[3].locked = false; });
    bad((c) => { c.total_badge = 1; });
    bad((c) => { c.sections.pop(); });
  });

  it("guest cannot claim active locked section; non-object fail-closed; disabled empty", () => {
    bad((c) => { c.active_section = "share-confirm"; });
    bad((c) => { c.active_section = "unknown"; });
    for (const v of [null, undefined, 42, "x", []]) {
      expect(validateShareSubscriptionClaim(v).ok).toBe(false);
    }
    const off = planCockpitShareSubscription({ reducedMotion: true });
    expect(shareSubscriptionLayout(off)).toEqual([]);
    expect(shareSubscriptionSummary(off)).toBe("");
  });

  it("plan opts strict, homoglyph plan key rejected", () => {
    expect(() => planCockpitShareSubscription({ columns: 9 } as any)).toThrow();
    expect(() => planCockpitShareSubscription({ minCohortSize: 1 } as any)).toThrow();
    expect(() => planCockpitShareSubscription({ signedIn: "yes" } as any)).toThrow();
    expect(() => planCockpitShareSubscription({ ["signed\u200bIn"]: true } as any)).toThrow();
    expect(validateShareSubscriptionClaim(planCockpitShareSubscription()).ok).toBe(true);
  });
});
