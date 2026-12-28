// Data-source switch eats fusion verdict (T5 / S5 D5,
// 2026-12-28): the membership data switch face must read
// the fusion verdict conclusion, never its own guess —
// switch ON + locks incomplete or licence stopped means
// NOT suppliable (开关不骗人). Entitlement (tier matrix)
// and supply (verdict) are separate truths; this core is
// the single join: deep data flows only when BOTH the
// member is entitled AND the verdict says suppliable.
// Headline shallow view stays free surface layer.
// sellable hard-gated 0, price null, purchasable false.
import { dataSourceFusionVerdict } from "./data-source-fusion-verdict-core";
import { planDataCategoryTierMatrix } from "./data-category-registry-core";

function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return undefined;
  }
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}

function cleanCode(v: unknown, max = 128): string | null {
  if (typeof v !== "string" || v.length === 0 || v.length > max) {
    return null;
  }
  for (const ch of v) {
    const c = ch.codePointAt(0) ?? 0;
    if (c < 0x20 || c === 0x7f || c === 0xfffd ||
        (c >= 0xd800 && c <= 0xdfff)) return null;
  }
  return v;
}

/**
 * Input (own-enumerable snapshot, read once):
 * { tier, chosen_category_ids, purchased_category_ids,
 *   entry_category_quota,
 *   sources: [{ source_id, category_id, switch_on,
 *               locks:{official,cross,liveGrab}, licence,
 *               first_grab_released, commercial_double_pass }] }
 * tier_mapped is derived from the matrix entitlement,
 * never caller-asserted.
 */
export function planDataSourceSwitchVerdict(input: unknown = {}) {
  const fail = (error: string) => ({ ok: false as const, error,
    sellable: 0, price: null, purchasable: false });
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return fail("invalid_switch_verdict_input");
  }
  const matrix = planDataCategoryTierMatrix({
    tier: ownData(input, "tier"),
    chosen_category_ids: ownData(input, "chosen_category_ids"),
    purchased_category_ids: ownData(input, "purchased_category_ids"),
    entry_category_quota: ownData(input, "entry_category_quota"),
  });
  if (!matrix.ok) return fail(matrix.error);
  const entitled = new Map<string, (typeof matrix.categories)[number]>(matrix.categories.map(
    (r) => [r.category_id, r]));
  const rawSources = ownData(input, "sources");
  if (rawSources !== undefined && !Array.isArray(rawSources)) {
    return fail("invalid_switch_verdict_input");
  }
  const rawList = (rawSources ?? []) as unknown[];
  if (rawList.length > 1024) return fail("too_many_sources");
  // Snapshot the source list by own-enumerable data
  // descriptors: bare iteration would invoke element
  // accessors and ignore ghost/hidden/sparse pollution,
  // letting a getter impersonate a ledger source row.
  const list: unknown[] = [];
  for (const key of Reflect.ownKeys(rawList)) {
    if (key === "length") continue;
    const idx = typeof key === "string" && /^(0|[1-9]\d*)$/.test(key)
      ? Number(key) : -1;
    if (idx < 0 || idx >= rawList.length) {
      return fail("invalid_switch_verdict_input");
    }
  }
  for (let i = 0; i < rawList.length; i++) {
    const d = Object.getOwnPropertyDescriptor(rawList, String(i));
    if (!d || !d.enumerable || !("value" in d)) {
      return fail("invalid_switch_verdict_input");
    }
    list.push(d.value);
  }
  const rows = [];
  const seenSourceIds = new Set<string>();
  for (const raw of list) {
    const sourceId = cleanCode(ownData(raw, "source_id"));
    const categoryId = cleanCode(ownData(raw, "category_id"), 64);
    if (!sourceId || !categoryId || !entitled.has(categoryId)) {
      return fail("unknown_data_category");
    }
    // One ledger source, one verdict row: a repeated source_id
    // would double-count supply and let a later row's route
    // relabel an earlier row at the supply face.
    if (seenSourceIds.has(sourceId)) {
      return fail("duplicate_source_id");
    }
    seenSourceIds.add(sourceId);
    const cat = entitled.get(categoryId)!;
    const switchOn = ownData(raw, "switch_on") === true;
    const verdict = dataSourceFusionVerdict({
      locks: ownData(raw, "locks"),
      licence: ownData(raw, "licence"),
      firstGrabReleased: ownData(raw, "first_grab_released") === true,
      memberSwitchOn: switchOn,
      // Derived, not asserted: entitled deep = tier mapped.
      tierMapped: cat.entitled_deep,
      commercialDoublePass:
        ownData(raw, "commercial_double_pass") === true,
    });
    rows.push({
      source_id: sourceId,
      category_id: categoryId,
      switch_on: switchOn,
      entitled_deep: cat.entitled_deep,
      depth: cat.depth,
      // The join: switch alone never supplies.
      suppliable: verdict.suppliable,
      collectable: verdict.collectable,
      researchable: verdict.researchable,
      research_level: verdict.researchLevel,
      locks_complete: verdict.locksComplete,
      blockers: verdict.reasons.filter(
        (r) => r !== "sellable_gate_closed"),
      sellable: 0, price: null, purchasable: false,
    });
  }
  return {
    ok: true as const,
    tier: matrix.tier,
    sources: rows,
    source_count: rows.length,
    suppliable_count: rows.filter((r) => r.suppliable).length,
    switch_on_not_suppliable_count:
      rows.filter((r) => r.switch_on && !r.suppliable).length,
    sellable: 0, price: null, purchasable: false,
  };
}
