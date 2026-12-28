// Data-type sale units (CMD20261228012, 掌舵人 2026-12-28
// 17:08: 数据类型是卖的, 根据会员等级给用户选择).
// The sale unit is the registry data type (19 rows), not a
// source, not a card, not a capability pack whole: the 5
// packs (CMD20261228011 mapping) only group the catalogue.
// Membership tier decides how many types a user may choose
// and how deep (quota/depth config, defaults below, 掌舵人
// may retune; switch verdict lives in membership, bus only
// pulls the wire). Adding a source that passes the CMD010
// classification gate and bridges to a row enriches that
// type automatically -- no per-source sale. Hard gates:
// sellable=0, price=null, purchasable=false, supply_ready
// false (locks 0/19), gap/license_blocked rows displayable
// but not saleable with a named blocker, INTERNAL_ONLY 11
// cards / HOLD 3 cards never enter the sale surface,
// strategist API never sold, call/matrix OFF_RESERVED.
import {
  DATA_CATEGORY_REGISTRY, type DataCategoryId,
} from "./data-category-registry-core";
import type { PackageFourTierName } from "./package-four-tier-core";

export const DATA_TYPE_CAPABILITY_PACKS = [
  { id: "economy_finance", label_zh: "经济金融包",
    category_ids: ["gdp_per_capita", "sovereign_credit",
      "cross_border_finance_debt", "wealth_migration"] },
  { id: "trade_industry", label_zh: "贸易产业包",
    category_ids: ["trade", "corporate_registry",
      "innovation_patents", "ai_compute"] },
  { id: "resources_environment", label_zh: "资源环境包",
    category_ids: ["energy", "food", "environment_climate"] },
  { id: "society_livelihood", label_zh: "社会民生包",
    category_ids: ["population", "health", "education",
      "livability", "happiness"] },
  { id: "governance_security", label_zh: "治理安全包",
    category_ids: ["governance", "freedom", "military_spending"] },
] as const;

const PACK_OF = new Map<string, string>();
for (const p of DATA_TYPE_CAPABILITY_PACKS) {
  for (const id of p.category_ids) PACK_OF.set(id, p.id);
}
const BY_ID = new Map(DATA_CATEGORY_REGISTRY.map((c) => [c.id, c]));
const TIERS: readonly PackageFourTierName[] =
  ["free", "entry", "medium", "advanced"];

// Default quota/depth per tier (config, not hard truth):
// free all 19 headline, entry choose 1 deep, medium choose
// 5 deep, advanced all 19 deep_api, superset含低档所选.
export const DATA_TYPE_TIER_DEFAULTS = {
  free: { deep_quota: 0, depth: "headline" },
  entry: { deep_quota: 1, depth: "deep" },
  medium: { deep_quota: 5, depth: "deep" },
  advanced: { deep_quota: 19, depth: "deep_api" },
} as const;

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

// Array of category ids via own data descriptors only:
// element accessors/hidden/ghost keys reject, getter never
// called, unknown ids named by the caller.
function idList(v: unknown): DataCategoryId[] | null {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > DATA_CATEGORY_REGISTRY.length) return null;
  for (const key of Reflect.ownKeys(v)) {
    if (key === "length") continue;
    const d = Object.getOwnPropertyDescriptor(v, key)!;
    if (typeof key !== "string" || !d.enumerable || !("value" in d)) return null;
    if (!/^(0|[1-9]\d*)$/.test(key) || Number(key) >= v.length) return null;
  }
  const seen = new Set<string>(); const out: DataCategoryId[] = [];
  for (let i = 0; i < v.length; i++) {
    const d = Object.getOwnPropertyDescriptor(v, String(i));
    if (!d || !("value" in d)) return null;
    const id = d.value;
    if (typeof id !== "string" || !BY_ID.has(id as DataCategoryId)) return null;
    if (!seen.has(id)) { seen.add(id); out.push(id as DataCategoryId); }
  }
  return out;
}

