// Vanity prestige display (掌舵人 2026-12-23: 我们够大方又够体面,
// 满足他们的虚荣心; 10G简直是土豪自我感觉良好的容量, 适合奢侈
// 不缺钱的人使用; 一切都是自我感觉). Display face only: generous
// numbers shown big (capacity visible, group quota visible), pooled
// physical cost stays internal. price=null, purchasable=false until
// payment opens. Tier from entitlements, never self-declared.
import { resolveTier } from "./tier-access-core";

const MiB = 1024 * 1024;
const GiB = 1024 * MiB;

const TIERS = [
  { tier: "basic", label_zh: "普通", capacity_bytes: 4 * MiB, capacity_label: "4 MB", group_quota: 0, prestige_score: 1, prestige_label_zh: "基础体面", badge_zh: "单聊 · 购买商品" },
  { tier: "medium", label_zh: "中等", capacity_bytes: 1 * GiB, capacity_label: "1 GB", group_quota: 1, prestige_score: 5, prestige_label_zh: "大方体面", badge_zh: "1 GB 随便用 · 1 个群 · 万物互联" },
  { tier: "advanced", label_zh: "高级", capacity_bytes: 10 * GiB, capacity_label: "10 GB", group_quota: 10, prestige_score: 10, prestige_label_zh: "土豪体面", badge_zh: "奢侈不缺钱 · 10 GB · 10 个群 · 数据秘密" },
] as const;

export function planVanityPrestige(grants: {
  iot_connect?: boolean;
  data_interface?: boolean;
  admin?: boolean;
} = {}) {
  for (const k of ["iot_connect", "data_interface", "admin"] as const) {
    if (grants[k] !== undefined && typeof grants[k] !== "boolean")
      throw new Error("bad_vanity_prestige_input");
  }
  const currentTier = resolveTier(grants);
  const tiers = TIERS.map((t) => ({ ...t, price: null, purchasable: false }));
  return {
    ok: true as const,
    state: "price_pending" as const,
    display_generous: true,
    capacity_visible: true,
    group_quota_visible: true,
    prestige_display: true,
    tiers,
    current_tier: currentTier,
    current: tiers.find((t) => t.tier === currentTier)!,
    price: null,
    purchasable: false,
  };
}
