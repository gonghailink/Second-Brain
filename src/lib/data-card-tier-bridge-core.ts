// Card-to-tier bridge B1-B11 (2026-12-28): the 17 card
// categories (DCAT-mapped, data-source-card-classification)
// and the 17 tier categories (data-category-registry) are
// two distinct closed sets with no join — a classified card
// could not reach the tier matrix. B1 bridges 政府公共
// (160/214 cards, all level portal, no secondary): portal
// cards are portal ontology, not topic data (classification
// rule: 门户卡不冒充主题数据), so it lands on tier
// category governance at headline depth only; deep
// entitlement is never granted through a portal card,
// blocker named. B2 bridges 教育科研 (9/214 cards,
// dataset 8 + indicator 1, no portal): these are topic
// data, so depth follows the tier matrix entitlement for
// tier category education (seq 9) — but entitlement is not
// supply, locks 0/17 keep supply_ready=false. B3 bridges
// 经济财政 (7/214 cards, all indicator): topic data landing
// on tier category gdp_per_capita (seq 7); the recompute
// map also names cross_border_finance_debt for this card
// category, exposed as also_maps_to but not entitled
// through this bridge - one card, one tier row, no double
// grant. B4 bridges 健康医药 (5/214 cards, dataset 4 +
// indicator 1, no portal): topic data landing on tier
// category health (seq 8); three cards carry secondary
// 教育科研, which grants no education tier row through
// this bridge. B5 bridges 人口社会 (4/214 cards, dataset 1
// + indicator 3, no portal): topic data landing on tier
// category population (seq 10); secondary 经济财政 (2
// cards) / 健康医药 (1) grant no tier row through this
// bridge. B6 bridges 能源 (3/214 cards, all indicator, no
// portal): topic data landing on tier category energy
// (seq 11); one card carries secondary 环境气候, granting
// no tier row through this bridge. B7 bridges 农业食品
// (2/214 cards, all dataset, no portal): topic data landing
// on tier category food (seq 12); one card carries secondary
// 健康医药, granting no tier row through this bridge. B8
// bridges 贸易 (2/214 cards, all dataset, no portal):
// topic data landing on tier category trade (seq 13); one
// card carries secondary 新闻事件, granting no tier row
// through this bridge. B1-B8 cover every card category
// with a direct tier row in the recompute map (192/214
// cards). CMD20261228005 落字 then expands the tier
// registry seq18 corporate_registry + seq19
// environment_climate (17->19 rows); B9 bridges 企业法人
// (4/214 cards, all dataset, no portal) onto
// corporate_registry (seq 18); SEC carries secondary
// 经济财政, exposed via also_maps_to (gdp_per_capita +
// cross_border_finance_debt, 照 B3) but never entitled
// through this bridge - one card, one tier row. Coverage
// 192->196/214. B10 bridges 环境气候 (2/214 cards, both
// dataset, no portal) onto environment_climate (seq 19);
// OpenAQ carries secondary 健康医药, granting no health
// tier row through this bridge. Coverage 196->198/214.
// B11 bridges 劳动就业 (2/214 cards, both indicator, no
// portal) onto gdp_per_capita (seq 7) per CMD005 - no
// separate labor row; the bridge carries source label
// 劳动就业 so render faces name the source card category
// against semantic dilution, BLS secondary 经济财政
// exposed via also_maps_to (cross_border_finance_debt,
// 照 B3) but never entitled. Coverage 198->200/214;
// INTERNAL_ONLY/HOLD 6 categories (14 cards) stay
// named unmapped, never force-fitted. Other card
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

export const CARD_TIER_BRIDGE_B2 = {
  card_category_primary: "教育科研",
  tier_category_id: "education",
  max_depth: "deep_api",
} as const;

export const CARD_TIER_BRIDGE_B3 = {
  card_category_primary: "经济财政",
  tier_category_id: "gdp_per_capita",
  max_depth: "deep_api",
  also_maps_to: ["cross_border_finance_debt"],
} as const;

export const CARD_TIER_BRIDGE_B4 = {
  card_category_primary: "健康医药",
  tier_category_id: "health",
  max_depth: "deep_api",
} as const;

export const CARD_TIER_BRIDGE_B5 = {
  card_category_primary: "人口社会",
  tier_category_id: "population",
  max_depth: "deep_api",
} as const;

export const CARD_TIER_BRIDGE_B6 = {
  card_category_primary: "能源",
  tier_category_id: "energy",
  max_depth: "deep_api",
} as const;

export const CARD_TIER_BRIDGE_B7 = {
  card_category_primary: "农业食品",
  tier_category_id: "food",
  max_depth: "deep_api",
} as const;

