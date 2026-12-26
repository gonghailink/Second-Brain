// 数据源自动化获取农场+引擎管线升级接线口径 · 自动化获取升级第十四片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收
//  · liudi-auto-s1w31-1225)
//
// 本片只建接线汇总口径模型(纯内存状态机),不真跑、不碰 D1、不推仓:
// - 农场(farm):定时器一天四跑,自动推 GitHub 湖;每跑回报须带推湖证据,
//   无推湖证据的「成功」不算成功,进偏差清单,不垫数。
// - 引擎管线(engine-pipeline):CF Worker 每日一跑 D1 五表;五表须逐表
//   回报,成功须五表齐,缺表记部分成功并进偏差,不冒充全跑完。
//   五表表名本席无证据,不编造:只记表槽位 1-5,表名由登记方给。
// - 总线触发汇总:两条现役例程的跑次/成败/未销偏差汇总成一份总线面,
//   只经 gw 总线汇总上报,不直连农场/管线;任一例程从未成功跑过、
//   或有未销偏差,汇总恒标 blocked 并逐项点名,不冒充接线闭环。
// - 默认关 fail-closed(enabled 默认 false):关着时回报登记/汇总断言
//   直接抛、汇总恒 blocked,不因接线模型建成自动真跑。
// - 回报记账不是真跑:本片不提供抓取/推送/管线执行函数,真跑仍归
//   现役农场与引擎管线;重复 runId 拒绝,不重复记账刷跑次。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type FarmPipelineRoutineKind = 'farm' | 'engine-pipeline';

export type FarmPipelineRunOutcome = 'success' | 'partial' | 'failed';

export interface FarmPipelineRunReport {
  routine: FarmPipelineRoutineKind;
  runId: string;
  /** 回报时刻(机器侧给);本片不钉真实钟点。 */
  reportedAt: string;
  /** 机器侧自报结果;与证据对不上时以证据为准降级记账。 */
  claimedOutcome: FarmPipelineRunOutcome;
  /** 证据指针必填:农场为推湖证据,管线为五表回报证据。 */
  evidenceRef: string;
  /** 农场:本跑推湖批次数;管线:恒 null。 */
  lakePushBatches: number | null;
  /** 管线:本跑已回报表槽位(1-5 去重);农场:恒空。 */
  reportedTableSlots: readonly number[];
}

export interface FarmPipelineDeviation {
  routine: FarmPipelineRoutineKind;
  runId: string;
  kind:
    | 'farm-success-without-lake-push'
    | 'pipeline-success-missing-tables'
    | 'run-partial'
    | 'run-failed';
  detail: string;
  at: string;
  resolvedAt: string | null;
}

