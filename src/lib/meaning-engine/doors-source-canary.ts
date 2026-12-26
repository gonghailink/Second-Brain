// 意义引擎源灰度口径 · 真接线新功能片 (liudi-new-s2w105-1225, 2026-12-25)
//
// 管"新源/新版本灰度放量放得对不对、每档样本够不够、错误率
// 与延迟过没过线、能不能进下一档、要不要回滚、全量没全量":
// 与升级分工——升级管版本跃迁登记/批准/版本链/寿终,本片管
// 放量过程本身(档位阶梯/逐档样本与指标/晋级门/暂停/回滚判据);
// 与速率/并发分工——那两片管打多快、在飞多少,本片只答灰度
// 这一档许不许过、下一档许不许开。
// - 阶梯先登记:plannedPercents 须严格递增、每档 1..100 整数、
//   末档须为 100;坏阶梯直接抛,不许边放边编档位。实际档位
//   percent 须在登记阶梯内,阶梯外档位逐件点名 off-ladder;
//   跳档(实际档位越过未跑的登记档)逐件点名 stage-skipped,
//   不许一把跳过小流量验证。档位倒退(后一档 percent 小于
//   前一档且非回滚终态)逐件点名 percent-regression。
// - 逐档样本与指标:每档须 sampleCount/errorCount 整数且
//   0<=errorCount<=sampleCount,坏数直接抛;样本不足下限逐件
//   点名 insufficient-sample,样本不够不许拿低错误率冒充过关;
//   错误率超上限逐件点名 error-rate-exceeded;错误率超硬线
//   (hardErrorRate)判 rollbackRequired,须回滚不许继续放量;
//   p95 延迟在场超上限逐件点名 latency-exceeded,未登记延迟
//   明标 latencyRegistered=false 不垫判定。
// - 晋级门:下一档 percent 只能是阶梯中紧邻的下一档;当前档
//   未结束(endedAt 缺失)不许晋级;当前档有任一挡因不许晋级;
//   canPromote 只在开关开、当前档干净结束、且还有下一档时为
//   true。已到 100 且末档干净结束才判 promoted;未到 100 判
//   in-progress,不冒充全量完成。
// - 暂停与回滚留痕:pausedAt 须带 pauseReason+pauseEvidenceRef,
//   缺一判 pause-unproven 且暂停中 canPromote 恒 false;回滚
//   rolledBackAt 须带 rollbackReason+rollbackEvidenceRef,缺一
//   判 rollback-unproven;回滚后判 rolled-back,canPromote 恒
//   false,不许回滚后悄悄继续放量。暂停与回滚同时在场直接抛。
// - 批准与预案:approvalRef/rollbackPlanRef 缺失逐件点名
//   missing-approval/missing-rollback-plan;责任双席 ownerSeat/
//   backupSeat 双齐且不得同席,缺席/同席点名 owner-backup。
// - 时间账:档位 startedAt/endedAt 左闭右开语义下 endedAt 须
//   晚于 startedAt,倒置直接抛;档位区间重叠逐对点名
//   overlapping-stage;未来时刻直接抛;单档时长超上限逐件
//   点名 stage-overlong,不无限期挂灰度。
// - 证据必填防双计:canaryId+sourceId+evidenceRef 必填,每档
//   stageId+evidenceRef 必填,stageId 重复直接抛;无任何档位
//   登记判 unknown-no-evidence——没登记≠已灰度过关。
// - 参数全可配不写死:默认值只是口径起点不冒充定版数值;
//   坏样本下限/坏错误率/坏硬线/坏延迟上限/坏时长上限直接抛,
//   硬线须不低于错误率上限。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   (状态/逐档挡因/回滚判据照常点名)但 canPromote 恒 false、
//   passed 恒 false、断言恒抛,不垫放行。
// - 本片只判读灰度不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进灰度账
//   冒充实测。

export interface SourceCanaryStage {
  stageId: string;
  percent: number;
  startedAt: string;
  endedAt?: string;
  evidenceRef: string;
  sampleCount: number;
  errorCount: number;
  latencyP95Ms?: number;
}

export interface SourceCanaryInput {
  canaryId: string;
  sourceId: string;
  baselineVersion: string;
  canaryVersion: string;
  plannedPercents: number[];
  stages: SourceCanaryStage[];
  evidenceRef: string;
  ownerSeat?: string;
  backupSeat?: string;
  approvalRef?: string;
  rollbackPlanRef?: string;
  pausedAt?: string;
  pauseReason?: string;
  pauseEvidenceRef?: string;
  rolledBackAt?: string;
  rollbackReason?: string;
  rollbackEvidenceRef?: string;
}

