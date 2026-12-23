// Cockpit finish record 驾驶舱收尾记录 (掌舵人 2026-12-23
// 11:15-11:20 顺序不乱: 骨架→器官→驾驶舱UI+公共会员收尾→
// 部署→开收入; 20栏目面板全接 12:23): ONE dated ledger of
// what the cockpit finishing settled — columns, charts, UI
// polish, true signals, package 定版 — and what stays reserved
// pending (deployment / final price / payment / call opening).
// Cross-checked against the final acceptance face over the
// actually assembled backends, so the record can never claim
// more than the faces prove. price=null, deployed=false.
import type { UiBackends } from "./cockpit-ui-api-core";
import { planCockpitFinalAcceptance } from "./cockpit-final-acceptance-core";
import { planPackageRecord } from "./package-record-core";
import { planPackageFinalAcceptance } from "./package-final-acceptance-core";

const ENTRIES = [
  { key: "columns_20_panels", date: "2026-12-23", ruling_zh: "20栏目面板面全接, 白名单与面板节点与注入后端三面对账", source: "12:23 里程碑", status: "settled" },
  { key: "admin_superset", date: "2026-12-23", ruling_zh: "管理员功能超集亲用同路, 禁功能倒挂", source: "掌舵人 2026-12-19", status: "settled" },
  { key: "chart_twelve_two_kinds", date: "2026-12-23", ruling_zh: "线图两类十二图自选, 八维判定色+来源新鲜度必带", source: "掌舵人 2026-12-19", status: "settled" },
  { key: "ui_unified_polish", date: "2026-12-23", ruling_zh: "UI统一收尾: 移动/无障碍/暗色/加载性能/离线提示", source: "12:25-12:43 施工", status: "settled" },
  { key: "presence_true_signal", date: "2026-12-23", ruling_zh: "双头像只认真实信号, 不冒充努力工作中, 2分钟轮询不冒充真实时", source: "11:49 施工", status: "settled" },
  { key: "weather_honest", date: "2026-12-23", ruling_zh: "天气真源无钥匙, 取不到不造假温度", source: "11:39 施工", status: "settled" },
  { key: "sounds_voice_user_click", date: "2026-12-23", ruling_zh: "操作声音默认关用户开关, 语音输入只认用户点击不自动发送", source: "11:35-11:40 施工", status: "settled" },
  { key: "package_record_aligned", date: "2026-12-23", ruling_zh: "套餐四档定版记录与驾驶舱套餐区对齐, 时效四档先收未来钱", source: "掌舵人 16:04四档/13:22时效", status: "settled" },
  { key: "panel_contract_gw_only", date: "2026-12-23", ruling_zh: "面板只认总线契约, 不直连库不持钥匙不开平行通道", source: "总线神经定版", status: "settled" },
  { key: "call_off_reserved", date: "2026-12-23", ruling_zh: "通话面灰显占位含管理员全关, 开通四闸齐才拨", source: "掌舵人 2026-12-20", status: "settled" },
  { key: "deployment", date: "2026-12-23", ruling_zh: "驾驶舱UI+公共会员收尾后才部署, 顺序不乱", source: "掌舵人 11:15-11:20", status: "pending_reserved" },
  { key: "final_price", date: "2026-12-23", ruling_zh: "最终价格未定, 锚仅候选", source: "掌舵人保留", status: "pending_reserved" },
  { key: "payment_opening", date: "2026-12-23", ruling_zh: "付费接入掌舵人到时再接, 先开发", source: "掌舵人 12:12", status: "pending_reserved" },
  { key: "call_opening", date: "2026-12-23", ruling_zh: "通话开通等掌舵人令+主机实价+全成本账+合规清单", source: "掌舵人 2026-12-20", status: "pending_reserved" },
] as const;

export function planCockpitFinishRecord(backends: UiBackends) {
  const fin = planCockpitFinalAcceptance(backends);
  const pkg = planPackageRecord();
  const settled = ENTRIES.filter((e) => e.status === "settled");
  const pending = ENTRIES.filter((e) => e.status === "pending_reserved");
  const checks = [
    { name: "final_acceptance_aligned", pass: fin.aligned && fin.checks.every((c) => c.pass) },
    { name: "record_pending_matches_acceptance", pass: pending.map((e) => e.key).join() === fin.pending.join() },
    { name: "package_record_aligned", pass: pkg.aligned && pkg.checks.every((c) => c.pass) },
    { name: "package_four_tiers_current", pass: planPackageFinalAcceptance().tiers.length === 4 && ENTRIES.some((e)=>e.key==="package_record_aligned" && e.ruling_zh.includes("四档")) && !ENTRIES.some((e)=>e.ruling_zh.includes("三档套餐")) },
    { name: "settled_at_least_8", pass: settled.length >= 8 },
    { name: "every_entry_dated_sourced", pass: ENTRIES.every((e) => e.date === "2026-12-23" && e.ruling_zh.length > 0 && e.source.length > 0) },
    { name: "no_duplicate_keys", pass: new Set(ENTRIES.map((e) => e.key)).size === ENTRIES.length },
    { name: "price_null_not_deployed", pass: fin.price === null && fin.purchasable === false && fin.deployed === false },
  ];
  return {
    ok: true as const,
    aligned: checks.every((c) => c.pass),
    record_date: "2026-12-23",
    entries: ENTRIES.map((e) => ({ ...e })),
    settled_count: settled.length,
    pending_count: pending.length,
    checks,
    price: null,
    purchasable: false,
    deployed: false,
  };
}
