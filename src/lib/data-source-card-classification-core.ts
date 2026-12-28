// Card classification adapter (2026-12-28): 213 catalogue cards
// written in one commit from machine draft + other-seat review
// (eurostat/owid primary corrected); embedded arxiv card in
// catalogue-card.json supplemented after, 214 cards classified.
// Closed set is the DCAT-AP
// mapped 17 card categories — distinct from the 17 tier
// categories in data-category-registry-core. Classification
// does not raise sellable: sellable=0, locks 0/17 unchanged.
export const CARD_CATEGORY_CLOSED_SET = [
  "经济财政", "贸易", "人口社会", "劳动就业", "健康医药",
  "教育科研", "能源", "环境气候", "农业食品", "地理空间",
  "企业法人", "政府公共", "人道灾害", "文化图书", "生物生态",
  "新闻事件", "通用知识图谱/网页语料",
] as const;
export const CARD_LEVELS = ["portal", "dataset", "indicator"] as const;

const CATS = new Set<string>(CARD_CATEGORY_CLOSED_SET);
const LEVELS = new Set<string>(CARD_LEVELS);

export function validateCardClassification(card: unknown) {
  const fail = (error: string) =>
    ({ ok: false as const, error, sellable: 0 as const });
  if (!card || typeof card !== "object" || Array.isArray(card))
    return fail("invalid_card");
  const c = card as Record<string, unknown>;
  const inner = Array.isArray(c.cards) ? c.cards[0] : c;
  if (!inner || typeof inner !== "object" || Array.isArray(inner))
    return fail("invalid_card");
  const k = inner as Record<string, unknown>;
  if (typeof k.category_primary !== "string" ||
      !CATS.has(k.category_primary))
    return fail("unknown_category_primary");
  if (k.category_secondary !== null &&
      (typeof k.category_secondary !== "string" ||
       !CATS.has(k.category_secondary) ||
       k.category_secondary === k.category_primary))
    return fail("unknown_category_secondary");
  if (typeof k.geo_code !== "string" ||
      !/^([A-Z]{2}|GLOBAL|EU)$/.test(k.geo_code))
    return fail("invalid_geo_code");
  if (typeof k.level !== "string" || !LEVELS.has(k.level))
    return fail("invalid_level");
  return {
    ok: true as const,
    category_primary: k.category_primary,
    category_secondary: k.category_secondary as string | null,
    geo_code: k.geo_code, level: k.level, sellable: 0 as const,
  };
}
