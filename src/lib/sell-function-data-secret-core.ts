// Sell functions, data only to advanced (掌舵人 2026-12-23):
// "这就变成了我们卖功能，只有高级用户才卖数据，我们的数据
// 就是世界的秘密" — functions are sold to every tier; our data
// (the world data) is sold only to advanced users who open the
// data function. Middle tier brings its own data sources, so few
// people ever learn our data is the world's, and the bus data
// plane only carries users who actually do data (bus relief:
// non-data advanced users are filtered out). Data catalogue and
// source list are never public. price=null, sellable=0, nothing purchasable
// until 掌舵人 opens payment.
export function planSellFunctionDataSecret(input: {
  admin?: boolean;
  entitlements?: { data_interface?: boolean };
} = {}) {
  const di = input.entitlements?.data_interface;
  if (di !== undefined && typeof di !== "boolean") throw new Error("bad_entitlement");
  const tier = (name: string, label_zh: string, ourData: boolean, source: string) => ({
    tier: name,
    label_zh,
    sells_functions: true,
    our_data_access: ourData,
    data_source: source,
    price: null,
    purchasable: false,
    sellable: 0 as const,
  });
  return {
    ok: true as const,
    model: "sell_functions_data_advanced_only" as const,
    tiers: [
      tier("ordinary", "普通用户", false, "none"),
      tier("middle", "中等用户", false, "bring_your_own"),
      tier("advanced", "高级用户", true, "ours_plus_own"),
    ],
    data_secret: {
      our_data_is_world_data: true,
      catalogue_public: false,
      source_list_public: false,
      sold_to_tiers: ["advanced"],
    },
    bus_data_plane: {
      allowed_tiers: ["advanced"],
      non_data_users_filtered: true,
    },
    current: {
      can_access_our_data: input.admin === true || di === true,
    },
    price: null,
    purchasable: false,
    sellable: 0 as const,
  };
}
