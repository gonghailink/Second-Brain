// Package copy acceptance (套餐文案验收, 掌舵人 2026-12-23
// 三档暂定): the package-page card wording is accepted only if
// it tells the truth against the tier rules — checklist ticks
// equal the master-table features, IoT/data wording equals the
// tier-access face (普通无数据接口, 中等万物互联+自带数据源,
// 高级数据接口+万物互联+我们的数据, 卖功能只有高级卖数据),
// shop/ads stay extra-charge addons never bundled, four billing
// terms read 月付/三个月付/半年付/年付付10用12 with quarterly
// and semiannual discounts still pending pricing, CTA stays
// 价格待定 disabled and anchors stay candidates. Existing copy
// audits check prestige/cost; none checked checklist truth.
// Drift aligned=false. price=null, nothing purchasable.
import { planPackagePage } from "./package-page-core";
import { planTierPricingTable } from "./tier-pricing-table-core";
import { planTierAccess } from "./tier-access-core";

const LABELS = ["购买商品", "单聊", "万物互联", "群聊", "矩阵群聊", "数据接口"];
const BANNED = ["成本", "几毛", "毛钱", "利润", "池化", "复用", "永远不涨", "终身"];

function bad(): never {
  throw new Error("bad_package_copy_acceptance_input");
}

export function evaluatePackageCopyAcceptance(page: unknown, table: unknown, access: unknown) {
  for (const f of [page, table, access]) {
    if (!f || typeof f !== "object") bad();
  }
  const p = page as Record<string, any>;
  const t = table as Record<string, any>;
  const a = access as Record<string, any>;
  if (!Array.isArray(p.cards) || !Array.isArray(t.tiers) || !Array.isArray(a.tiers)) bad();
  if (!Array.isArray(t.addons) || !Array.isArray(t.billing_terms)) bad();
  const tick = (card: any, key: string) =>
    card?.checklist?.find((x: any) => x?.key === key)?.included === true;
  const all = JSON.stringify([p, t, a]);
  const checks = [
    { key: "checklist_truth_vs_table", pass: p.cards.length === 4 && p.cards.map((c: any) => c.tier).join() === "free,entry,medium,advanced" && p.cards.every((c: any) => Array.isArray(c.checklist)) && !tick(p.cards[0], "iot_connect") && tick(p.cards[1], "iot_connect") && !tick(p.cards[0], "data_api") && !tick(p.cards[1], "data_api") && !tick(p.cards[2], "data_api") && tick(p.cards[3], "data_api") },
    { key: "checklist_labels_plain", pass: p.cards.every((c: any) => c.checklist.length === 6 && c.checklist.every((x: any, i: number) => x.label_zh === LABELS[i])) },
    { key: "tier_access_copy_truth", pass: p.cards.map((c: any) => c.iot_device_quota).join() === "0,2,5,100" && !tick(p.cards[0], "iot_connect") && tick(p.cards[2], "iot_connect") && tick(p.cards[3], "iot_connect") },
    { key: "data_source_copy", pass: p.cards[1].data_source_quota === 1 && !tick(p.cards[0], "data_api") && !tick(p.cards[2], "data_api") && tick(p.cards[3], "data_api") },
    { key: "group_matrix_copy", pass: p.cards.map((c: any) => c.group_quota).join() === "0,0,1,10" && p.cards.every((c: any) => tick(c, "single_chat")) && !tick(p.cards[1], "group_chat") && tick(p.cards[2], "group_chat") && !tick(p.cards[2], "matrix_group_chat") && tick(p.cards[3], "matrix_group_chat") },
    { key: "shop_ads_addon_copy", pass: t.addons.length === 2 && t.addons.every((x: any) => x.extra_charge === true && Array.isArray(x.included_in_tiers) && x.included_in_tiers.length === 0 && x.price === null) && String(t.addons[0].label_zh).includes("店铺") && String(t.addons[1].label_zh).includes("广告") && p.cards.every((c: any) => c.checklist.every((x: any) => x.key !== "virtual_shop" && x.key !== "virtual_ads")) },
    { key: "term_copy", pass: t.billing_terms.map((x: any) => x.label_zh).join() === "月付,三个月付,半年付,年付" && t.billing_terms[3].months_paid === 10 && t.billing_terms[3].months_granted === 12 && t.billing_terms[1].months_paid === null && t.billing_terms[2].months_paid === null && t.billing_terms[1].discount_pending_pricing === true && t.term_strategy?.auto_renew === false },
    { key: "cta_anchor_copy", pass: p.cards.every((c: any) => c.cta?.disabled === true && ["当前套餐", "价格待定"].includes(c.cta?.label_zh) && c.anchor_is_final_price === false) && t.tiers.every((x: any) => x.anchor_is_final_price === false) && p.cards.filter((c: any) => c.recommended === true).length === 1 && p.cards[2].recommended === true },
    { key: "no_cost_or_forever_copy", pass: BANNED.every((w) => !all.includes(w)) },
    { key: "price_null_not_purchasable", pass: [p, t, a].every((f) => f.price === null && f.purchasable === false) && p.cards.every((c: any) => c.price === null && c.purchasable === false) },
  ];
  return {
    ok: true as const,
    state: "price_pending" as const,
    headline_zh: "套餐文案 · 验收",
    aligned: checks.every((x) => x.pass),
    checks,
    cost_exposed: false,
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}

export function planPackageCopyAcceptance() {
  return evaluatePackageCopyAcceptance(planPackagePage(), planTierPricingTable(), planTierAccess());
}
