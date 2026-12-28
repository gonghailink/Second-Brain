// CLI data organ (D8, mesh/design/
// data-source-fusion-20261228.md): CLI organs mount the
// data organ beside the reserved faces — whoami/organs
// contain data, tier gate identical to membership (CLI
// 定版 2026-12-27: no separate charge/permission).
// Per-source rows join T5 switch verdict (entitlement x
// fusion verdict): switch on never supplies by itself,
// locks 0/19 reality stays named, api deep access only
// when entitled deep_api AND suppliable. Strategist API
// never sold, call/matrix OFF_RESERVED, sellable=0.
import { planCliDataCategories } from "./cli-data-category-core";
import { planDataSourceSwitchVerdict } from
  "./data-source-switch-verdict-core";

const ALLOWED = ["tier", "chosen_category_ids",
  "purchased_category_ids", "entry_category_quota",
  "sources"];

function ownSnapshot(input: unknown):
  Record<string, unknown> | null {
  if (input === undefined) return Object.create(null);
  if (!input || typeof input !== "object" ||
      Array.isArray(input)) return null;
  const out: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    if (typeof key !== "string" || !ALLOWED.includes(key)) {
      return null;
    }
    const d = Object.getOwnPropertyDescriptor(input, key);
    if (!d || !d.enumerable || !("value" in d)) return null;
    out[key] = d.value;
  }
  return out;
}

function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return undefined;
  }
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}

/**
 * Input: { tier, chosen_category_ids,
 *   purchased_category_ids, entry_category_quota,
 *   sources: [{ source_id, category_id, switch_on, locks,
 *     licence, first_grab_released,
 *     commercial_double_pass, route: "live"|"lake" }] }
 * route labels the supply path (live check vs lake);
 * unknown route reads absent, never guessed.
 */
export function planCliDataOrgan(input: unknown = {}) {
  const fail = (error: string) => ({ ok: false as const, error,
    organ: "data" as const, sellable: 0, price: null,
    purchasable: false, charging: false });
  const snap = ownSnapshot(input);
  if (!snap) return fail("invalid_cli_data_organ_input");
  const cats = planCliDataCategories({
    tier: snap.tier,
    chosen_category_ids: snap.chosen_category_ids,
    purchased_category_ids: snap.purchased_category_ids,
    entry_category_quota: snap.entry_category_quota,
  });
  if (!cats.ok) return fail(cats.error);
  const joined = planDataSourceSwitchVerdict({
    tier: snap.tier,
    chosen_category_ids: snap.chosen_category_ids,
    purchased_category_ids: snap.purchased_category_ids,
    entry_category_quota: snap.entry_category_quota,
    sources: snap.sources,
  });
  if (!joined.ok) return fail(joined.error);
  const rawList = Array.isArray(snap.sources)
    ? snap.sources : [];
  const seen = new Set<string>();
  const sources = joined.sources.map((r, i) => {
    if (seen.has(r.source_id)) return null;
    seen.add(r.source_id);
    const routeRaw = ownData(rawList[i], "route");
    const route = routeRaw === "live" || routeRaw === "lake"
      ? routeRaw : null;
    const cat = (cats.organs[0] as any).categories.find(
      (c: any) => c.category_id === r.category_id);
    return {
      source_id: r.source_id, category_id: r.category_id,
      route, depth: r.depth, entitled_deep: r.entitled_deep,
      switch_on: r.switch_on, collectable: r.collectable,
      suppliable: r.suppliable,
      // Deep API only when tier grants api AND verdict
      // supplies; entitlement alone never opens the tap.
      api_access: Boolean(cat?.api) && r.suppliable,
      research_level: r.research_level,
      locks_complete: r.locks_complete,
      blockers: r.blockers,
      sellable: 0, price: null, purchasable: false,
    };
  });
  if (sources.includes(null)) {
    return fail("duplicate_source_id");
  }
  const rows = sources as NonNullable<typeof sources[number]>[];
  return {
    ok: true as const,
    whoami: cats.whoami,
    organs: [{
      organ: "data" as const, tier: cats.whoami.tier,
      commands: ["data categories", "data sources",
        "data source <source_id>"] as const,
      category_count: (cats.organs[0] as any).category_count,
      categories: (cats.organs[0] as any).categories,
      sources: rows, source_count: rows.length,
      suppliable_count: rows.filter((r) => r.suppliable).length,
      api_access_count: rows.filter((r) => r.api_access).length,
      switch_on_not_suppliable_count:
        joined.switch_on_not_suppliable_count,
      locks_verified: (cats.organs[0] as any).locks_verified,
      locks_total: (cats.organs[0] as any).locks_total,
    },
    { organ: "strategist" as const, state: "never_sold" as const },
    { organ: "call" as const, state: "off_reserved" as const },
    { organ: "matrix" as const, state: "off_reserved" as const }],
    sellable: 0, price: null, purchasable: false,
    charging: false,
  };
}
