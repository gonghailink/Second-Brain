// Card-to-tier bridge B1 (2026-12-28): the 17 card
// categories (DCAT-mapped, data-source-card-classification)
// and the 17 tier categories (data-category-registry) are
// two distinct closed sets with no join — a classified card
// could not reach the tier matrix. B1 bridges the first
// card category only: 政府公共 (160/214 cards, all level
// portal, no secondary). Portal cards are portal ontology,
// not topic data (classification rule: 门户卡不冒充主题
// 数据), so the bridge lands on tier category governance
// at headline depth only; deep entitlement is never granted
// through a portal card, blocker named. Other card
// categories reject as not yet bridged, never guessed.
// Supply is not fabricated: locks 0/17, sellable=0.
import { validateCardClassification } from
  "./data-source-card-classification-core";
import { planDataCategoryTierMatrix } from
  "./data-category-registry-core";

export const CARD_TIER_BRIDGE_B1 = {
  card_category_primary: "政府公共",
  tier_category_id: "governance",
  max_depth: "headline",
} as const;

function ownSnapshot(
  input: unknown, allowed: readonly string[],
): Record<string, unknown> | null {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return null;
  const out: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    if (typeof key !== "string" || !allowed.includes(key)) return null;
    const d = Object.getOwnPropertyDescriptor(input, key)!;
    if (!d.enumerable || !("value" in d)) return null;
    out[key] = d.value;
  }
  return out;
}

export function bridgeCardToTier(input: unknown) {
  const fail = (error: string) => ({ ok: false as const, error,
    sellable: 0 as const, price: null, purchasable: false });
  const snap = ownSnapshot(input,
    ["card", "tier", "chosen_category_ids",
     "purchased_category_ids", "entry_category_quota"]);
  if (!snap) return fail("invalid_bridge_input");
  const card = validateCardClassification(snap.card);
  if (!card.ok) return fail(card.error);
  if (card.category_primary !==
      CARD_TIER_BRIDGE_B1.card_category_primary) {
    return fail("card_category_not_yet_bridged");
  }
  const matrix = planDataCategoryTierMatrix({
    tier: snap.tier,
    chosen_category_ids: snap.chosen_category_ids,
    purchased_category_ids: snap.purchased_category_ids,
    entry_category_quota: snap.entry_category_quota,
  });
  if (!matrix.ok) return fail(matrix.error);
  const row = matrix.categories.find(
    (c) => c.category_id === CARD_TIER_BRIDGE_B1.tier_category_id)!;
  const portal = card.level === "portal";
  return {
    ok: true as const,
    bridge: "B1" as const,
    card_category_primary: card.category_primary,
    card_category_secondary: card.category_secondary,
    geo_code: card.geo_code, level: card.level,
    tier: matrix.tier,
    tier_category_id: row.category_id,
    tier_category_label_zh: row.label_zh,
    // Portal ontology never impersonates topic data: depth
    // is capped at headline even when the tier matrix would
    // entitle governance deep.
    depth: "headline" as const,
    entitled_deep: false,
    deep_blocker: portal
      ? "portal_topic_unexpanded" as const
      : "locks_unverified" as const,
    supply_ready: false,
    supply_blocker: "locks_unverified" as const,
    locks_verified: matrix.locks_verified,
    locks_total: matrix.locks_total,
    sellable: 0 as const, price: null, purchasable: false,
  };
}
