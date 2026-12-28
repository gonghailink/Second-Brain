// Package record 套餐定版记录 (掌舵人 2026-12-23 13:06 暂定
// 套餐 / 13:08 高等10G / 时效四档先收未来钱): ONE dated
// ledger of every package ruling — what was settled, by whom,
// and what stays reserved pending (final price / payment
// opening / deployment). Cross-checked against the final
// acceptance face so the record can never claim more than
// the faces prove. Cost never exposed; price=null.
import { planPackageFinalAcceptance } from "./package-final-acceptance-core";

const ENTRIES = [
  { key: "three_tiers", date: "2026-12-23", ruling_zh: "普通免费单聊 / 中等万物互联 / 高等数据接口+万物互联", source: "掌舵人 12:43-12:47", status: "settled" },
  { key: "capacity_4m_1g_10g", date: "2026-12-23", ruling_zh: "容量普通4M / 中等1G / 高等10G 池化复用显示大方", source: "掌舵人 12:16-13:08", status: "settled" },
  { key: "groups_0_1_10", date: "2026-12-23", ruling_zh: "群聊普通0 / 中等1群 / 高等10群矩阵, 单聊免费群聊付费", source: "掌舵人 12:47-12:55", status: "settled" },
  { key: "data_source_tiers", date: "2026-12-23", ruling_zh: "中等自带数据源 / 高等还可用我们的数据", source: "掌舵人 12:56-12:59", status: "settled" },
  { key: "sell_function_data_secret", date: "2026-12-23", ruling_zh: "卖功能, 只有高级用户才卖数据, 数据是世界的秘密", source: "掌舵人 12:59", status: "settled" },
  { key: "shop_ads_extra", date: "2026-12-23", ruling_zh: "虚拟世界店铺和广告位另外收费, 普通用户只可购买商品", source: "掌舵人 12:41-12:42", status: "settled" },
  { key: "tencent_switch_fusion", date: "2026-12-23", ruling_zh: "腾讯类型会员开关融合进三档, 不另搞一套", source: "掌舵人 12:50", status: "settled" },
  { key: "price_strategy", date: "2026-12-23", ruling_zh: "价格按发达国家水平和大厂参考定有竞争力, 生根离不开再升价", source: "掌舵人 13:06", status: "settled" },
  { key: "term_ladder", date: "2026-12-23", ruling_zh: "时效月付/三个月付/半年付/年付四档, 年付先收未来钱", source: "掌舵人 13:22-13:28", status: "settled" },
  { key: "details_8", date: "2026-12-23", ruling_zh: "8件细则指挥官裁定六弟全收对齐", source: "CMD053/LIUDI080", status: "settled" },
  { key: "final_price", date: "2026-12-23", ruling_zh: "最终价格未定, 锚中等二三十/高等五六十美刀仅候选", source: "掌舵人保留", status: "pending_reserved" },
  { key: "payment_opening", date: "2026-12-23", ruling_zh: "付费接入掌舵人到时再接, 先开发", source: "掌舵人 12:12", status: "pending_reserved" },
  { key: "deployment", date: "2026-12-23", ruling_zh: "驾驶舱UI+公共会员收尾后才部署, 顺序不乱", source: "掌舵人 11:15-11:20", status: "pending_reserved" },
] as const;

export function planPackageRecord() {
  const fin = planPackageFinalAcceptance();
  const settled = ENTRIES.filter((e) => e.status === "settled");
  const pending = ENTRIES.filter((e) => e.status === "pending_reserved");
  const checks = [
    { name: "final_acceptance_aligned", pass: fin.aligned && fin.checks.every((c) => c.pass) },
    { name: "record_pending_matches_acceptance", pass: pending.map((e) => e.key).join() === fin.pending.join() },
    { name: "settled_at_least_8", pass: settled.length >= 8 },
    { name: "every_entry_dated_sourced", pass: ENTRIES.every((e) => e.date === "2026-12-23" && e.ruling_zh.length > 0 && e.source.length > 0) },
    { name: "no_duplicate_keys", pass: new Set(ENTRIES.map((e) => e.key)).size === ENTRIES.length },
    { name: "cost_never_exposed", pass: !ENTRIES.some((e) => /成本几毛|几毛钱/.test(e.ruling_zh)) },
    { name: "price_null", pass: fin.price === null && fin.purchasable === false },
  ];
  return {
    ok: true as const,
    aligned: checks.every((c) => c.pass),
    record_date: "2026-12-23",
    entries: ENTRIES.map((e) => ({ ...e })),
    settled_count: settled.length,
    pending_count: pending.length,
    checks,
    cost_exposed: false,
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}
