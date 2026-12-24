import { describe, expect, it } from "vitest";
import {
  SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LABELS_ZH,
  SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_SECTION_IDS,
  currentShorternShareShareShareSubscriptionClaim,
  shorternShareShareShareSubscriptionLayout,
  shorternShareShareShareSubscriptionSummary,
  planCockpitShorternShareShareShareSubscription,
  validateShorternShareShareShareSubscriptionClaim,
} from "../../src/lib/cockpit-shortern-share-share-share-subscription-core";

const clone = () => structuredClone(currentShorternShareShareShareSubscriptionClaim()) as any;
const bad = (mut: (c: any) => void) => {
  const c = clone(); mut(c);
  expect(validateShorternShareShareShareSubscriptionClaim(c).ok).toBe(false);
};

describe("cockpit-shortern-share-share-share-subscription-core", () => {
  it("current guest claim valid, layout and summary", () => {
    const c = currentShorternShareShareShareSubscriptionClaim();
    expect(validateShorternShareShareShareSubscriptionClaim(c)).toEqual({
      ok: true, facade_ready: false, defects: [],
    });
    expect(shorternShareShareShareSubscriptionLayout(c)).toHaveLength(4);
    expect(shorternShareShareShareSubscriptionSummary(c)).toContain("无三级转分享可缩短");
    expect(shorternShareShareShareSubscriptionSummary(c)).toContain("缩短须手动确认·第三被分享方须重新同意·第三被分享方身份须验证");
    expect(shorternShareShareShareSubscriptionSummary(c)).toContain("须提前通知第三被分享方");
    expect(shorternShareShareShareSubscriptionSummary(c)).toContain("不重复扣费·缩短总额度不增加");
    expect(shorternShareShareShareSubscriptionSummary(c)).toContain("原持有人保留访问·缩短历史保留");
    expect(shorternShareShareShareSubscriptionSummary(c)).toContain("缩短须设新到期·共享范围不扩大·不自动缩短·不静默缩短");
    expect(shorternShareShareShareSubscriptionSummary(c)).toContain("须原持有人重新同意·须通知第一与第二被分享方且其访问保留");
    expect(shorternShareShareShareSubscriptionSummary(c)).toContain("层级受限·不许无限链式·下游不许部分保留");
    expect(shorternShareShareShareSubscriptionSummary(c)).toContain("新到期须早于原到期·缩短须提前通知后生效·不借缩短缩短到期");
    expect(c.facade_ready).toBe(false);
    expect(c.accepted).toBe(false);
    expect(c.purchasable).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks plans only, confirm/records stay locked", () => {
    const c = planCockpitShorternShareShareShareSubscription({ signedIn: true, columns: 2 });
    expect(validateShorternShareShareShareSubscriptionClaim(c).ok).toBe(true);
    expect(c.sections.map((s) => s.locked)).toEqual([false, false, true, true]);
    expect(shorternShareShareShareSubscriptionLayout(c)).toHaveLength(2);
    expect(shorternShareShareShareSubscriptionSummary(c)).toContain("已登录");
  });

  it("boundaries: columns, badge, min cohort, recovery", () => {
    bad((c) => { c.columns = 0; });
    bad((c) => { c.columns = 5; });
    bad((c) => { c.min_cohort_size = 4; });
    bad((c) => { c.min_cohort_size = 1001; });
    bad((c) => { c.recovery_window_days = 29; });
    const ok = planCockpitShorternShareShareShareSubscription({ minCohortSize: 5, columns: 4 });
    expect(validateShorternShareShareShareSubscriptionClaim(ok).ok).toBe(true);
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
    bad((c) => { c.auto_shortern = true; });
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
    bad((c) => { c.shortern_share_share_share_subscription_opened = true; });
    bad((c) => { c.shortern_share_share_share_available = true; });
    bad((c) => { c.confirm_available = true; });
    bad((c) => { c.data_retained_on_shortern_share_share_share = false; });
    bad((c) => { c.delete_on_shortern_share_share_share = true; });
    bad((c) => { c.shortern_share_share_share_notice_required = false; });
    bad((c) => { c.immediate_charge = true; });
    bad((c) => { c.immediate_termination = true; });
    bad((c) => { c.shortern_share_share_share_manual_confirm_required = false; });
    bad((c) => { c.shortern_share_share_share_fresh_consent_required = false; });
    bad((c) => { c.auto_shortern_share_share_share_enabled = true; });
    bad((c) => { c.shortern_share_share_share_no_penalty_required = false; });
    bad((c) => { c.third_sharee_identity_verification_required = false; });
    bad((c) => { c.silent_shortern_share_share_share_enabled = true; });
    bad((c) => { c.third_sharee_shortern_notice_required = false; });
    bad((c) => { c.source_data_retained_on_shortern_share_share_share = false; });
    bad((c) => { c.duplicate_charge_on_shortern_share_share_share = true; });
    bad((c) => { c.shortern_share_share_share_total_not_increased_required = false; });
    bad((c) => { c.owner_retains_access_required = false; });
    bad((c) => { c.shortern_share_share_share_history_retained_required = false; });
    bad((c) => { c.shortern_share_share_share_scope_not_expanded_required = false; });
    bad((c) => { c.shortern_share_share_share_new_expiry_required = false; });
    bad((c) => { c.third_sharee_fresh_consent_required = false; });
    bad((c) => { c.first_sharee_notice_required = false; });
    bad((c) => { c.first_sharee_access_retained_required = false; });
    bad((c) => { c.shortern_share_share_share_cascade_required = false; });
    bad((c) => { c.second_sharee_notice_required = false; });
    bad((c) => { c.second_sharee_access_retained_required = false; });
    bad((c) => { c.original_owner_fresh_consent_required = false; });
    bad((c) => { c.shortern_share_share_share_depth_limited_required = false; });
    bad((c) => { c.downstream_partial_retained_enabled = true; });
    bad((c) => { c.shortern_share_share_share_unlimited_chain_enabled = true; });
    bad((c) => { c.shortern_share_share_share_earlier_expiry_required = false; });
    bad((c) => { c.shortern_share_share_share_effective_after_notice_required = false; });
    bad((c) => { c.lengthen_expiry_on_shortern_opened = true; });
    bad((c) => { c.shortern_share_share_share_not_exceed_original_expiry_required = false; });
    bad((c) => { c.shortern_share_share_share_all_scope_required = false; });
    bad((c) => { c.reshare_opened = true; });
    bad((c) => { c.payment_method_required_for_shortern_share_share_share = true; });
    bad((c) => { c.paused_subscription_count = 1; });
    bad((c) => { c.published_category_count = 1; c.category_count = 1; });
    bad((c) => { c.report_count = 1; });
    bad((c) => { c.partner_count = 1; });
    bad((c) => { c.subscriber_count = 1; });
    bad((c) => { c.subscription_count = 1; });
    bad((c) => { c.active_subscription_count = 1; });
    bad((c) => { c.expired_subscription_count = 1; });
    bad((c) => { c.shortern_share_share_share_pending_subscription_count = 1; });
    bad((c) => { c.shortern_share_share_share_notice_days = 7; });
    bad((c) => { c.shortern_share_share_share_remaining_days = 7; });
    bad((c) => { c.shortern_share_share_share_notice_days = 91; });
    bad((c) => { c.shortern_share_share_share_notice_days = "7"; });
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
    expect(validateShorternShareShareShareSubscriptionClaim(c).ok).toBe(false);
    bad((c2) => { c2.sections[0]["badge_coun\u0442"] = 0; });
  });

  it("section order, labels, badge sum, overview visible, confirm/records locked", () => {
    expect(SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_SECTION_IDS).toEqual([
      "shortern-share-share-share-overview", "shortern-share-share-share-guide",
      "shortern-share-share-share-confirm", "shortern-share-share-share-records",
    ]);
    expect(SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LABELS_ZH["shortern-share-share-share-confirm"]).toBe("确认三级转分享缩短");
    bad((c) => { c.sections.reverse(); });
    bad((c) => { c.sections[0].label_zh = "总览"; });
    bad((c) => { c.sections[0].locked = true; });
    bad((c) => { c.sections[2].locked = false; });
    bad((c) => { c.sections[3].locked = false; });
    bad((c) => { c.total_badge = 1; });
    bad((c) => { c.sections.pop(); });
  });

  it("guest cannot claim active locked section; non-object fail-closed; disabled empty", () => {
    bad((c) => { c.active_section = "shortern-share-share-share-confirm"; });
    bad((c) => { c.active_section = "unknown"; });
    for (const v of [null, undefined, 42, "x", []]) {
      expect(validateShorternShareShareShareSubscriptionClaim(v).ok).toBe(false);
    }
    const off = planCockpitShorternShareShareShareSubscription({ reducedMotion: true });
    expect(shorternShareShareShareSubscriptionLayout(off)).toEqual([]);
    expect(shorternShareShareShareSubscriptionSummary(off)).toBe("");
  });

  it("plan opts strict, homoglyph plan key rejected", () => {
    expect(() => planCockpitShorternShareShareShareSubscription({ columns: 9 } as any)).toThrow();
    expect(() => planCockpitShorternShareShareShareSubscription({ minCohortSize: 1 } as any)).toThrow();
    expect(() => planCockpitShorternShareShareShareSubscription({ signedIn: "yes" } as any)).toThrow();
    expect(() => planCockpitShorternShareShareShareSubscription({ ["signed\u200bIn"]: true } as any)).toThrow();
    expect(validateShorternShareShareShareSubscriptionClaim(planCockpitShorternShareShareShareSubscription()).ok).toBe(true);
  });
});