export const CARD_TIER_BRIDGE_B8 = {
  card_category_primary: "贸易",
  tier_category_id: "trade",
  max_depth: "deep_api",
} as const;

export const CARD_TIER_BRIDGE_B9 = {
  card_category_primary: "企业法人",
  tier_category_id: "corporate_registry",
  max_depth: "deep_api",
  also_maps_to: ["gdp_per_capita", "cross_border_finance_debt"],
} as const;

export const CARD_TIER_BRIDGE_B10 = {
  card_category_primary: "环境气候",
  tier_category_id: "environment_climate",
  max_depth: "deep_api",
} as const;

export const CARD_TIER_BRIDGE_B11 = {
  card_category_primary: "劳动就业",
  tier_category_id: "gdp_per_capita",
  max_depth: "deep_api",
  also_maps_to: ["cross_border_finance_debt"],
  source_label_zh: "劳动就业",
} as const;

const BRIDGES = [
  { bridge: "B1" as const, also_maps_to: [] as readonly string[],
    source_label_zh: null as string | null,
    ...CARD_TIER_BRIDGE_B1 },
  { bridge: "B2" as const, also_maps_to: [] as readonly string[],
    source_label_zh: null as string | null,
    ...CARD_TIER_BRIDGE_B2 },
  { bridge: "B3" as const, source_label_zh: null as string | null,
    ...CARD_TIER_BRIDGE_B3 },
  { bridge: "B4" as const, also_maps_to: [] as readonly string[],
    source_label_zh: null as string | null,
    ...CARD_TIER_BRIDGE_B4 },
  { bridge: "B5" as const, also_maps_to: [] as readonly string[],
    source_label_zh: null as string | null,
    ...CARD_TIER_BRIDGE_B5 },
  { bridge: "B6" as const, also_maps_to: [] as readonly string[],
    source_label_zh: null as string | null,
    ...CARD_TIER_BRIDGE_B6 },
  { bridge: "B7" as const, also_maps_to: [] as readonly string[],
    source_label_zh: null as string | null,
    ...CARD_TIER_BRIDGE_B7 },
  { bridge: "B8" as const, also_maps_to: [] as readonly string[],
    source_label_zh: null as string | null,
    ...CARD_TIER_BRIDGE_B8 },
  { bridge: "B9" as const, source_label_zh: null as string | null,
    ...CARD_TIER_BRIDGE_B9 },
  { bridge: "B10" as const, also_maps_to: [] as readonly string[],
    source_label_zh: null as string | null,
    ...CARD_TIER_BRIDGE_B10 },
  { bridge: "B11" as const, ...CARD_TIER_BRIDGE_B11 },
];

export function tierMappingForCardCategory(category: unknown): string | null {
  if (typeof category !== "string") return null;
  return BRIDGES.find((b) => b.card_category_primary === category)
    ?.tier_category_id ?? null;
}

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
  const spec = BRIDGES.find(
    (b) => b.card_category_primary === card.category_primary);
  if (!spec) return fail("card_category_not_yet_bridged");
  const matrix = planDataCategoryTierMatrix({
    tier: snap.tier,
    chosen_category_ids: snap.chosen_category_ids,
    purchased_category_ids: snap.purchased_category_ids,
    entry_category_quota: snap.entry_category_quota,
  });
  if (!matrix.ok) return fail(matrix.error);
  const row = matrix.categories.find(
    (c) => c.category_id === spec.tier_category_id)!;
  const portal = card.level === "portal";
  // Portal ontology never impersonates topic data: B1 depth
  // is capped at headline even when the tier matrix would
  // entitle governance deep. B2-B10 topic cards follow the
  // matrix entitlement; supply still waits on the locks.
  const capped = portal || spec.max_depth === "headline";
  return {
    ok: true as const,
    bridge: spec.bridge,
    card_category_primary: card.category_primary,
    card_category_secondary: card.category_secondary,
    geo_code: card.geo_code, level: card.level,
    tier: matrix.tier,
    tier_category_id: row.category_id,
    also_maps_to: [...spec.also_maps_to],
    also_maps_entitled: false,
    source_label_zh: spec.source_label_zh,
    tier_category_label_zh: row.label_zh,
    depth: capped ? "headline" as const : row.depth,
    entitled_deep: capped ? false : row.entitled_deep,
    deep_blocker: portal
      ? "portal_topic_unexpanded" as const
      : row.entitled_deep
        ? "locks_unverified" as const
        : "tier_not_entitled_deep" as const,
    supply_ready: false,
    supply_blocker: "locks_unverified" as const,
    locks_verified: matrix.locks_verified,
    locks_total: matrix.locks_total,
    sellable: 0 as const, price: null, purchasable: false,
  };
}