export interface SourceCanaryOptions {
  enabled?: boolean;
  now?: string;
  minSamplePerStage?: number;
  maxErrorRate?: number;
  hardErrorRate?: number;
  maxLatencyP95Ms?: number;
  maxStageMs?: number;
}

export type SourceCanaryStatus =
  | "unknown-no-evidence"
  | "in-progress"
  | "blocked"
  | "promoted"
  | "paused"
  | "rolled-back";

export interface SourceCanaryStageVerdict {
  stageId: string;
  percent: number;
  sampleCount: number;
  errorRate: number | null;
  latencyRegistered: boolean;
  blockers: string[];
}

export interface SourceCanaryVerdict {
  canaryId: string;
  sourceId: string;
  status: SourceCanaryStatus;
  currentPercent: number | null;
  nextPercent: number | null;
  canPromote: boolean;
  rollbackRequired: boolean;
  passed: boolean;
  stageVerdicts: SourceCanaryStageVerdict[];
  blockers: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DEFAULT_MIN_SAMPLE = 100;
const DEFAULT_MAX_ERROR_RATE = 0.01;
const DEFAULT_HARD_ERROR_RATE = 0.05;
const DEFAULT_MAX_LATENCY_MS = 2000;
const DEFAULT_MAX_STAGE_MS = 7 * 24 * 3600 * 1000;

function parseTime(value: string, label: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`bad time ${label}: ${value}`);
  return t;
}

