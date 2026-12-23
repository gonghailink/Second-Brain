// Big-factory price reference anchors (掌舵人 2026-12-23: 每个
// 国家的消费水平不一样, 还要参考大厂的价格来定; 我们的价格要
// 有竞争力的; 价格根据发达国家水平和大厂价格设定有竞争力的
// 价格). Mechanism only: candidate reference bands by comparable
// category (AI subscription / cloud storage / brain notes / team
// chat) anchor our developed-country bands (medium 20-30,
// advanced 50-60) so launch pricing sits at or below the
// comparable stack while capacity feels more generous. Reference
// bands are NOT verified current prices and NOT our final price:
// every entry needs a first-hand check before pricing, price
// stays null, nothing purchasable until 掌舵人 opens payment.
import { DEVELOPED_ANCHOR_BAND_USD_MONTHLY, ADVANCED_ANCHOR_BAND_USD_MONTHLY } from "./price-anchor-core";

export const BIG_FACTORY_REFERENCE_CATEGORIES = [
  { category: "ai_subscription", label_zh: "大厂AI订阅", candidate_band_usd_monthly: { low: 20, high: 25 }, note_zh: "主流AI助手个人档参考锚" },
  { category: "cloud_storage", label_zh: "大厂云储存", candidate_band_usd_monthly: { low: 10, high: 12 }, note_zh: "大容量云盘个人档参考锚, 我们1G/10G显大方" },
  { category: "brain_notes", label_zh: "大厂笔记大脑", candidate_band_usd_monthly: { low: 10, high: 15 }, note_zh: "笔记/知识库付费档参考锚" },
  { category: "team_chat", label_zh: "大厂团队群聊", candidate_band_usd_monthly: { low: 7, high: 13 }, note_zh: "团队协作群聊按人档参考锚" },
] as const;

// Comparable stack a medium user would otherwise pay separately:
// AI subscription + storage + notes + chat. Our medium anchor
// must sit at or below it while feeling more generous.
export function comparableStackBand() {
  let low = 0, high = 0;
  for (const c of BIG_FACTORY_REFERENCE_CATEGORIES) {
    low += c.candidate_band_usd_monthly.low;
    high += c.candidate_band_usd_monthly.high;
  }
  return { low, high };
}

export function planBigFactoryPriceReference() {
  return {
    ok: true as const,
    state: "price_pending" as const,
    currency: "USD" as const,
    references: BIG_FACTORY_REFERENCE_CATEGORIES.map((c) => ({
      category: c.category, label_zh: c.label_zh,
      candidate_band_usd_monthly: { ...c.candidate_band_usd_monthly },
      note_zh: c.note_zh,
      verification_status: "needs_first_hand_check" as const,
    })),
    comparable_stack_band_usd_monthly: comparableStackBand(),
    our_anchor_band_usd_monthly: { ...DEVELOPED_ANCHOR_BAND_USD_MONTHLY },
    our_advanced_anchor_band_usd_monthly: { ...ADVANCED_ANCHOR_BAND_USD_MONTHLY },
    competitive_rule: "at_or_below_comparable_stack_more_generous" as const,
    reference_is_final_price: false,
    verification_required_before_pricing: true,
    region_basis: "billing_country" as const,
    ip_alone_sufficient: false,
    price: null,
    purchasable: false,
  };
}

export function evaluateAgainstBigFactory(input: { candidate_usd_monthly: number }) {
  const v = input?.candidate_usd_monthly;
  if (typeof v !== "number" || !Number.isFinite(v) || v <= 0)
    throw new Error("bad_big_factory_candidate");
  const stack = comparableStackBand();
  return {
    ok: true as const,
    candidate_usd_monthly: v,
    comparable_stack_band_usd_monthly: stack,
    competitive: v <= stack.high,
    reason: v <= stack.high
      ? "at_or_below_comparable_stack"
      : "above_comparable_stack_not_competitive",
    verification_required_before_pricing: true,
    price: null,
    purchasable: false,
  };
}