export function planDataTypeSaleUnits(input: unknown) {
  const fail = (error: string) => ({ ok: false as const, error,
    sellable: 0, price: null, purchasable: false,
    supply_ready: false });
  const snap = ownSnapshot(input,
    ["tier", "chosen_category_ids", "secondary_category_ids",
     "addon_category_ids", "quota_by_tier", "sellable"]);
  if (!snap) return fail("invalid_sale_unit_input");
  if (!("sellable" in snap)) return fail("missing-key:sellable");
  if (snap.sellable !== 0) return fail("sellable-claimed");
  const tier = snap.tier === undefined ? "free" : snap.tier;
  if (typeof tier !== "string" ||
      !TIERS.includes(tier as PackageFourTierName)) {
    return fail("unknown_tier");
  }
  const t = tier as PackageFourTierName;
  const chosen = idList(snap.chosen_category_ids);
  const secondary = idList(snap.secondary_category_ids);
  const addon = idList(snap.addon_category_ids);
  if (!chosen || !secondary || !addon) {
    return fail("unknown_data_category");
  }
  // Quota config override (membership config, bounded).
  let quota: number = DATA_TYPE_TIER_DEFAULTS[t].deep_quota;
  if (snap.quota_by_tier !== undefined) {
    const q = ownSnapshot(snap.quota_by_tier, TIERS);
    if (!q) return fail("invalid_quota_config");
    for (const k of Object.keys(q)) {
      const v = q[k];
      if (typeof v !== "number" || !Number.isSafeInteger(v) ||
          v < 0 || v > DATA_CATEGORY_REGISTRY.length) {
        return fail("invalid_quota_config");
      }
    }
    if (q[t] !== undefined) quota = q[t] as number;
  }
  // Over quota: only the named single-type addon reservation
  // may carry the excess, and it grants nothing yet
  // (price=null, purchasable=false).
  const within = chosen.slice(0, quota);
  const excess = chosen.slice(quota);
  const unreserved = excess.filter((id) => !addon.includes(id));
  if (unreserved.length > 0) {
    return fail(`quota_exceeded:${unreserved.join(",")}`);
  }
  const depthCap = DATA_TYPE_TIER_DEFAULTS[t].depth;
  const units = DATA_CATEGORY_REGISTRY.map((cat) => {
    const blocker = cat.license_blocked ? "license_blocked"
      : cat.coverage === "gap" ? "data_gap" : "locks_unverified";
    const entitled = within.includes(cat.id) && !cat.license_blocked &&
      cat.coverage !== "gap";
    return {
      category_id: cat.id, seq: cat.seq, label_zh: cat.label_zh,
      pack_id: PACK_OF.get(cat.id)!,
      sale_unit: true, displayable: true,
      // gap/license_blocked: displayable, not saleable, named.
      saleable: blocker === "locks_unverified",
      blocker,
      depth: entitled ? depthCap : "headline" as const,
      entitled_deep: entitled && depthCap !== "headline",
      api: entitled && depthCap === "deep_api",
      chosen: chosen.includes(cat.id),
      // Secondary class only exposes, never authorizes.
      secondary_exposed: secondary.includes(cat.id),
      addon_reserved: excess.includes(cat.id),
      supply_ready: false,
      sellable: 0, price: null, purchasable: false,
    };
  });
  return {
    ok: true as const, tier: t,
    quota, depth: depthCap,
    tier_defaults: DATA_TYPE_TIER_DEFAULTS,
    packs: DATA_TYPE_CAPABILITY_PACKS.map((p) => ({
      id: p.id, label_zh: p.label_zh,
      category_ids: [...p.category_ids],
      unit_count: p.category_ids.length,
    })),
    pack_unit_total: DATA_TYPE_CAPABILITY_PACKS
      .reduce((n, p) => n + p.category_ids.length, 0),
    units, unit_count: units.length,
    deep_entitled_count: units.filter((u) => u.entitled_deep).length,
    addon_reserved_ids: excess,
    // Reserved faces never enter the sale surface.
    reserved: {
      internal_only_cards: 11, hold_cards: 3,
      strategist_api_sold: false,
      call: "off_reserved", matrix: "off_reserved",
    },
    locks_verified: 0, locks_total: DATA_CATEGORY_REGISTRY.length,
    supply_ready: false,
    sellable: 0, price: null, purchasable: false,
  };
}
