// Development progress 开发进展记录 (掌舵人 2026-12-23
// 11:15-11:20: 顺序不乱 骨架→器官→驾驶舱UI+公共会员
// 收尾→部署→开收入, 进展记录对齐): ONE dated ledger of
// development stages. Never claims deployed/sellable while
// deployment+income stay reserved pending. price=null.
import { planPackageRecord } from "./package-record-core";
import { planPackageFinalAcceptance } from "./package-final-acceptance-core";

const STAGES = [
  { key: "skeleton", label_zh: "骨架", status: "done", note_zh: "20栏目骨架全站" },
  { key: "organs", label_zh: "器官", status: "in_progress", note_zh: "20引擎上总线已部署, 器官继续长" },
  { key: "cockpit_ui", label_zh: "驾驶舱UI", status: "in_progress", note_zh: "20面板全接, 统一收尾进行中" },
  { key: "public_membership", label_zh: "公共会员", status: "in_progress", note_zh: "四档套餐(免费/入门/中级/高级)定版, 价格灵活设置待定" },
  { key: "deployment", label_zh: "部署", status: "pending_reserved", note_zh: "UI+会员收尾后才部署" },
  { key: "income", label_zh: "开收入", status: "pending_reserved", note_zh: "付费接入掌舵人到时再接" },
] as const;

export function planDevelopmentProgress() {
  const rec = planPackageRecord();
  const order = ["skeleton","organs","cockpit_ui","public_membership","deployment","income"];
  const checks = [
    { name: "order_never_scrambled", pass: STAGES.map((s)=>s.key).join() === order.join() },
    { name: "no_stage_skips_ahead", pass: STAGES.slice(4).every((s)=>s.status==="pending_reserved") },
    { name: "package_record_aligned", pass: rec.aligned && rec.price === null },
    { name: "deployment_pending_matches_record", pass: rec.entries.some((e)=>e.key==="deployment"&&e.status==="pending_reserved") },
    { name: "package_four_tiers_current", pass: planPackageFinalAcceptance().tiers.length === 4 && STAGES[3].note_zh.includes("四档") && !STAGES.some((s)=>s.note_zh.includes("三档")) },
    { name: "every_stage_labelled", pass: STAGES.every((s)=>s.label_zh.length>0 && s.note_zh.length>0) },
  ];
  const STATUS_ZH: Record<string, string> = { done: "已成", in_progress: "进行中", pending_reserved: "待掌舵人" };
  const done = STAGES.filter((s)=>s.status==="done").length;
  const inProgress = STAGES.filter((s)=>s.status==="in_progress").length;
  const pending = STAGES.filter((s)=>s.status==="pending_reserved").length;
  const current = STAGES.filter((s)=>s.status==="in_progress");
  const deployIdx = STAGES.findIndex((s)=>s.key==="deployment");
  const blockers = STAGES.slice(0, deployIdx).filter((s)=>s.status!=="done");
  const names = (xs: readonly { label_zh: string }[]) => xs.length ? xs.map((s)=>s.label_zh).join("、") : "无";
  return {
    ok: true as const,
    aligned: checks.every((c)=>c.pass),
    record_date: "2026-12-23",
    stages: STAGES.map((s)=>({ ...s, status_zh: STATUS_ZH[s.status] })),
    done_count: done,
    in_progress_count: inProgress,
    pending_count: pending,
    summary_zh: `已成 ${done} / 进行中 ${inProgress} / 待掌舵人 ${pending}`,
    current_stage_keys: current.map((s)=>s.key),
    current_stages_zh: names(current),
    deployment_blocker_keys: blockers.map((s)=>s.key),
    deployment_blockers_zh: names(blockers),
    frontier_zh: `当前进行中：${names(current)}；部署前置未成：${names(blockers)}`,
    checks,
    deployed: false,
    sellable: 0,
    price: null,
    purchasable: false,
  };
}