export interface FarmPipelineWire {
  enabled: boolean;
  /** 已登记回报,按 runId 去重。 */
  reports: Map<string, FarmPipelineRunReport>;
  deviations: FarmPipelineDeviation[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface FarmPipelineRoutineSummary {
  routine: FarmPipelineRoutineKind;
  runsPerDay: number;
  target: 'github-lake' | 'd1-five-tables';
  totalRuns: number;
  successRuns: number;
  partialRuns: number;
  failedRuns: number;
  lastReportedAt: string | null;
  openDeviations: number;
}

export interface FarmPipelineBusSummary {
  /** 只经 gw 总线汇总上报,不直连农场/管线。 */
  route: 'gw_bus';
  /** 两例程都至少成功跑过一次且无未销偏差且开关开,才不 blocked。 */
  blocked: boolean;
  blockedReasons: string[];
  farm: FarmPipelineRoutineSummary;
  enginePipeline: FarmPipelineRoutineSummary;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const ROUTINE_SPEC: Record<
  FarmPipelineRoutineKind,
  { runsPerDay: number; target: 'github-lake' | 'd1-five-tables' }
> = {
  farm: { runsPerDay: 4, target: 'github-lake' },
  'engine-pipeline': { runsPerDay: 1, target: 'd1-five-tables' },
};

/** 引擎管线每日跑的表数(指挥官 16:14 口径);表名不编造,只记槽位。 */
export const ENGINE_PIPELINE_TABLE_COUNT = 5;

export function createFarmPipelineWire(enabled = false): FarmPipelineWire {
  return {
    enabled,
    reports: new Map(),
    deviations: [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 真跑/汇总前断言:开关关直接抛,本片不提供真跑函数。 */
export function assertFarmPipelineWireAllowed(wire: FarmPipelineWire): void {
  if (!wire.enabled) {
    throw new Error('auto-acquire-farm-pipeline-wire: wire disabled (fail-closed), no run');
  }
}

function validateReport(report: FarmPipelineRunReport): FarmPipelineRunReport {
  if (!report.runId.trim()) {
    throw new Error('auto-acquire-farm-pipeline-wire: runId required');
  }
  if (!report.evidenceRef.trim()) {
    throw new Error('auto-acquire-farm-pipeline-wire: evidenceRef required, no report without evidence');
  }
  if (!Number.isFinite(Date.parse(report.reportedAt))) {
    throw new Error(`auto-acquire-farm-pipeline-wire: invalid reportedAt ${report.reportedAt}`);
  }
  if (report.routine === 'farm') {
    if (report.lakePushBatches !== null
      && (!Number.isInteger(report.lakePushBatches) || report.lakePushBatches < 0)) {
      throw new Error('auto-acquire-farm-pipeline-wire: lakePushBatches must be a non-negative integer or null');
    }
    if (report.reportedTableSlots.length > 0) {
      throw new Error('auto-acquire-farm-pipeline-wire: farm report must not carry table slots');
    }
    return { ...report, reportedTableSlots: [] };
  }
  if (report.lakePushBatches !== null) {
    throw new Error('auto-acquire-farm-pipeline-wire: pipeline report must not carry lakePushBatches');
  }
  const slots = [...new Set(report.reportedTableSlots)];
  for (const slot of slots) {
    if (!Number.isInteger(slot) || slot < 1 || slot > ENGINE_PIPELINE_TABLE_COUNT) {
      throw new Error(`auto-acquire-farm-pipeline-wire: table slot out of range 1-${ENGINE_PIPELINE_TABLE_COUNT}: ${slot}`);
    }
  }
  return { ...report, reportedTableSlots: slots.sort((a, b) => a - b) };
}

/** 以证据为准的实际结果:自报成功但证据不齐,降级 partial 并进偏差。 */
export function effectiveFarmPipelineOutcome(
  report: FarmPipelineRunReport,
): FarmPipelineRunOutcome {
  if (report.claimedOutcome !== 'success') return report.claimedOutcome;
  if (report.routine === 'farm') {
    return (report.lakePushBatches ?? 0) > 0 ? 'success' : 'partial';
  }
  return new Set(report.reportedTableSlots).size >= ENGINE_PIPELINE_TABLE_COUNT
    ? 'success'
    : 'partial';
}

/**
 * 登记一跑回报:只记账不真跑。默认关直接抛;重复 runId 拒绝不刷跑次;
 * 自报成功证据不齐(农场无推湖/管线缺表)降级 partial 并逐项进偏差;
 * partial/failed 本身也进偏差清单等指挥官验收,不藏。
 */
export function registerFarmPipelineRunReport(
  wire: FarmPipelineWire,
  report: FarmPipelineRunReport,
): FarmPipelineRunOutcome {
  assertFarmPipelineWireAllowed(wire);
  const normalized = validateReport(report);
  if (wire.reports.has(normalized.runId)) {
    throw new Error(`auto-acquire-farm-pipeline-wire: duplicate runId ${normalized.runId}`);
  }
  wire.reports.set(normalized.runId, normalized);
  const effective = effectiveFarmPipelineOutcome(normalized);
  const deviate = (kind: FarmPipelineDeviation['kind'], detail: string) => {
    wire.deviations.push({
      routine: normalized.routine,
      runId: normalized.runId,
      kind,
      detail,
      at: normalized.reportedAt,
      resolvedAt: null,
    });
  };
  if (normalized.claimedOutcome === 'success' && effective === 'partial') {
    if (normalized.routine === 'farm') {
      deviate('farm-success-without-lake-push', '农场自报成功但无推湖批次证据,降级 partial');
    } else {
      const missing = [1, 2, 3, 4, 5]
        .filter((slot) => !normalized.reportedTableSlots.includes(slot));
      deviate('pipeline-success-missing-tables', `管线自报成功但五表缺槽位:${missing.join(',')},降级 partial`);
    }
  } else if (effective === 'partial') {
    deviate('run-partial', `${normalized.routine} 本跑部分成功,待偏差验收`);
  } else if (effective === 'failed') {
    deviate('run-failed', `${normalized.routine} 本跑失败,待偏差验收`);
  }
  return effective;
}

/** 偏差验收销账:指挥官逐项销;未销恒可见,重复销直接抛。 */
export function resolveFarmPipelineDeviation(
  wire: FarmPipelineWire,
  index: number,
  resolvedAt: string,
): void {
  const deviation = wire.deviations[index];
  if (!deviation) {
    throw new Error(`auto-acquire-farm-pipeline-wire: no deviation at ${index}`);
  }
  if (deviation.resolvedAt !== null) {
    throw new Error(`auto-acquire-farm-pipeline-wire: deviation ${index} already resolved`);
  }
  deviation.resolvedAt = resolvedAt;
}

function summarizeRoutine(
  wire: FarmPipelineWire,
  routine: FarmPipelineRoutineKind,
): FarmPipelineRoutineSummary {
  const reports = [...wire.reports.values()].filter((r) => r.routine === routine);
  const count = (outcome: FarmPipelineRunOutcome) =>
    reports.filter((r) => effectiveFarmPipelineOutcome(r) === outcome).length;
  const last = reports.reduce<string | null>(
    (acc, r) => (acc === null || r.reportedAt > acc ? r.reportedAt : acc),
    null,
  );
  return {
    routine,
    runsPerDay: ROUTINE_SPEC[routine].runsPerDay,
    target: ROUTINE_SPEC[routine].target,
    totalRuns: reports.length,
    successRuns: count('success'),
    partialRuns: count('partial'),
    failedRuns: count('failed'),
    lastReportedAt: last,
    openDeviations: wire.deviations
      .filter((d) => d.routine === routine && d.resolvedAt === null).length,
  };
}

/**
 * 总线触发汇总:两例程跑次/成败/未销偏差汇总成一份总线面。
 * 开关关、任一例程从未成功、或有未销偏差,恒 blocked 并逐项点名;
 * 汇总不 blocked 也只是接线口径对平,不等于已真跑/送达/闭环。
 */
export function summarizeFarmPipelineForBus(
  wire: FarmPipelineWire,
): FarmPipelineBusSummary {
  const farm = summarizeRoutine(wire, 'farm');
  const enginePipeline = summarizeRoutine(wire, 'engine-pipeline');
  const blockedReasons: string[] = [];
  if (!wire.enabled) blockedReasons.push('接线开关关(fail-closed)');
  if (farm.successRuns === 0) blockedReasons.push('农场尚无成功推湖跑次回报');
  if (enginePipeline.successRuns === 0) blockedReasons.push('引擎管线尚无五表齐成功跑次回报');
  const open = farm.openDeviations + enginePipeline.openDeviations;
  if (open > 0) blockedReasons.push(`未销偏差 ${open} 项,待指挥官验收`);
  return {
    route: 'gw_bus',
    blocked: blockedReasons.length > 0,
    blockedReasons,
    farm,
    enginePipeline,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export const AUTO_ACQUIRE_FARM_PIPELINE_WIRE_SNAPSHOT = {
  upgradeRule: 'existing-farm+engine-pipeline-upgraded-to-bus-trigger+membership-switch+deviation-acceptance',
  farm: { runsPerDay: 4, target: 'github-lake', successRule: 'lake-push-evidence-required' },
  enginePipeline: {
    runsPerDay: 1,
    target: 'd1-five-tables',
    tableCount: ENGINE_PIPELINE_TABLE_COUNT,
    tableNames: 'supplied-by-registrar-not-invented',
    successRule: 'all-five-table-slots-reported',
  },
  busSummaryRule: 'gw-bus-only-blocked-until-both-routines-succeed-and-deviations-resolved',
  reportRule: 'evidence-required-duplicate-runId-rejected-claimed-success-downgraded-without-evidence',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
