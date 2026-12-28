// Data category registry + four-tier category switch matrix
// (掌舵人 2026-12-28: 同时采集同步→信息分类→每类对接会员等级;
// design mesh/design/data-category-tier-map-20261228.md T1+T2).
// Single truth for the information categories (17 rows at
// T1+T2; CMD20261228005 落字 expands seq18 corporate_registry
// + seq19 environment_climate, 17->19 rows) and which
// membership tier may see each at what depth. Entitlement is
// NOT supply: three-source locks are 0/19 and SIPRI licence
// is stopped at the gate, so every deep row carries
// supply_ready=false with a named blocker — a switch being
// on never fabricates supply (承 S5 D5 判定器). Numbers are
// config, never hard-coded prices: price=null,
// purchasable=false, sellable=0 until 掌舵人 opens payment.
import {
  PACKAGE_FOUR_TIER_FEATURES,
  type PackageFourTierName,
} from "./package-four-tier-core";

export type DataCategoryId =
  | "ai_compute" | "sovereign_credit" | "wealth_migration"
  | "livability" | "happiness" | "freedom" | "gdp_per_capita"
  | "health" | "education" | "population" | "energy" | "food"
  | "trade" | "military_spending" | "innovation_patents"
  | "cross_border_finance_debt" | "governance"
  | "corporate_registry" | "environment_climate";

type Category = {
  id: DataCategoryId; seq: number; label_zh: string;
  authority_zh: string;
  coverage: "gap" | "partial" | "partial_thin";
  labels: readonly string[];
  license_blocked: boolean;
};

// 类户口: seq/label/authority/coverage 照对接表逐行,
// lock 全未齐 (0/19) 不垫数; 第6类带美方视角标签,
// 第14类 SIPRI 商用许可停门外.
export const DATA_CATEGORY_REGISTRY: readonly Category[] = [
  { id: "ai_compute", seq: 1, label_zh: "全球AI算力分布", authority_zh: "Epoch AI", coverage: "gap", labels: [], license_blocked: false },
  { id: "sovereign_credit", seq: 2, label_zh: "主权信用评级", authority_zh: "标普/穆迪/惠誉", coverage: "gap", labels: [], license_blocked: false },
  { id: "wealth_migration", seq: 3, label_zh: "全球财富迁移", authority_zh: "Henley年报", coverage: "gap", labels: [], license_blocked: false },
  { id: "livability", seq: 4, label_zh: "宜居排名", authority_zh: "EIU/Mercer", coverage: "gap", labels: [], license_blocked: false },
  { id: "happiness", seq: 5, label_zh: "幸福指数", authority_zh: "WHR", coverage: "gap", labels: [], license_blocked: false },
  { id: "freedom", seq: 6, label_zh: "国家自由度", authority_zh: "Freedom House", coverage: "gap", labels: ["us_perspective"], license_blocked: false },
  { id: "gdp_per_capita", seq: 7, label_zh: "人均GDP", authority_zh: "IMF WEO", coverage: "partial", labels: [], license_blocked: false },
  { id: "health", seq: 8, label_zh: "医疗健康", authority_zh: "WHO/世行/IHME GBD", coverage: "partial", labels: [], license_blocked: false },
  { id: "education", seq: 9, label_zh: "教育", authority_zh: "UNESCO UIS/EdStats/PISA", coverage: "gap", labels: [], license_blocked: false },
  { id: "population", seq: 10, label_zh: "人口", authority_zh: "联合国WPP", coverage: "partial", labels: [], license_blocked: false },
  { id: "energy", seq: 11, label_zh: "能源", authority_zh: "IEA/EIA/EI年鉴", coverage: "partial_thin", labels: [], license_blocked: false },
  { id: "food", seq: 12, label_zh: "粮食", authority_zh: "FAO FAOSTAT", coverage: "partial", labels: [], license_blocked: false },
  { id: "trade", seq: 13, label_zh: "贸易", authority_zh: "WTO/UN Comtrade", coverage: "gap", labels: [], license_blocked: false },
  { id: "military_spending", seq: 14, label_zh: "军事开支", authority_zh: "SIPRI", coverage: "gap", labels: [], license_blocked: true },
  { id: "innovation_patents", seq: 15, label_zh: "创新专利", authority_zh: "WIPO GII", coverage: "gap", labels: [], license_blocked: false },
  { id: "cross_border_finance_debt", seq: 16, label_zh: "跨境金融与债务", authority_zh: "BIS/世行债务", coverage: "partial", labels: [], license_blocked: false },
  { id: "governance", seq: 17, label_zh: "治理", authority_zh: "世行WGI", coverage: "gap", labels: [], license_blocked: false },
  // CMD20261228005: 企业法人/环境气候扩行批准, 照四档矩阵,
  // 锁未齐恒 supply_ready=false, 数值配置驱动不写死.
  { id: "corporate_registry", seq: 18, label_zh: "企业法人登记", authority_zh: "Companies House/GLEIF/OpenCorporates/SEC", coverage: "partial", labels: [], license_blocked: false },
  { id: "environment_climate", seq: 19, label_zh: "环境气候", authority_zh: "EPA/OpenAQ", coverage: "partial_thin", labels: [], license_blocked: false },
] as const;

