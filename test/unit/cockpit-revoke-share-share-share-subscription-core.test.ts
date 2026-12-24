import { describe, expect, it } from "vitest";
import {
  REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LABELS_ZH,
  REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_SECTION_IDS,
  currentRevokeShareShareShareSubscriptionClaim,
  revokeShareShareShareSubscriptionLayout,
  revokeShareShareShareSubscriptionSummary,
  planCockpitRevokeShareShareShareSubscription,
  validateRevokeShareShareShareSubscriptionClaim,
} from "../../src/lib/cockpit-revoke-share-share-share-subscription-core";

const clone = () => structuredClone(currentRevokeShareShareShareSubscriptionClaim()) as any;
const bad = (mut: (c: any) => void) => {
  const c = clone(); mut(c);
  expect(validateRevokeShareShareShareSubscriptionClaim(c).ok).toBe(false);
};

describe("cockpit-revoke-share-share-share-subscription-core", () => {
  it("current guest claim valid, layout and summary", () => {
    const c = currentRevokeShareShareShareSubscriptionClaim();
    expect(validateRevokeShareShareShareSubscriptionClaim(c)).toEqual({
      ok: true, facade_ready: false, defects: [],
    });
    expect(revokeShareShareShareSubscriptionLayout(c)).toHaveLength(4);
    expect(revokeShareShareShareSubscriptionSummary(c)).toContain("无三级转分享可撤销");
    expect(revokeShareShareShareSubscriptionSummary(c)).toContain("撤销立即生效移除第三被分享方访问");
    expect(revokeShareShareShareSubscriptionSummary(c)).toContain("须通知第一、第二与第三被分享方·不罚");
    expect(revokeShareShareShareSubscriptionSummary(c)).toContain("不重复扣费·撤销总额度不增加");
    expect(revokeShareShareShareSubscriptionSummary(c)).toContain("层级受限·不许无限链式·不暗黑阻拦·不延迟生效");
    expect(revokeShareShareShareSubscriptionSummary(c)).toContain("原持有人保留访问·撤销历史保留·全部转共享范围与下游链一并撤销·到期前随时可撤销·原持有人保留撤销三级转分享权·第一与第二被分享方自身访问保留·下游链一并切断·不许下游部分保留");
    expect(c.facade_ready).toBe(false);
    expect(c.accepted).toBe(false);
    expect(c.purchasable).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks plans only, confirm/records stay locked", () => {
    const c = planCockpitRevokeShareShareShareSubscription({ signedIn: true, columns: 2 });
    expect(validateRevokeShareShareShareSubscriptionClaim(c).ok).toBe(true);
    expect(c.sections.map((s) => s.locked)).toEqual([false, false, true, true]);
    expect(revokeShareShareShareSubscriptionLayout(c)).toHaveLength(2);
    expect(revokeShareShareShareSubscriptionSummary(c)).toContain("已登录");
  });

  it("boundaries: columns, badge, min cohort, recovery", () => {
    bad((c) => { c.columns = 0; });
    bad((c) => { c.columns = 5; });
    bad((c) => { c.min_cohort_size = 4; });
    bad((c) => { c.min_cohort_size = 1001; });
    bad((c) => { c.recovery_window_days = 29; });
    const ok = planCockpitRevokeShareShareShareSubscription({ minCohortSize: 5, columns: 4 });
    expect(validateRevokeShareShareShareSubscriptionClaim(ok).ok).toBe(true);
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
    bad((c) => { c.revoke_share_share_share_subscription_opened = true; });
    bad((c) => { c.revoke_share_share_share_available = true; });
    bad((c) => { c.confirm_available = true; });
    bad((c) => { c.data_retained_on_revoke_share_share_share = false; });
    bad((c) => { c.delete_on_revoke_share_share_share = true; });
    bad((c) => { c.revoke_share_share_share_notice_required = false; });
    bad((c) => { c.immediate_charge = true; });
    bad((c) => { c.immediate_termination = true; });
    bad((c) => { c.revoke_share_share_share_immediate_effect_required = false; });
    bad((c) => { c.revoke_share_share_share_requires_manual_confirm = false; });
    bad((c) => { c.auto_revoke_share_share_share_enabled = true; });
    bad((c) => { c.revoke_share_share_share_no_penalty_required = false; });
    bad((c) => { c.third_sharee_access_removed_required = false; });
    bad((c) => { c.silent_revoke_share_share_share_enabled = true; });
    bad((c) => { c.third_sharee_notice_required = false; });
    bad((c) => { c.source_data_retained_on_revoke_share_share_share = false; });
    bad((c) => { c.duplicate_charge_on_revoke_share_share_share = true; });
    bad((c) => { c.revoke_share_share_share_total_not_increased_required = false; });
    bad((c) => { c.owner_retains_access_required = false; });
    bad((c) => { c.revoke_share_share_share_history_retained_required = false; });
    bad((c) => { c.revoke_share_share_share_all_scope_required = false; });
    bad((c) => { c.revoke_before_expiry_allowed_required = false; });
    bad((c) => { c.reshare_opened = true; });
    bad((c) => { c.original_owner_revoke_share_share_share_required = false; });
    bad((c) => { c.first_sharee_notice_required = false; });
    bad((c) => { c.first_sharee_access_retained_required = false; });
    bad((c) => { c.second_sharee_notice_required = false; });
    bad((c) => { c.second_sharee_access_retained_required = false; });
    bad((c) => { c.downstream_chain_cut_required = false; });
    bad((c) => { c.downstream_partial_retained_enabled = true; });
    bad((c) => { c.revoke_share_share_share_cascade_required = false; });
    bad((c) => { c.revoke_share_share_share_depth_limited_required = false; });
    bad((c) => { c.revoke_share_share_share_no_dark_pattern_required = false; });
    bad((c) => { c.revoke_share_share_share_unlimited_chain_enabled = true; });
    bad((c) => { c.delayed_revoke_share_share_share_enabled = true; });
    bad((c) => { c.third_sharee_access_removed_required = false; });
    bad((c) => { c.third_sharee_notice_required = false; });
    bad((c) => { c.payment_method_required_for_revoke_share_share_share = true; });
    bad((c) => { c.paused_subscription_count = 1; });
    bad((c) => { c.published_category_count = 1; c.category_count = 1; });
    bad((c) => { c.report_count = 1; });
    bad((c) => { c.partner_count = 1; });
    bad((c) => { c.subscriber_count = 1; });
    bad((c) => { c.subscription_count = 1; });
    bad((c) => { c.active_subscription_count = 1; });
    bad((c) => { c.expired_subscription_count = 1; });
    bad((c) => { c.revoke_share_share_share_pending_subscription_count = 1; });
    bad((c) => { c.revoke_share_share_share_notice_days = 7; });
    bad((c) => { c.revoke_share_share_share_remaining_days = 7; });
    bad((c) => { c.revoke_share_share_share_notice_days = 91; });
    bad((c) => { c.revoke_share_share_share_notice_days = "7"; });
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
    expect(validateRevokeShareShareShareSubscriptionClaim(c).ok).toBe(false);
    bad((c2) => { c2.sections[0]["badge_coun\u0442"] = 0; });
  });

  it("section order, labels, badge sum, overview visible, confirm/records locked", () => {
    expect(REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_SECTION_IDS).toEqual([
      "revoke-share-share-share-overview", "revoke-share-share-share-guide",
      "revoke-share-share-share-confirm", "revoke-share-share-share-records",
    ]);
    expect(REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LABELS_ZH["revoke-share-share-share-confirm"]).toBe("确认撤销三级转分享");
    bad((c) => { c.sections.reverse(); });
    bad((c) => { c.sections[0].label_zh = "总览"; });
    bad((c) => { c.sections[0].locked = true; });
    bad((c) => { c.sections[2].locked = false; });
    bad((c) => { c.sections[3].locked = false; });
    bad((c) => { c.total_badge = 1; });
    bad((c) => { c.sections.pop(); });
  });

  it("guest cannot claim active locked section; non-object fail-closed; disabled empty", () => {
    bad((c) => { c.active_section = "revoke-share-share-share-confirm"; });
    bad((c) => { c.active_section = "unknown"; });
    for (const v of [null, undefined, 42, "x", []]) {
      expect(validateRevokeShareShareShareSubscriptionClaim(v).ok).toBe(false);
    }
    const off = planCockpitRevokeShareShareShareSubscription({ reducedMotion: true });
    expect(revokeShareShareShareSubscriptionLayout(off)).toEqual([]);
    expect(revokeShareShareShareSubscriptionSummary(off)).toBe("");
  });

  it("plan opts strict, homoglyph plan key rejected", () => {
    expect(() => planCockpitRevokeShareShareShareSubscription({ columns: 9 } as any)).toThrow();
    expect(() => planCockpitRevokeShareShareShareSubscription({ minCohortSize: 1 } as any)).toThrow();
    expect(() => planCockpitRevokeShareShareShareSubscription({ signedIn: "yes" } as any)).toThrow();
    expect(() => planCockpitRevokeShareShareShareSubscription({ ["signed\u200bIn"]: true } as any)).toThrow();
    expect(validateRevokeShareShareShareSubscriptionClaim(planCockpitRevokeShareShareShareSubscription()).ok).toBe(true);
  });
});
