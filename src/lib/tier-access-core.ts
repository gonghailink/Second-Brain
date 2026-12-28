// Three-tier access (掌舵人 2026-12-23: 普通用户没有数据接口,
// 中等用户可以万物互联连, 高级用户有数据接口和万物互联).
// Mechanism only: price=null, sellable=0, purchasable=false until payment
// opens. Tier is derived from entitlements, never self-declared:
// iot_connect alone = medium; iot_connect + data_interface =
// advanced; data_interface alone never skips a tier.
export const TIER_FEATURES = ["iot_connect", "data_interface"] as const;

const TIERS = [
  { tier: "basic", label_zh: "普通", data_interface: false, iot_connect: false },
  { tier: "medium", label_zh: "中等", data_interface: false, iot_connect: true },
  { tier: "advanced", label_zh: "高级", data_interface: true, iot_connect: true },
] as const;

export type TierName = (typeof TIERS)[number]["tier"];

export function resolveTier(grants: {
  iot_connect?: boolean;
  data_interface?: boolean;
  admin?: boolean;
}): TierName {
  if (grants.admin === true) return "advanced";
  if (grants.iot_connect === true && grants.data_interface === true) return "advanced";
  if (grants.iot_connect === true) return "medium";
  return "basic";
}

export function planTierAccess(grants: {
  iot_connect?: boolean;
  data_interface?: boolean;
  admin?: boolean;
} = {}) {
  const currentTier = resolveTier(grants);
  const tiers = TIERS.map((t) => ({ ...t, price: null, sellable: 0, purchasable: false }));
  return {
    ok: true as const,
    state: "price_pending" as const,
    tiers,
    current_tier: currentTier,
    current: tiers.find((t) => t.tier === currentTier)!,
    price: null,
    sellable: 0,
    purchasable: false,
  };
}
