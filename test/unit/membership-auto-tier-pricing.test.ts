import { describe, it, expect } from "vitest";
import { planPricedAutoTier } from "../../src/lib/membership-auto-tier-pricing-core";
import { defaultFlexiblePricing, adminSetPrice } from "../../src/lib/flexible-pricing-core";

function pricedConfig() {
  let c = defaultFlexiblePricing();
  for (const [field, v] of [["tier:entry", 1200], ["tier:medium", 2500], ["tier:advanced", 5500], ["pack:trade", 800]] as const) {
    const r = adminSetPrice(c, { actor_is_admin: true, actor: "admin", field, price_cents: v, at: "2026-12-23T16:30:00+08:00", reason: "test" });
    if (!r.ok) throw new Error(r.reason);
    c = r.config;
  }
  return c;
}

describe("四档自动分档×灵活定价对齐 (price=null未开售)", () => {
  it("注册自动免费档, 报价0, 不需定价配置", () => {
    const r = planPricedAutoTier({ event: "register", userId: "usr-abc123", config: defaultFlexiblePricing() });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tier).toBe("free");
    expect(r.quoted_price_cents).toBe(0);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.sellable).toBe(0);
  });
  it("默认空价: 付费升级被价格未定挡住 fail-closed", () => {
    const r = planPricedAutoTier({
      event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "medium",
      paymentVerified: true, orderRef: "ord-1", config: defaultFlexiblePricing(),
      term: "monthly", region_tier: "developed", data_packs: [], paid_cents: 2500, quote_config_version: 0,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("price_pending_no_upgrade");
  });
  it("已定价且实付=报价+版本一致: 自动升级中级5台", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({
      event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "medium",
      paymentVerified: true, orderRef: "ord-2", config: c,
      term: "monthly", region_tier: "developed", data_packs: ["trade"], paid_cents: 3300, quote_config_version: c.version,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tier).toBe("medium");
    expect(r.iot_device_quota).toBe(5);
    expect(r.quoted_price_cents).toBe(3300);
    expect(r.config_version).toBe(c.version);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("实付不等于报价/版本过期/未核验: 不升级", () => {
    const c = pricedConfig();
    const base = {
      event: "payment_succeeded" as const, userId: "usr-abc123", currentTier: "free", targetTier: "entry",
      paymentVerified: true, config: c, term: "monthly" as const, region_tier: "developed", data_packs: [] as string[],
    };
    expect(planPricedAutoTier({ ...base, paid_cents: 1199, quote_config_version: c.version }).ok).toBe(false);
    expect(planPricedAutoTier({ ...base, paid_cents: 1200, quote_config_version: c.version - 1 }).ok).toBe(false);
    expect(planPricedAutoTier({ ...base, paymentVerified: false, paid_cents: 1200, quote_config_version: c.version }).ok).toBe(false);
  });
  it("入门档数据包至多自选1个, 免费档不带包", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({
      event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry",
      paymentVerified: true, config: c, term: "monthly", region_tier: "developed",
      data_packs: ["trade", "trade2"], paid_cents: 9999, quote_config_version: c.version,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("entry_one_data_source_only");
  });
  it("报价时效与到期月数咬合: 月付报价不能拿12个月到期", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({
      event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "medium",
      paymentVerified: true, config: c, term: "monthly", region_tier: "developed",
      data_packs: [], paid_cents: 2500, quote_config_version: c.version,
      now: "2026-12-23T00:00:00.000Z", termMonths: 12,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("term_months_mismatch_quote");
  });
  it("年付报价自动派生12个月到期, 不靠调用方传月数", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({
      event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "medium",
      paymentVerified: true, config: c, term: "annual", region_tier: "developed",
      data_packs: [], paid_cents: 25000, quote_config_version: c.version,
      now: "2026-12-23T00:00:00.000Z",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.term_months).toBe(12);
    expect(r.new_expires_at).toBe("2027-12-23T00:00:00.000Z");
    expect(r.quoted_price_cents).toBe(25000);
  });
  it("无日期上下文: 月付升级不被半对日期闸误拒, 时效仍外露", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({
      event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "medium",
      paymentVerified: true, config: c, term: "monthly", region_tier: "developed",
      data_packs: [], paid_cents: 2500, quote_config_version: c.version,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.term).toBe("monthly");
    expect(r.term_months).toBe(1);
    expect(r.new_expires_at).toBeNull();
  });
  it("无到期日上下文: 年付续费不误拒, 时效12个月外露", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({
      event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium",
      paymentVerified: true, config: c, term: "annual", region_tier: "developed",
      data_packs: [], paid_cents: 25000, quote_config_version: c.version,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.term).toBe("annual");
    expect(r.term_months).toBe(12);
    expect(r.new_expires_at).toBeNull();
  });
});

describe("定价时效半对日期 fail-closed", () => {
  it("升级只有旧到期无now: 不静默吞日期", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({
      event: "payment_succeeded", userId: "usr-abc123", currentTier: "entry", targetTier: "medium",
      paymentVerified: true, config: c, term: "monthly", region_tier: "developed",
      data_packs: [], paid_cents: 2500, quote_config_version: c.version,
      currentExpiresAt: "2027-06-23T00:00:00.000Z",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("incomplete_upgrade_dates");
  });
  it("续费只有now无旧到期: 不静默吞日期", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({
      event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium",
      paymentVerified: true, config: c, term: "annual", region_tier: "developed",
      data_packs: [], paid_cents: 25000, quote_config_version: c.version,
      now: "2026-12-23T00:00:00.000Z",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("incomplete_renewal_dates");
  });
  it("续费日期齐全: 年付派生到期不缩水", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({
      event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium",
      paymentVerified: true, config: c, term: "annual", region_tier: "developed",
      data_packs: [], paid_cents: 25000, quote_config_version: c.version,
      currentExpiresAt: "2027-01-23T00:00:00.000Z", now: "2026-12-23T00:00:00.000Z",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.new_expires_at).toBe("2028-01-23T00:00:00.000Z");
    expect(r.term_months).toBe(12);
  });
});

describe("定价层非付费事件半对日期 fail-closed", () => {
  it("降档只有now无旧到期: 不静默排期", () => {
    const r = planPricedAutoTier({
      event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "medium",
      config: defaultFlexiblePricing(), now: "2026-12-23T00:00:00.000Z",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("incomplete_downgrade_dates");
  });
  it("到期只有now无旧到期: 不凭半对日期降免费", () => {
    const r = planPricedAutoTier({
      event: "expire", userId: "usr-abc123", currentTier: "medium",
      config: defaultFlexiblePricing(), now: "2026-12-23T00:00:00.000Z",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("incomplete_expire_dates");
  });
  it("注册/退款带时效月数: 不静默吞", () => {
    const reg = planPricedAutoTier({
      event: "register", userId: "usr-abc123", config: defaultFlexiblePricing(), termMonths: 12,
    });
    expect(reg.ok).toBe(false);
    if (!reg.ok) expect(reg.reason).toBe("term_months_not_applicable");
    const ref = planPricedAutoTier({
      event: "refund", userId: "usr-abc123", currentTier: "medium",
      config: defaultFlexiblePricing(), termMonths: 12,
    });
    expect(ref.ok).toBe(false);
    if (!ref.ok) expect(ref.reason).toBe("term_months_not_applicable");
  });
  it("注册带半对日期: 定价层不丢弃静默吞", () => {
    const onlyNow = planPricedAutoTier({
      event: "register", userId: "usr-abc123", config: defaultFlexiblePricing(),
      now: "2026-12-23T00:00:00.000Z",
    });
    expect(onlyNow.ok).toBe(false);
    if (!onlyNow.ok) expect(onlyNow.reason).toBe("unexpected_dates");
    const onlyExpiry = planPricedAutoTier({
      event: "register", userId: "usr-abc123", config: defaultFlexiblePricing(),
      currentExpiresAt: "2027-01-23T00:00:00.000Z",
    });
    expect(onlyExpiry.ok).toBe(false);
    if (!onlyExpiry.ok) expect(onlyExpiry.reason).toBe("unexpected_dates");
  });
  it("退款只有半对日期: 不静默吞, 日期齐全/无日期不误拒", () => {
    const onlyNow = planPricedAutoTier({
      event: "refund", userId: "usr-abc123", currentTier: "medium",
      config: defaultFlexiblePricing(), now: "2026-12-23T00:00:00.000Z",
    });
    expect(onlyNow.ok).toBe(false);
    if (!onlyNow.ok) expect(onlyNow.reason).toBe("incomplete_refund_dates");
    const onlyExpiry = planPricedAutoTier({
      event: "refund", userId: "usr-abc123", currentTier: "medium",
      config: defaultFlexiblePricing(), currentExpiresAt: "2027-01-23T00:00:00.000Z",
    });
    expect(onlyExpiry.ok).toBe(false);
    if (!onlyExpiry.ok) expect(onlyExpiry.reason).toBe("incomplete_refund_dates");
    const dated = planPricedAutoTier({
      event: "refund", userId: "usr-abc123", currentTier: "medium",
      config: defaultFlexiblePricing(),
      currentExpiresAt: "2027-01-23T00:00:00.000Z", now: "2026-12-23T00:00:00.000Z",
    });
    expect(dated.ok).toBe(true);
    const dateless = planPricedAutoTier({
      event: "refund", userId: "usr-abc123", currentTier: "medium",
      config: defaultFlexiblePricing(),
    });
    expect(dateless.ok).toBe(true);
  });
  it("降档日期齐全仍可排期, 无日期降档不误拒", () => {
    const dated = planPricedAutoTier({
      event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "medium",
      config: defaultFlexiblePricing(),
      currentExpiresAt: "2027-01-23T00:00:00.000Z", now: "2026-12-23T00:00:00.000Z",
    });
    expect(dated.ok).toBe(true);
    if (dated.ok) expect(dated.effective_at).toBe("2027-01-23T00:00:00.000Z");
    const dateless = planPricedAutoTier({
      event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "medium",
      config: defaultFlexiblePricing(),
    });
    expect(dateless.ok).toBe(true);
  });
});

describe("定价层 null 日期按缺席处理半对日期 fail-closed", () => {
  it("续费旧到期null只有now: incomplete_renewal_dates不静默吞", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({
      event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium",
      paymentVerified: true, config: c, term: "annual", region_tier: "developed",
      data_packs: [], paid_cents: 25000, quote_config_version: c.version,
      currentExpiresAt: null, now: "2026-12-23T00:00:00.000Z",
    } as never);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("incomplete_renewal_dates");
  });
  it("续费双null等于无日期: 不误拒时效外露", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({
      event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium",
      paymentVerified: true, config: c, term: "annual", region_tier: "developed",
      data_packs: [], paid_cents: 25000, quote_config_version: c.version,
      currentExpiresAt: null, now: null,
    } as never);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.new_expires_at).toBeNull();
  });
  it("升级旧到期null带now: 按无旧到期派生新到期", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({
      event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "medium",
      paymentVerified: true, config: c, term: "monthly", region_tier: "developed",
      data_packs: [], paid_cents: 2500, quote_config_version: c.version,
      currentExpiresAt: null, now: "2026-12-23T00:00:00.000Z",
    } as never);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.new_expires_at).toBe("2027-01-23T00:00:00.000Z");
  });
  it("退款/到期一null一日期: incomplete不静默吞; 注册双null不误拒", () => {
    const ref = planPricedAutoTier({
      event: "refund", userId: "usr-abc123", currentTier: "medium",
      config: defaultFlexiblePricing(),
      currentExpiresAt: null, now: "2026-12-23T00:00:00.000Z",
    } as never);
    expect(ref.ok).toBe(false);
    if (!ref.ok) expect(ref.reason).toBe("incomplete_refund_dates");
    const exp = planPricedAutoTier({
      event: "expire", userId: "usr-abc123", currentTier: "medium",
      config: defaultFlexiblePricing(),
      currentExpiresAt: "2026-12-01T00:00:00.000Z", now: null,
    } as never);
    expect(exp.ok).toBe(false);
    if (!exp.ok) expect(exp.reason).toBe("incomplete_expire_dates");
    const reg = planPricedAutoTier({
      event: "register", userId: "usr-abc123", config: defaultFlexiblePricing(),
      currentExpiresAt: null, now: null,
    } as never);
    expect(reg.ok).toBe(true);
    const down = planPricedAutoTier({
      event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "medium",
      config: defaultFlexiblePricing(), currentExpiresAt: null, now: null,
    } as never);
    expect(down.ok).toBe(true);
  });
});

describe("定价层提醒宽限日期配置透传不写死", () => {
  it("续费带提醒/宽限天数: 按设置派生日期不取默认", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({
      event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium",
      paymentVerified: true, config: c, term: "monthly", region_tier: "developed",
      data_packs: [], paid_cents: 2500, quote_config_version: c.version,
      currentExpiresAt: "2027-01-23T00:00:00.000Z", now: "2026-12-23T00:00:00.000Z",
      reminderDays: 3, graceDays: 14,
    } as never);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.new_expires_at).toBe("2027-02-23T00:00:00.000Z");
    expect(r.expiry_reminder_at).toBe("2027-02-20T00:00:00.000Z");
    expect(r.grace_ends_at).toBe("2027-03-09T00:00:00.000Z");
    expect(r.reminder_days).toBe(3);
    expect(r.grace_days).toBe(14);
  });
  it("升级带非法提醒天数/非付费事件带配置: fail-closed不静默吞", () => {
    const c = pricedConfig();
    const bad = planPricedAutoTier({
      event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "medium",
      paymentVerified: true, config: c, term: "monthly", region_tier: "developed",
      data_packs: [], paid_cents: 2500, quote_config_version: c.version,
      now: "2026-12-23T00:00:00.000Z", reminderDays: 91,
    } as never);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.reason).toBe("invalid_day_config");
    const stray = planPricedAutoTier({
      event: "refund", userId: "usr-abc123", currentTier: "medium",
      config: defaultFlexiblePricing(), graceDays: 7,
    } as never);
    expect(stray.ok).toBe(false);
    if (!stray.ok) expect(stray.reason).toBe("unexpected_day_config");
    const reg = planPricedAutoTier({
      event: "register", userId: "usr-abc123", config: defaultFlexiblePricing(), reminderDays: 7,
    } as never);
    expect(reg.ok).toBe(false);
    if (!reg.ok) expect(reg.reason).toBe("unexpected_day_config");
  });
  it("提醒/宽限null与termMonths null按缺席: 不误拒", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({
      event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium",
      paymentVerified: true, config: c, term: "monthly", region_tier: "developed",
      data_packs: [], paid_cents: 2500, quote_config_version: c.version,
      currentExpiresAt: "2027-01-23T00:00:00.000Z", now: "2026-12-23T00:00:00.000Z",
      reminderDays: null, graceDays: null, termMonths: null,
    } as never);
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.reminder_days).toBe(7); expect(r.grace_days).toBe(7); }
    const reg = planPricedAutoTier({
      event: "register", userId: "usr-abc123", config: defaultFlexiblePricing(),
      termMonths: null, reminderDays: null,
    } as never);
    expect(reg.ok).toBe(true);
  });
});

describe("priced auto tier stray payment verified", () => {
  it("register forwards paymentVerified to the core gate instead of dropping it", () => {
    const r = planPricedAutoTier({ event: "register", userId: "usr-abc123", paymentVerified: true, config: defaultFlexiblePricing() });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("unexpected_payment_verified");
  });
});
