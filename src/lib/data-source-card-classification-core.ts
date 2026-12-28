// Card classification adapter (2026-12-28): 213 catalogue cards
// written in one commit from machine draft + other-seat review
// (eurostat/owid primary corrected); embedded arxiv card in
// catalogue-card.json supplemented after, 214 cards classified.
// Closed set is the DCAT-AP
// mapped 17 card categories — distinct from the 17 tier
// categories in data-category-registry-core. Classification
// does not raise sellable: sellable=0, locks 0/19 unchanged.
//
// Own-face hardening (S5): the four classification fields and
// the crossref wrapper `cards[0]` are read once from
// own-enumerable data descriptors only. Inherited fields read
// absent, accessor getters are never invoked (named reject via
// the field's own error), hidden fields read absent — a
// prototype or getter cannot impersonate a classified card.
// Real cards are JSON.parse output (own enumerable), so the
// 214-card closure is unchanged.
export const CARD_CATEGORY_CLOSED_SET = [
  "经济财政", "贸易", "人口社会", "劳动就业", "健康医药",
  "教育科研", "能源", "环境气候", "农业食品", "地理空间",
  "企业法人", "政府公共", "人道灾害", "文化图书", "生物生态",
  "新闻事件", "通用知识图谱/网页语料",
] as const;
export const CARD_LEVELS = ["portal", "dataset", "indicator"] as const;

const CATS = new Set<string>(CARD_CATEGORY_CLOSED_SET);
const LEVELS = new Set<string>(CARD_LEVELS);

// Own-enumerable data descriptor value, read exactly once.
// Absent/inherited/hidden/accessor all read undefined; the
// getter (if any) is never called.
function ownData(obj: object, key: string): unknown {
  const d = Object.getOwnPropertyDescriptor(obj, key);
  if (!d || !d.enumerable || !("value" in d)) return undefined;
  return d.value;
}

export function validateCardClassification(card: unknown) {
  const fail = (error: string) =>
    ({ ok: false as const, error, sellable: 0 as const });
  if (!card || typeof card !== "object" || Array.isArray(card))
    return fail("invalid_card");
  const cards = ownData(card, "cards");
  let inner: unknown = card;
  if (Array.isArray(cards)) {
    // Wrapper is exactly one embedded card (crossref shape):
    // extra elements or ghost/hidden/symbol list keys are
    // refused whole, never silently ignored — a second
    // unclassified card must not ride past on cards[0].
    // Element via its own data descriptor: an accessor
    // element reads absent, getter never invoked.
    if (cards.length !== 1 ||
        Reflect.ownKeys(cards).some(
          (k) => k !== "length" && k !== "0"))
      return fail("invalid_card");
    inner = ownData(cards, "0");
  } else if (cards !== undefined) {
    // Own enumerable non-array `cards` is not a wrapper; the
    // card itself is judged (prior semantics preserved).
    inner = card;
  }
  if (!inner || typeof inner !== "object" || Array.isArray(inner))
    return fail("invalid_card");
  const primary = ownData(inner, "category_primary");
  const secondary = ownData(inner, "category_secondary");
  const geoCode = ownData(inner, "geo_code");
  const level = ownData(inner, "level");
  if (typeof primary !== "string" || !CATS.has(primary))
    return fail("unknown_category_primary");
  if (secondary !== null &&
      (typeof secondary !== "string" ||
       !CATS.has(secondary) ||
       secondary === primary))
    return fail("unknown_category_secondary");
  if (typeof geoCode !== "string" ||
      !/^([A-Z]{2}|GLOBAL|EU)$/.test(geoCode))
    return fail("invalid_geo_code");
  if (typeof level !== "string" || !LEVELS.has(level))
    return fail("invalid_level");
  return {
    ok: true as const,
    category_primary: primary,
    category_secondary: secondary as string | null,
    geo_code: geoCode, level, sellable: 0 as const,
  };
}