const BY_ID = new Map(DATA_CATEGORY_REGISTRY.map((c) => [c.id, c]));
const TIERS: readonly PackageFourTierName[] =
  ["free", "entry", "medium", "advanced"];

function cleanCode(v: unknown, max = 64): string | null {
  if (typeof v !== "string" || v.length === 0 || v.length > max) return null;
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    if (c < 0x20 || c === 0x7f || c === 0xfffd) return null;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = v.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return null;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return null;
  }
  return v;
}

// Own enumerable data-descriptor snapshot, read once:
// inherited/hidden fields read absent, accessors never
// invoked, ghost/symbol keys reject the whole input.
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

function idList(v: unknown): DataCategoryId[] | null {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > DATA_CATEGORY_REGISTRY.length) return null;
  // Element snapshot via own enumerable data descriptors:
  // for-of would invoke element accessors (a getter could
  // impersonate a chosen/purchased category or throw), and
  // ghost/hidden/symbol keys on the array were ignored.
  for (const key of Reflect.ownKeys(v)) {
    if (key === "length") continue;
    if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) ||
        Number(key) >= v.length) return null;
  }
  const seen = new Set<string>(); const out: DataCategoryId[] = [];
  for (let i = 0; i < v.length; i++) {
    const d = Object.getOwnPropertyDescriptor(v, String(i));
    if (!d || !d.enumerable || !("value" in d)) return null;
    const id = cleanCode(d.value);
    if (!id || !BY_ID.has(id as DataCategoryId)) return null;
    if (!seen.has(id)) { seen.add(id); out.push(id as DataCategoryId); }
  }
  return out;
}

export function getDataCategory(id: unknown) {
  const code = cleanCode(id);
  const cat = code ? BY_ID.get(code as DataCategoryId) : undefined;
  if (!cat) {
    return { ok: false as const, error: "unknown_data_category",
      sellable: 0, price: null, purchasable: false };
  }
  return { ok: true as const, category: { ...cat, labels: [...cat.labels],
    lock_status: "unverified" as const, supply_ready: false },
    sellable: 0, price: null, purchasable: false };
}

export function planDataCategoryTierMatrix(input: unknown = {}) {
  const snap = ownSnapshot(input,
    ["tier", "chosen_category_ids", "purchased_category_ids",
     "entry_category_quota"]);
  const fail = (error: string) => ({ ok: false as const, error,
    sellable: 0, price: null, purchasable: false });
  if (!snap) return fail("invalid_category_matrix_input");
  const tierCode = snap.tier === undefined ? "free" : cleanCode(snap.tier, 32);
  if (!tierCode || !TIERS.includes(tierCode as PackageFourTierName)) {
    return fail("unknown_tier");
  }
  const tier = tierCode as PackageFourTierName;
  const chosen = idList(snap.chosen_category_ids);
  const purchased = idList(snap.purchased_category_ids);
  if (!chosen || !purchased) return fail("unknown_data_category");
  // Entry quota is flexible config (default 1 类), bounded.
  let quota = 1;
  if (snap.entry_category_quota !== undefined) {
    const q = snap.entry_category_quota;
    if (typeof q !== "number" || !Number.isSafeInteger(q) ||
        q < 0 || q > DATA_CATEGORY_REGISTRY.length) {
      return fail("invalid_entry_category_quota");
    }
    quota = q;
  }
  if (tier === "entry" && chosen.length > quota) {
    return fail("entry_category_quota_exceeded");
  }
  const features = PACKAGE_FOUR_TIER_FEATURES[tier] as readonly string[];
  const rows = DATA_CATEGORY_REGISTRY.map((cat) => {
    // Depth entitlement per tier (superset: higher ⊇ lower).
    let depth: "headline" | "deep" | "deep_api" = "headline";
    if (tier === "entry" && chosen.includes(cat.id)) depth = "deep";
    if ((tier === "medium" || tier === "advanced") &&
        purchased.includes(cat.id)) {
      depth = tier === "advanced" ? "deep_api" : "deep";
    }
    // Advanced superset keeps entry's chosen class deep too.
    if (tier === "advanced" && chosen.includes(cat.id) &&
        depth === "headline") depth = "deep";
    const entitled_deep = depth !== "headline";
    const blocker = cat.license_blocked ? "license_blocked"
      : entitled_deep ? "locks_unverified" : null;
    return {
      category_id: cat.id, seq: cat.seq, label_zh: cat.label_zh,
      labels: [...cat.labels], coverage: cat.coverage,
      depth: cat.license_blocked && entitled_deep ? "headline" as const : depth,
      entitled_deep: entitled_deep && !cat.license_blocked,
      api: depth === "deep_api" && !cat.license_blocked,
      // Supply never fabricated: locks 0/19, licence stopped.
      supply_ready: false,
      supply_blocker: blocker,
      price: null, purchasable: false,
    };
  });
  return {
    ok: true as const, tier, features: [...features],
    entry_category_quota: quota,
    categories: rows,
    category_count: rows.length,
    deep_entitled_count: rows.filter((r) => r.entitled_deep).length,
    supply_ready_count: 0,
    locks_verified: 0, locks_total: DATA_CATEGORY_REGISTRY.length,
    sellable: 0, price: null, purchasable: false,
  };
}
