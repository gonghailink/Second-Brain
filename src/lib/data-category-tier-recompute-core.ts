// Category x tier recompute (2026-12-28): after classification
// write-card landed (214 cards, unclassified 0), recompute how
// card categories (DCAT-mapped 17) land on tier categories
// (registry 19 after CMD005 seq18/19) — two distinct 17s, bridged explicitly here.
// Only direct mappings count; the rest stay named unmapped,
// never force-fitted. Entitlement depth comes from the tier
// matrix; supply stays unready (locks 0/19, SIPRI licence
// stopped), sellable=0. Mapping proposal awaits commander
// 落字; this core only recomputes, it does not 定版.
import {
  CARD_CATEGORY_CLOSED_SET,
} from "./data-source-card-classification-core";
import {
  planDataCategoryTierMatrix,
  type DataCategoryId,
} from "./data-category-registry-core";

type CardCategory = (typeof CARD_CATEGORY_CLOSED_SET)[number];

// Direct bridge only. A card category may feed two tier
// categories (counted in both, named double_counted); tier
// categories with no direct card feed recompute to zero,
// matching their coverage=gap registry rows.
export const CARD_TO_TIER_CATEGORY: Readonly<
  Partial<Record<CardCategory, readonly DataCategoryId[]>>
> = {
  "经济财政": ["gdp_per_capita", "cross_border_finance_debt"],
  "贸易": ["trade"],
  "人口社会": ["population"],
  "健康医药": ["health"],
  "教育科研": ["education", "innovation_patents"],
  "能源": ["energy"],
  "农业食品": ["food"],
  "政府公共": ["governance"],
  // CMD20261228005 B9: 企业法人 direct to seq18; SEC secondary
  // 经济财政 also_maps exposed in bridge, not double-counted.
  "企业法人": ["corporate_registry"],
  // CMD20261228005 B10/B11: 环境气候 direct to seq19;
  // 劳动就业 bridges gdp_per_capita with source label
  // (bridge core), BLS secondary 经济财政 also_maps
  // exposed, not double-counted. Mapped 200/214.
  "环境气候": ["environment_climate"],
  "劳动就业": ["gdp_per_capita"],
};

const CARD_CATS = new Set<string>(CARD_CATEGORY_CLOSED_SET);
const MAX_CARDS = 100000;

function ownSnapshot(
  input: unknown, allowed: readonly string[],
): Record<string, unknown> | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const out: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    if (typeof key !== "string" || !allowed.includes(key)) return null;
    const d = Object.getOwnPropertyDescriptor(input, key)!;
    if (!d.enumerable || !("value" in d)) return null;
    out[key] = d.value;
  }
  return out;
}

function countMap(v: unknown): Map<string, number> | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const out = new Map<string, number>();
  for (const key of Reflect.ownKeys(v)) {
    if (typeof key !== "string" || !CARD_CATS.has(key)) return null;
    const d = Object.getOwnPropertyDescriptor(v, key)!;
    if (!d.enumerable || !("value" in d)) return null;
    const n = d.value;
    if (typeof n !== "number" || !Number.isSafeInteger(n) ||
        n < 0 || n > MAX_CARDS) return null;
    out.set(key, n);
  }
  return out;
}

export function planCategoryTierRecompute(input: unknown = {}) {
  const fail = (error: string) => ({ ok: false as const, error,
    sellable: 0, price: null, purchasable: false });
  const snap = ownSnapshot(input,
    ["tier", "chosen_category_ids", "purchased_category_ids",
     "entry_category_quota", "card_primary_counts"]);
  if (!snap) return fail("invalid_category_tier_recompute_input");
  const counts = countMap(snap.card_primary_counts ?? {});
  if (!counts) return fail("invalid_card_primary_counts");
  const matrix = planDataCategoryTierMatrix({
    tier: snap.tier,
    chosen_category_ids: snap.chosen_category_ids,
    purchased_category_ids: snap.purchased_category_ids,
    entry_category_quota: snap.entry_category_quota,
  });
  if (!matrix.ok) return fail(matrix.error);

  let total = 0, mapped = 0;
  const unmapped: { card_category: string; cards: number }[] = [];
  const feed = new Map<DataCategoryId,
    { cards: number; from: string[] }>();
  for (const cat of CARD_CATEGORY_CLOSED_SET) {
    const n = counts.get(cat) ?? 0;
    total += n;
    const targets = CARD_TO_TIER_CATEGORY[cat];
    if (!targets || targets.length === 0) {
      if (n > 0) unmapped.push({ card_category: cat, cards: n });
      continue;
    }
    mapped += n;
    for (const t of targets) {
      const row = feed.get(t) ?? { cards: 0, from: [] };
      row.cards += n; row.from.push(cat);
      feed.set(t, row);
    }
  }
  const rows = matrix.categories.map((r) => {
    const f = feed.get(r.category_id);
    return {
      ...r,
      card_count: f?.cards ?? 0,
      fed_by_card_categories: f?.from ?? [],
      // Depth entitlement never fabricates supply.
      supply_ready: false as const,
    };
  });
  return {
    ok: true as const, tier: matrix.tier,
    categories: rows,
    category_count: rows.length,
    deep_entitled_count: matrix.deep_entitled_count,
    supply_ready_count: 0,
    locks_verified: 0, locks_total: matrix.locks_total,
    card_total: total,
    mapped_card_count: mapped,
    unmapped_card_count: total - mapped,
    unmapped_card_categories: unmapped,
    zero_feed_category_ids: rows
      .filter((r) => r.card_count === 0).map((r) => r.category_id),
    // Cards feeding two tier categories are counted in both
    // rows; row card_count sum may exceed mapped_card_count.
    double_counted: true,
    mapping_status: "proposal_awaiting_commander_luozi" as const,
    sellable: 0, price: null, purchasable: false,
  };
}
