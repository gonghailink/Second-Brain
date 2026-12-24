import { describe, expect, it } from "vitest";
import {
  EXPIRE_SHARE_SHARE_SHARE_SUBSCRIPTION_LABELS_ZH,
  EXPIRE_SHARE_SHARE_SHARE_SUBSCRIPTION_SECTION_IDS,
  currentExpireShareShareShareSubscriptionClaim,
  expireShareShareShareSubscriptionLayout,
  expireShareShareShareSubscriptionSummary,
  planCockpitExpireShareShareShareSubscription,
  validateExpireShareShareShareSubscriptionClaim,
} from "../../src/lib/cockpit-expire-share-share-share-subscription-core";

const clone = () => structuredClone(currentExpireShareShareShareSubscriptionClaim()) as any;
const bad = (mut: (c: any) => void) => {
  const c = clone(); mut(c);
  expect(validateExpireShareShareShareSubscriptionClaim(c).ok).toBe(false);
};

describe("cockpit-expire-share-share-share-subscription-core", () => {
  it("current guest claim valid, layout and summary", () => {
    const c = currentExpireShareShareShareSubscriptionClaim();
    expect(validateExpireShareShareShareSubscriptionClaim(c)).toEqual({
      ok: true, facade_ready: false, defects: [],
    });
    expect(expireShareShareShareSubscriptionLayout(c)).toHaveLength(4);
    expect(expireShareShareShareSubscriptionSummary(c)).toContain("无三级转分享可到期");
    expect(expireShareShareShareSubscriptionSummary(c)).toContain("到期自动失效移除第三被分享方访问");
    expect(expireShareShareShareSubscriptionSummary(c)).toContain("须提前通知第一、第二与第三被分享方");
    expect(expireShareShareShareSubscriptionSummary(c)).toContain("不重复扣费·到期总额度不增加");
    expect(expireShareShareShareSubscriptionSummary(c)).toContain("原持有人保留访问·到期历史保留·全部转共享范围与下游链一并到期·三级转分享须设到期且不得延长原到期·第一与第二被分享方自身访问保留·须通知第一、第二与第三被分享方·不许再转分享·层级受限不许无限链·下游不许部分保留·第三被分享方须提前通知");
    expect(c.facade_ready).toBe(false);
    expect(c.accepted).toBe(false);
    expect(c.purchasable).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks plans only, confirm/records stay locked", () => {
    const c = planCockpitExpireShareShareShareSubscription({ signedIn: true, columns: 2 });
    expect(validateExpireShareShareShareSubscriptionClaim(c).ok).toBe(true);
    expect(c.sections.map((s) => s.locked)).toEqual([false, false, true, true]);
    expect(expireShareShareShareSubscriptionLayout(c)).toHaveLength(2);
    expect(expireShareShareShareSubscriptionSummary(c)).toContain("已登录");
  });

  it("boundaries: columns, badge, min cohort, recovery", () => {
    bad((c) => { c.columns = 0; });
    bad((c) => { c.columns = 5; });
    bad((c) => { c.min_cohort_size = 4; });
    bad((c) => { c.min_cohort_size = 1001; });
    bad((c) => { c.recovery_window_days = 29; });
    const ok = planCockpitExpireShareShareShareSubscription({ minCohortSize: 5, columns: 4 });
    expect(validateExpireShareShareShareSubscriptionClaim(ok).ok).toBe(true);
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
    bad((c) => { c.expire_share_share_share_subscription_opened = true; });
    bad((c) => { c.expire_share_share_share_available = true; });
    bad((c) => { c.confirm_available = true; });
    bad((c) => { c.data_retained_on_expire_share_share_share = false; });
    bad((c) => { c.delete_on_expire_share_share_share = true; });
    bad((c) => { c.expire_share_share_share_notice_required = false; });
    bad((c) => { c.immediate_charge = true; });
    bad((c) => { c.immediate_termination = true; });
    bad((c) => { c.expire_share_share_share_auto_expire_at_expiry_required = false; });
    bad((c) => { c.expire_share_share_share_renewal_manual_confirm_required = false; });
    bad((c) => { c.auto_renew_share_share_share_enabled = true; });
    bad((c) => { c.expire_share_share_share_no_penalty_required = false; });
    bad((c) => { c.third_sharee_access_removed_on_expire_required = false; });
    bad((c) => { c.silent_renew_share_share_share_enabled = true; });
    bad((c) => { c.second_sharee_expire_notice_required = false; });
    bad((c) => { c.first_sharee_notice_required = false; });
    bad((c) => { c.first_sharee_access_retained_required = false; });
    bad((c) => { c.second_sharee_access_retained_required = false; });
    bad((c) => { c.third_sharee_expire_notice_required = false; });
    bad((c) => { c.expire_share_share_share_depth_limited_required = false; });
    bad((c) => { c.downstream_partial_retained_enabled = true; });
    bad((c) => { c.expire_share_share_share_cascade_required = false; });
    bad((c) => { c.expire_share_share_share_not_extend_original_expiry_required = false; });
    bad((c) => { c.source_data_retained_on_expire_share_share_share = false; });
    bad((c) => { c.duplicate_charge_on_expire_share_share_share = true; });
    bad((c) => { c.expire_share_share_share_total_not_increased_required = false; });
    bad((c) => { c.owner_retains_access_required = false; });
    bad((c) => { c.expire_share_share_share_history_retained_required = false; });
    bad((c) => { c.expire_share_share_share_all_scope_required = false; });
    bad((c) => { c.expire_share_share_share_expiry_set_required = false; });
    bad((c) => { c.reshare_opened = true; });
    bad((c) => { c.payment_method_required_for_expire_share_share_share = true; });
    bad((c) => { c.paused_subscription_count = 1; });
    bad((c) => { c.published_category_count = 1; c.category_count = 1; });
    bad((c) => { c.report_count = 1; });
    bad((c) => { c.partner_count = 1; });
    bad((c) => { c.subscriber_count = 1; });
    bad((c) => { c.subscription_count = 1; });
    bad((c) => { c.active_subscription_count = 1; });
    bad((c) => { c.expired_subscription_count = 1; });
    bad((c) => { c.expire_share_share_share_pending_subscription_count = 1; });
    bad((c) => { c.expire_share_share_share_notice_days = 7; });
    bad((c) => { c.expire_share_share_share_remaining_days = 7; });
    bad((c) => { c.expire_share_share_share_notice_days = 91; });
    bad((c) => { c.expire_share_share_share_notice_days = "7"; });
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
    expect(validateExpireShareShareShareSubscriptionClaim(c).ok).toBe(false);
    bad((c2) => { c2.sections[0]["badge_coun\u0442"] = 0; });
  });

  it("section order, labels, badge sum, overview visible, confirm/records locked", () => {
    expect(EXPIRE_SHARE_SHARE_SHARE_SUBSCRIPTION_SECTION_IDS).toEqual([
      "expire-share-share-share-overview", "expire-share-share-share-guide",
      "expire-share-share-share-confirm", "expire-share-share-share-records",
    ]);
    expect(EXPIRE_SHARE_SHARE_SHARE_SUBSCRIPTION_LABELS_ZH["expire-share-share-share-confirm"]).toBe("确认三级转分享到期");
    bad((c) => { c.sections.reverse(); });
    bad((c) => { c.sections[0].label_zh = "总览"; });
    bad((c) => { c.sections[0].locked = true; });
    bad((c) => { c.sections[2].locked = false; });
    bad((c) => { c.sections[3].locked = false; });
    bad((c) => { c.total_badge = 1; });
    bad((c) => { c.sections.pop(); });
  });

  it("guest cannot claim active locked section; non-object fail-closed; disabled empty", () => {
    bad((c) => { c.active_section = "expire-share-share-share-confirm"; });
    bad((c) => { c.active_section = "unknown"; });
    for (const v of [null, undefined, 42, "x", []]) {
      expect(validateExpireShareShareShareSubscriptionClaim(v).ok).toBe(false);
    }
    const off = planCockpitExpireShareShareShareSubscription({ reducedMotion: true });
    expect(expireShareShareShareSubscriptionLayout(off)).toEqual([]);
    expect(expireShareShareShareSubscriptionSummary(off)).toBe("");
  });

  it("plan opts strict, homoglyph plan key rejected", () => {
    expect(() => planCockpitExpireShareShareShareSubscription({ columns: 9 } as any)).toThrow();
    expect(() => planCockpitExpireShareShareShareSubscription({ minCohortSize: 1 } as any)).toThrow();
    expect(() => planCockpitExpireShareShareShareSubscription({ signedIn: "yes" } as any)).toThrow();
    expect(() => planCockpitExpireShareShareShareSubscription({ ["signed\u200bIn"]: true } as any)).toThrow();
    expect(validateExpireShareShareShareSubscriptionClaim(planCockpitExpireShareShareShareSubscription()).ok).toBe(true);
  });
});
