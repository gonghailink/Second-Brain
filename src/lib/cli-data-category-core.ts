// CLI data category face (T7, mesh/design/
// data-category-tier-map-20261228.md): CLI organs/whoami
// carry the 19 data categories with the SAME tier gate as
// membership — CLI is a developer face of the bus organ,
// no separate charge or permission (掌舵人 2026-12-27 CLI
// 定版). Entitlement != supply: locks 0/19, SIPRI licence
// stopped, every row supply_ready=false; strategist API
// never sold, call/matrix OFF_RESERVED, sellable=0.
import { planDataCategoryTierMatrix } from
  "./data-category-registry-core";

const ALLOWED = ["tier", "chosen_category_ids",
  "purchased_category_ids", "entry_category_quota"];

// Own enumerable data-descriptor snapshot, read once:
// inherited/hidden read absent, accessors never invoked,
// ghost/symbol keys reject whole input (incl. sellable).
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

export function planCliDataCategories(input: unknown = {}) {
  const fail = (error: string) => ({ ok: false as const, error,
    organ: "data" as const, sellable: 0, price: null,
    purchasable: false, charging: false });
  const snap = ownSnapshot(input);
  if (!snap) return fail("invalid_cli_data_input");
  const matrix = planDataCategoryTierMatrix(snap);
  if (!matrix.ok) return fail(matrix.error);
  return {
    ok: true as const,
    // whoami/organs shape: tier gate identical to membership.
    whoami: { tier: matrix.tier, sellable: 0,
      charging: false },
    organs: [{
      organ: "data" as const, tier: matrix.tier,
      entry_category_quota: matrix.entry_category_quota,
      category_count: matrix.category_count,
      deep_entitled_count: matrix.deep_entitled_count,
      supply_ready_count: 0,
      locks_verified: matrix.locks_verified,
      locks_total: matrix.locks_total,
      categories: matrix.categories.map((r) => ({
        category_id: r.category_id, seq: r.seq,
        label_zh: r.label_zh, labels: [...r.labels],
        depth: r.depth, entitled_deep: r.entitled_deep,
        api: r.api, supply_ready: false,
        supply_blocker: r.supply_blocker,
        price: null, purchasable: false,
      })),
    },
    // Reserved/never-sold faces stay hard off in CLI too.
    { organ: "strategist" as const, state: "never_sold" as const },
    { organ: "call" as const, state: "off_reserved" as const },
    { organ: "matrix" as const, state: "off_reserved" as const }],
    sellable: 0, price: null, purchasable: false,
    charging: false,
  };
}