export function evaluateSourceCanary(
  input: SourceCanaryInput,
  options: SourceCanaryOptions = {},
): SourceCanaryVerdict {
  const enabled = options.enabled ?? false;
  const now = options.now ? parseTime(options.now, "now") : Date.now();
  const minSample = options.minSamplePerStage ?? DEFAULT_MIN_SAMPLE;
  const maxErrorRate = options.maxErrorRate ?? DEFAULT_MAX_ERROR_RATE;
  const hardErrorRate = options.hardErrorRate ?? DEFAULT_HARD_ERROR_RATE;
  const maxLatency = options.maxLatencyP95Ms ?? DEFAULT_MAX_LATENCY_MS;
  const maxStageMs = options.maxStageMs ?? DEFAULT_MAX_STAGE_MS;
  if (!Number.isInteger(minSample) || minSample <= 0) throw new Error("bad minSamplePerStage");
  if (!(maxErrorRate >= 0 && maxErrorRate <= 1)) throw new Error("bad maxErrorRate");
  if (!(hardErrorRate >= maxErrorRate && hardErrorRate <= 1)) throw new Error("bad hardErrorRate");
  if (!(maxLatency > 0)) throw new Error("bad maxLatencyP95Ms");
  if (!(maxStageMs > 0)) throw new Error("bad maxStageMs");
  if (!input.canaryId || !input.sourceId || !input.evidenceRef) {
    throw new Error("canaryId/sourceId/evidenceRef required");
  }
  if (input.baselineVersion === input.canaryVersion) {
    throw new Error("canaryVersion must differ from baselineVersion");
  }
  const ladder = input.plannedPercents;
  if (!Array.isArray(ladder) || ladder.length === 0) throw new Error("plannedPercents required");
  for (let i = 0; i < ladder.length; i++) {
    const p = ladder[i];
    if (!Number.isInteger(p) || p < 1 || p > 100) throw new Error(`bad planned percent ${p}`);
    if (i > 0 && p <= ladder[i - 1]) throw new Error("plannedPercents must strictly increase");
  }
  if (ladder[ladder.length - 1] !== 100) throw new Error("plannedPercents must end at 100");
  if (input.pausedAt && input.rolledBackAt) throw new Error("paused and rolled back both present");

  const blockers: string[] = [];
  if (!input.approvalRef) blockers.push("missing-approval");
  if (!input.rollbackPlanRef) blockers.push("missing-rollback-plan");
  if (!input.ownerSeat || !input.backupSeat || input.ownerSeat === input.backupSeat) {
    blockers.push("owner-backup");
  }
  if (input.pausedAt) {
    parseTime(input.pausedAt, "pausedAt");
    if (!input.pauseReason || !input.pauseEvidenceRef) blockers.push("pause-unproven");
  }
  if (input.rolledBackAt) {
    parseTime(input.rolledBackAt, "rolledBackAt");
    if (!input.rollbackReason || !input.rollbackEvidenceRef) blockers.push("rollback-unproven");
  }

  const stages = [...input.stages].sort(
    (a, b) => parseTime(a.startedAt, "startedAt") - parseTime(b.startedAt, "startedAt"),
  );
  const seen = new Set<string>();
  const stageVerdicts: SourceCanaryStageVerdict[] = [];
  let rollbackRequired = false;
  const seenPercents = new Set<number>();

  stages.forEach((stage, idx) => {
    if (!stage.stageId || !stage.evidenceRef) throw new Error("stageId/evidenceRef required");
    if (seen.has(stage.stageId)) throw new Error(`duplicate stageId ${stage.stageId}`);
    seen.add(stage.stageId);
    if (!Number.isInteger(stage.percent) || stage.percent < 1 || stage.percent > 100) {
      throw new Error(`bad stage percent ${stage.percent}`);
    }
    if (
      !Number.isInteger(stage.sampleCount) || stage.sampleCount < 0 ||
      !Number.isInteger(stage.errorCount) || stage.errorCount < 0 ||
      stage.errorCount > stage.sampleCount
    ) throw new Error(`bad sample/error count ${stage.stageId}`);
    const start = parseTime(stage.startedAt, "startedAt");
    if (start > now) throw new Error(`stage in future ${stage.stageId}`);
    let end: number | null = null;
    if (stage.endedAt) {
      end = parseTime(stage.endedAt, "endedAt");
      if (end <= start) throw new Error(`stage interval inverted ${stage.stageId}`);
      if (end > now) throw new Error(`stage end in future ${stage.stageId}`);
    }
    const sb: string[] = [];
    const ladderIdx = ladder.indexOf(stage.percent);
    if (ladderIdx === -1) sb.push("off-ladder");
    else {
      for (let i = 0; i < ladderIdx; i++) {
        if (!seenPercents.has(ladder[i])) { sb.push("stage-skipped"); break; }
      }
    }
    if (idx > 0 && stage.percent < stages[idx - 1].percent && !input.rolledBackAt) {
      sb.push("percent-regression");
    }
    if (idx > 0) {
      const prev = stages[idx - 1];
      const prevEnd = prev.endedAt ? parseTime(prev.endedAt, "endedAt") : null;
      if (prevEnd === null || start < prevEnd) sb.push("overlapping-stage");
    }
    if (stage.sampleCount < minSample) sb.push("insufficient-sample");
    const errorRate = stage.sampleCount === 0 ? null : stage.errorCount / stage.sampleCount;
    if (errorRate !== null && errorRate > maxErrorRate) sb.push("error-rate-exceeded");
    if (errorRate !== null && errorRate > hardErrorRate) rollbackRequired = true;
    const latencyRegistered = stage.latencyP95Ms !== undefined;
    if (latencyRegistered) {
      if (!(stage.latencyP95Ms! >= 0)) throw new Error(`bad latency ${stage.stageId}`);
      if (stage.latencyP95Ms! > maxLatency) sb.push("latency-exceeded");
    }
    const duration = (end ?? now) - start;
    if (duration > maxStageMs) sb.push("stage-overlong");
    seenPercents.add(stage.percent);
    stageVerdicts.push({
      stageId: stage.stageId,
      percent: stage.percent,
      sampleCount: stage.sampleCount,
      errorRate,
      latencyRegistered,
      blockers: sb,
    });
    for (const b of sb) blockers.push(`${b}:${stage.stageId}`);
  });

  const last = stages[stages.length - 1];
  const currentPercent = last ? last.percent : null;
  const lastVerdict = stageVerdicts[stageVerdicts.length - 1];
  const ladderIdx = currentPercent === null ? -1 : ladder.indexOf(currentPercent);
  const nextPercent =
    ladderIdx >= 0 && ladderIdx < ladder.length - 1 ? ladder[ladderIdx + 1] : null;

  let status: SourceCanaryStatus;
  if (stages.length === 0) status = "unknown-no-evidence";
  else if (input.rolledBackAt) status = "rolled-back";
  else if (input.pausedAt) status = "paused";
  else if (blockers.length > 0 || rollbackRequired) status = "blocked";
  else if (currentPercent === 100 && last.endedAt) status = "promoted";
  else status = "in-progress";

  const canPromote = Boolean(
    enabled &&
    !input.pausedAt &&
    !input.rolledBackAt &&
    !rollbackRequired &&
    blockers.length === 0 &&
    last?.endedAt &&
    lastVerdict?.blockers.length === 0 &&
    nextPercent !== null,
  );
  const passed = Boolean(enabled && status === "promoted" && blockers.length === 0 && !rollbackRequired);

  return {
    canaryId: input.canaryId,
    sourceId: input.sourceId,
    status,
    currentPercent,
    nextPercent,
    canPromote,
    rollbackRequired,
    passed,
    stageVerdicts,
    blockers,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceCanaryPromotable(
  input: SourceCanaryInput,
  options: SourceCanaryOptions = {},
): SourceCanaryVerdict {
  const verdict = evaluateSourceCanary(input, options);
  if (!verdict.canPromote) {
    throw new Error(
      `canary not promotable status=${verdict.status} blockers=${verdict.blockers.join(",") || "none"}`,
    );
  }
  return verdict;
}
