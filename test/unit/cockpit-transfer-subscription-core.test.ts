import { describe, expect, it } from "vitest";
import {
  TRANSFER_SUBSCRIPTION_LABELS_ZH,
  TRANSFER_SUBSCRIPTION_SECTION_IDS,
  currentTransferSubscriptionClaim,
  transferSubscriptionLayout,
  transferSubscriptionSummary,
  planCockpitTransferSubscription,
  validateTransferSubscriptionClaim,
} from "../../src/lib/cockpit-transfer-subscription-core";

const clone = () => structuredClone(currentTransferSubscriptionClaim()) as any;
const bad = (mut: (c: any) => void) => {
  const c = clone(); mut(c);
  expect(validateTransferSubscriptionClaim(c).ok).toBe(false);
};

describe("cockpit-transfer-subscription-core", () => {
  it("current guest claim valid, layout and summary", () => {
    const c = currentTransferSubscriptionClaim();
    expect(validateTransferSubscriptionClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(transferSubscriptionLayout(c)).toHaveLength(4);
    expect(transferSubscriptionSummary(c)).toContain("无订阅可转让");
    expect(transferSubscriptionSummary(c)).toContain("不沿用旧同意");
    expect(transferSubscriptionSummary(c)).toContain("接收方身份须验证");
    expect(transferSubscriptionSummary(c)).toContain("不重复扣费·转让总额度不增加");
    expect(c.facade_ready).toBe(false);
    expect(c.accepted).toBe(false);
    expect(c.purchasable).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks plans only, confirm/records stay locked", () => {
    const c = planCockpitTransferSubscription({ signedIn: true, columns: 2 });
    expect(validateTransferSubscriptionClaim(c).ok).toBe(true);
    expect(c.sections.map((s) => s.locked)).toEqual([false, false, true, true]);
    expect(transferSubscriptionLayout(c)).toHaveLength(2);
    expect(transferSubscriptionSummary(c)).toContain("已登录");
  });

  it("boundaries: columns, badge, min cohort, recovery", () => {
    bad((c) => { c.columns = 0; });
    bad((c) => { c.columns = 5; });
    bad((c) => { c.min_cohort_size = 4; });
    bad((c) => { c.min_cohort_size = 1001; });
    bad((c) => { c.recovery_window_days = 29; });
    const ok = planCockpitTransferSubscription({ minCohortSize: 5, columns: 4 });
    expect(validateTransferSubscriptionClaim(ok).ok).toBe(true);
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
    bad((c) => { c.transfer_subscription_opened = true; });
    bad((c) => { c.transfer_available = true; });
    bad((c) => { c.confirm_available = true; });
    bad((c) => { c.data_retained_on_transfer = false; });
    bad((c) => { c.delete_on_transfer = true; });
    bad((c) => { c.transfer_notice_required = false; });
    bad((c) => { c.immediate_charge = true; });
    bad((c) => { c.immediate_termination = true; });
    bad((c) => { c.transfer_effective_at_period_end = false; });
    bad((c) => { c.transfer_requires_manual_confirm = false; });
    bad((c) => { c.auto_transfer_enabled = true; });
    bad((c) => { c.old_consent_not_reused_on_transfer = false; });
    bad((c) => { c.recipient_fresh_consent_required = false; });
    bad((c) => { c.silent_transfer_enabled = true; });
    bad((c) => { c.transfer_recipient_identity_verification_required = false; });
    bad((c) => { c.source_data_retained_on_transfer = false; });
    bad((c) => { c.duplicate_charge_on_transfer = true; });
    bad((c) => { c.transfer_total_not_increased_required = false; });
    bad((c) => { c.payment_method_required_for_transfer = true; });
    bad((c) => { c.paused_subscription_count = 1; });
    bad((c) => { c.published_category_count = 1; c.category_count = 1; });
    bad((c) => { c.report_count = 1; });
    bad((c) => { c.partner_count = 1; });
    bad((c) => { c.subscriber_count = 1; });
    bad((c) => { c.subscription_count = 1; });
    bad((c) => { c.active_subscription_count = 1; });
    bad((c) => { c.expired_subscription_count = 1; });
    bad((c) => { c.transfer_pending_subscription_count = 1; });
    bad((c) => { c.transfer_notice_days = 7; });
    bad((c) => { c.transfer_remaining_days = 7; });
    bad((c) => { c.transfer_notice_days = 91; });
    bad((c) => { c.transfer_notice_days = "7"; });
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
    expect(validateTransferSubscriptionClaim(c).ok).toBe(false);
    bad((c2) => { c2.sections[0]["badge_coun\u0442"] = 0; });
  });

  it("section order, labels, badge sum, overview visible, confirm/records locked", () => {
    expect(TRANSFER_SUBSCRIPTION_SECTION_IDS).toEqual([
      "transfer-overview", "transfer-guide",
      "transfer-confirm", "transfer-records",
    ]);
    expect(TRANSFER_SUBSCRIPTION_LABELS_ZH["transfer-confirm"]).toBe("确认转让");
    bad((c) => { c.sections.reverse(); });
    bad((c) => { c.sections[0].label_zh = "总览"; });
    bad((c) => { c.sections[0].locked = true; });
    bad((c) => { c.sections[2].locked = false; });
    bad((c) => { c.sections[3].locked = false; });
    bad((c) => { c.total_badge = 1; });
    bad((c) => { c.sections.pop(); });
  });

  it("guest cannot claim active locked section; non-object fail-closed; disabled empty", () => {
    bad((c) => { c.active_section = "transfer-confirm"; });
    bad((c) => { c.active_section = "unknown"; });
    for (const v of [null, undefined, 42, "x", []]) {
      expect(validateTransferSubscriptionClaim(v).ok).toBe(false);
    }
    const off = planCockpitTransferSubscription({ reducedMotion: true });
    expect(transferSubscriptionLayout(off)).toEqual([]);
    expect(transferSubscriptionSummary(off)).toBe("");
  });

  it("plan opts strict, homoglyph plan key rejected", () => {
    expect(() => planCockpitTransferSubscription({ columns: 9 } as any)).toThrow();
    expect(() => planCockpitTransferSubscription({ minCohortSize: 1 } as any)).toThrow();
    expect(() => planCockpitTransferSubscription({ signedIn: "yes" } as any)).toThrow();
    expect(() => planCockpitTransferSubscription({ ["signed\u200bIn"]: true } as any)).toThrow();
    expect(validateTransferSubscriptionClaim(planCockpitTransferSubscription()).ok).toBe(true);
  });
});
