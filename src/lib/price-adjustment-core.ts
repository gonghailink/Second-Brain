// Competitive adjustable pricing (掌舵人 2026-12-23: 每个国家的
// 消费水平不一样, 还要参考大厂的价格来定; 我们的价格要有竞争
// 力的, 一旦用户多了可以调整价格; 用户在我们母舰落地生根,
// 发现离不开我们的时候就是我们升价的时候). Mechanism only:
// launch competitive against big-factory reference prices and
// regional consumption levels, price stays adjustable (never
// hardcoded), and a raise becomes eligible only after users are
// rooted (落地生根) AND scale is reached — never automatic,
// always approval-gated. price stays null, nothing purchasable/sellable (sellable=0)
// until 掌舵人 opens payment and the team sets amounts from data.

export const PRICE_ADJUSTMENT_PHASES = [
  { phase: "launch_competitive", label_zh: "开局竞争力价", note_zh: "参考大厂价格与各国消费水平, 大方容量先吸引用户落地" },
  { phase: "rooted", label_zh: "落地生根", note_zh: "用户在母舰生根, 数据与生态离不开我们" },
  { phase: "raise", label_zh: "升价", note_zh: "生根且规模到了才可升价, 须批准, 永不自动升" },
] as const;

export function planPriceAdjustment() {
  return {
    ok: true as const,
    state: "price_pending" as const,
    adjustable: true,
    hardcoded_price: false,
    competitive_basis: ["big_factory_reference", "region_consumption_level", "developed_country_income"],
    region_basis: "billing_country",
    ip_alone_sufficient: false,
    phases: PRICE_ADJUSTMENT_PHASES.map((p) => ({ ...p })),
    raise_requires_rooted: true,
    raise_requires_scale: true,
    auto_raise: false,
    requires_approval: true,
    existing_users_notice_required: true,
    price: null,
    purchasable: false,
    sellable: 0 as const,
  };
}

export function evaluatePriceAdjustment(input: { rooted: boolean; scale_reached: boolean }) {
  if (!input || typeof input.rooted !== "boolean" || typeof input.scale_reached !== "boolean")
    throw new Error("bad_price_adjustment_input");
  const eligible = input.rooted && input.scale_reached;
  return {
    ok: true as const,
    raise_eligible: eligible,
    rooted: input.rooted,
    scale_reached: input.scale_reached,
    auto_raise: false,
    requires_approval: true,
    reason: eligible
      ? "rooted_and_scale_reached_approval_required"
      : !input.rooted
        ? "not_rooted_yet_keep_competitive"
        : "scale_not_reached_yet_keep_competitive",
    price: null,
    purchasable: false,
    sellable: 0 as const,
  };
}
