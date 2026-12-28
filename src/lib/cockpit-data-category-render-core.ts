// Cockpit data-center render by category (T6, 2026-12-28):
// 19 类卡同屏显示档位门/三锁/许可, 用户一眼看懂为什么
// 看不到深数据 — 头条浅看免费开, 深看未开通标升级路,
// 已开通但锁未齐标待验真, 许可停门外单独标. Entitlement
// (tier matrix T1/T2) and supply (switch verdict T5) joined
// here for display only; rendering never fabricates supply:
// locks 0/19, supply_ready=false, sellable=0, price=null,
// facade_ready=false (截图验收欠, 不冒充门面完成).
import { planDataCategoryTierMatrix } from "./data-category-registry-core";
import { planDataSourceSwitchVerdict } from "./data-source-switch-verdict-core";

const ALLOWED = ["tier", "chosen_category_ids",
  "purchased_category_ids", "entry_category_quota",
  "sources", "columns"] as const;

function ownSnapshot(input: unknown): Record<string, unknown> | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return null;
  }
  const out: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    if (typeof key !== "string" ||
        !(ALLOWED as readonly string[]).includes(key)) return null;
    const d = Object.getOwnPropertyDescriptor(input, key)!;
    if (!d.enumerable || !("value" in d)) return null;
    out[key] = d.value;
  }
  return out;
}

const UPGRADE_ZH: Record<string, string> = {
  free: "入门自选一类深看",
  entry: "换选本类或中级按类单买",
  medium: "中级按类单买深看",
  advanced: "高级按类单买深看加接口",
};

export function planCockpitDataCategoryRender(input: unknown = {}) {
  const fail = (error: string) => ({ ok: false as const, error,
    facade_ready: false as const,
    sellable: 0, price: null, purchasable: false });
  const snap = ownSnapshot(input);
  if (!snap) return fail("invalid_category_render_input");
  let columns = 2;
  if (snap.columns !== undefined) {
    const c = snap.columns;
    if (typeof c !== "number" || !Number.isSafeInteger(c) ||
        c < 1 || c > 4) return fail("invalid_columns");
    columns = c;
  }
  const joined = planDataSourceSwitchVerdict({
    tier: snap.tier,
    chosen_category_ids: snap.chosen_category_ids,
    purchased_category_ids: snap.purchased_category_ids,
    entry_category_quota: snap.entry_category_quota,
    sources: snap.sources,
  });
  if (!joined.ok) return fail(joined.error);
  const matrix = planDataCategoryTierMatrix({
    tier: snap.tier,
    chosen_category_ids: snap.chosen_category_ids,
    purchased_category_ids: snap.purchased_category_ids,
    entry_category_quota: snap.entry_category_quota,
  });
  if (!matrix.ok) return fail(matrix.error);
  const perCat = new Map<string, { n: number; sup: number }>();
  for (const s of joined.sources) {
    const cur = perCat.get(s.category_id) ?? { n: 0, sup: 0 };
    cur.n++; if (s.suppliable) cur.sup++;
    perCat.set(s.category_id, cur);
  }
  const cards = matrix.categories.map((r) => {
    const agg = perCat.get(r.category_id) ?? { n: 0, sup: 0 };
    const gate = r.supply_blocker === "license_blocked"
      ? "license_blocked" as const
      : r.entitled_deep ? "entitled_supply_locked" as const
      : "headline_tier_locked" as const;
    return {
      category_id: r.category_id, seq: r.seq,
      label_zh: r.label_zh,
      tags_zh: r.labels.includes("us_perspective")
        ? ["美方视角"] : [],
      depth: r.depth, gate,
      badge_zh: gate === "license_blocked" ? "许可停门外"
        : gate === "entitled_supply_locked"
          ? "深看已开通·待三锁验真" : "头条浅看",
      lock_zh: "三锁未齐",
      upgrade_zh: gate === "headline_tier_locked"
        ? UPGRADE_ZH[matrix.tier] : null,
      source_count: agg.n, suppliable_count: agg.sup,
      supply_ready: false,
      sellable: 0, price: null, purchasable: false,
    };
  });
  const rows: string[][] = [];
  for (let i = 0; i < cards.length; i += columns) {
    rows.push(cards.slice(i, i + columns).map((c) => c.category_id));
  }
  const entitled = cards.filter(
    (c) => c.gate === "entitled_supply_locked").length;
  return {
    ok: true as const, tier: matrix.tier, columns,
    cards, layout: rows,
    category_count: cards.length,
    headline_count: cards.filter(
      (c) => c.gate === "headline_tier_locked").length,
    entitled_supply_locked_count: entitled,
    license_blocked_count: cards.filter(
      (c) => c.gate === "license_blocked").length,
    supply_ready_count: 0,
    locks_verified: 0, locks_total: cards.length,
    summary_zh:
      `数据中心 · ${cards.length}类 · 头条浅看` +
      `${cards.length - entitled}类 · 深看已开通待验真${entitled}类`,
    facade_ready: false as const,
    sellable: 0, price: null, purchasable: false,
  };
}
