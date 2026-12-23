// Development progress record 开发进展总记录 (掌舵人 2026-12-23
// 11:15-11:20: 顺序不乱 骨架→器官→驾驶舱UI+公共会员收尾→
// 部署→开收入, 进展记录对齐好): ONE dated total record of
// the five development stages with honest status per stage.
// Deployment and income stay pending_reserved until cockpit UI
// + public membership finish and the helmsman nods — the order
// guard below fails if a later stage claims done early.
// Cross-checked against cockpit finish record + package record
// over assembled backends. price=null, deployed=false.
import type { UiBackends } from "./cockpit-ui-api-core";
import { planCockpitFinishRecord } from "./cockpit-finish-record-core";
import { planPackageRecord } from "./package-record-core";
import { planPackageFinalAcceptance } from "./package-final-acceptance-core";

const STAGES = [
  { key: "skeleton", label_zh: "骨架", order: 1, date: "2026-12-22", status: "done", summary_zh: "20栏目骨架全立, 接口+功能+权限先行", evidence: "docs/skeleton 20栏目" },
  { key: "organs", label_zh: "器官", order: 2, date: "2026-12-22", status: "in_progress", summary_zh: "20引擎模块化整合总线已部署确认, 器官继续长", evidence: "gw /engines 掌舵人18:50确认" },
  { key: "cockpit_ui_membership", label_zh: "驾驶舱UI+公共会员收尾", order: 3, date: "2026-12-23", status: "in_progress", summary_zh: "驾驶舱20面板全接+套餐四档定版, UI与公共会员收尾中", evidence: "12:23里程碑+四档16:04定版CMD061" },
  { key: "deployment", label_zh: "部署", order: 4, date: "2026-12-23", status: "pending_reserved", summary_zh: "UI+会员收尾后才部署, 等掌舵人点头", evidence: "掌舵人11:15-11:20顺序令" },
  { key: "income", label_zh: "开收入", order: 5, date: "2026-12-23", status: "pending_reserved", summary_zh: "部署后开收入, 价格未定付费未接", evidence: "掌舵人12:12先开发" },
] as const;

export function planDevelopmentProgressRecord(backends: UiBackends) {
  const fin = planCockpitFinishRecord(backends);
  const pkg = planPackageRecord();
  const rank = (s: string) => (s === "done" ? 2 : s === "in_progress" ? 1 : 0);
  const orderGuard = STAGES.every((s, i) => i === 0 || rank(s.status) <= rank(STAGES[i - 1].status) || STAGES[i - 1].status === "done");
  const checks = [
    { name: "five_stages_ordered", pass: STAGES.length === 5 && STAGES.every((s, i) => s.order === i + 1) },
    { name: "order_never_skips", pass: orderGuard && STAGES[3].status === "pending_reserved" && STAGES[4].status === "pending_reserved" },
    { name: "finish_record_aligned", pass: fin.aligned && fin.checks.every((c) => c.pass) },
    { name: "package_record_aligned", pass: pkg.aligned && pkg.checks.every((c) => c.pass) },
    { name: "package_four_tiers_current", pass: planPackageFinalAcceptance().tiers.length === 4 && STAGES[2].summary_zh.includes("四档") && !STAGES.some((s)=>s.summary_zh.includes("三档")) },
    { name: "every_stage_dated_evidenced", pass: STAGES.every((s) => s.date.length === 10 && s.summary_zh.length > 0 && s.evidence.length > 0) },
    { name: "price_null_not_deployed", pass: fin.price === null && fin.purchasable === false && fin.deployed === false },
  ];
  const STATUS_ZH: Record<string, string> = { done: "已成", in_progress: "进行中", pending_reserved: "待掌舵人" };
  const done = STAGES.filter((s) => s.status === "done").length;
  const inProgress = STAGES.filter((s) => s.status === "in_progress").length;
  const pending = STAGES.filter((s) => s.status === "pending_reserved").length;
  const deployIdx = STAGES.findIndex((s) => s.key === "deployment");
  const blockers = STAGES.slice(0, deployIdx).filter((s) => s.status !== "done");
  return {
    ok: true as const,
    aligned: checks.every((c) => c.pass),
    record_date: "2026-12-23",
    stages: STAGES.map((s) => ({ ...s, status_zh: STATUS_ZH[s.status] })),
    done_count: done,
    in_progress_count: inProgress,
    pending_count: pending,
    summary_zh: `已成 ${done} / 进行中 ${inProgress} / 待掌舵人 ${pending}`,
    current_stage: "cockpit_ui_membership",
    current_stage_zh: STAGES.find((s) => s.key === "cockpit_ui_membership")!.label_zh,
    deployment_blocker_keys: blockers.map((s) => s.key),
    deployment_blockers_zh: blockers.length ? blockers.map((s) => s.label_zh).join("、") : "无",
    checks,
    price: null,
    purchasable: false,
    deployed: false,
  };
}
