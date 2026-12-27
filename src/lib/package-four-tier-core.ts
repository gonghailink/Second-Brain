// Package four tiers — latest alignment (掌舵人 2026-12-23
// 15:34–16:04, supersedes the two-paid-tier split): data types
// are separately purchasable and integrated per tier; medium
// must not be so sufficient nobody opens advanced, so medium
// is capped by IoT device count (5, not 10) and data type,
// advanced is a different market — developers/vendors with
// user volume buying all data by category via API — while
// medium suits entry developers (IoT data) and entry suits
// individuals (300M, choose one data source, 2 devices).
// Higher tier includes ALL lower-tier functions (superset
// rule, acceptance-checked). Medium/advanced data interfaces
// are selective single-buy, never force-bundled. Anchors are
// candidates only: price=null, purchasable=false, sellable=0
// until 掌舵人 opens payment.
const MiB = 1024 * 1024;

// Single truth for tier quotas: every consumer face (details,
// group quota, tencent fusion, legacy pricing tiers) derives
// storage / device / group numbers from here instead of
// hardcoding its own copy, so a quota change lands once.
export const PACKAGE_FOUR_TIER_QUOTAS = {
  free: { storage_quota_bytes: 4 * MiB, iot_device_quota: 0, group_quota: 0 },
  entry: { storage_quota_bytes: 300 * MiB, iot_device_quota: 2, group_quota: 0 },
  medium: { storage_quota_bytes: 1024 * MiB, iot_device_quota: 5, group_quota: 1 },
  advanced: { storage_quota_bytes: 10 * 1024 * MiB, iot_device_quota: 100, group_quota: 10 },
} as const;
export type PackageFourTierName = keyof typeof PACKAGE_FOUR_TIER_QUOTAS;

const FREE_FEATURES = ["buy_goods", "single_chat", "data_headline"] as const;
const ENTRY_FEATURES = [...FREE_FEATURES, "choose_one_data_source", "iot_connect"] as const;
const MEDIUM_FEATURES = [...ENTRY_FEATURES, "group_chat", "iot_data", "own_data_source"] as const;
const ADVANCED_FEATURES = [...MEDIUM_FEATURES, "all_data_by_category", "data_api", "matrix_group_chat"] as const;

// Single truth for default tier switches: the tier-switch
// config core (membership-tier-switch-core) derives its
// defaults from here; admin-saved switches overlay these in
// the catalogue, never a second hardcoded copy.
export const PACKAGE_FOUR_TIER_FEATURES = {
  free: FREE_FEATURES,
  entry: ENTRY_FEATURES,
  medium: MEDIUM_FEATURES,
  advanced: ADVANCED_FEATURES,
} as const;

export function planPackageFourTier() {
  const tier = <T extends Record<string, unknown>>(t: T) => ({
    ...t, anchor_is_final_price: false, price: null, purchasable: false,
  });
  return {
    ok: true as const,
    state: "price_pending" as const,
    superset_rule: true,
    tiers: [
      tier({
        tier: "free", label_zh: "免费档", audience_zh: "普通用户",
        ...PACKAGE_FOUR_TIER_QUOTAS.free,
        features: [...FREE_FEATURES],
        data: { mode: "headline_shallow", selective_single_buy: false, api: false },
        candidate_anchor_band_usd_monthly: null,
      }),
      tier({
        tier: "entry", label_zh: "入门档", audience_zh: "个人用户",
        ...PACKAGE_FOUR_TIER_QUOTAS.entry,
        features: [...ENTRY_FEATURES],
        data: { mode: "choose_one_source", source_quota: 1, selective_single_buy: false, api: false },
        candidate_anchor_band_usd_monthly: { low: 9, high: 15 },
      }),
      tier({
        tier: "medium", label_zh: "中级档", audience_zh: "入门开发者",
        ...PACKAGE_FOUR_TIER_QUOTAS.medium,
        features: [...MEDIUM_FEATURES],
        data: { mode: "iot_data_selective_single_buy", selective_single_buy: true, api: false },
        candidate_anchor_band_usd_monthly: { low: 20, high: 30 },
      }),
      tier({
        tier: "advanced", label_zh: "高级档", audience_zh: "有用户体量的开发者和厂商",
        ...PACKAGE_FOUR_TIER_QUOTAS.advanced,
        features: [...ADVANCED_FEATURES],
        data: { mode: "all_data_by_category_single_buy_api", selective_single_buy: true, api: true },
        candidate_anchor_band_usd_monthly: { low: 50, high: 60 },
      }),
    ],
    price: null,
    purchasable: false,
    sellable: 0,
  };
}
