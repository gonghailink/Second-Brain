// 数据源自动化获取引擎管线日跑回执口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收——引擎管线
//  CF Worker 每日一跑 D1 五表 · liudi-new-s5w154-1225)
//
// 本片只建引擎管线日跑回执口径模型(纯内存状态机),不真跑、不碰 D1、不推仓:
// - 与第十四片 farm-pipeline-wire 分工:那片管两例程接线汇总(管线只报
//   已回报槽位清单),本片管管线逐日一跑的回执账——每天一张回执,
//   回执内 D1 五表逐槽(1-5)一张槽位回执,缺槽逐项点名,
//   五槽齐且逐槽成功才算当日回执干净,不拿跑次数垫当日完整。
// - 五表表名本席无证据,不编造:槽位回执的 tableName 由登记方给,
//   本片只核非空与同回执内不重名,不钉真实表名。
// - 槽位证据:每张槽位回执须带证据指针与处理行数;自报整跑成功但
//   缺槽、或任一槽非 success,降级 partial 并进偏差,不垫成功;
//   槽位在同一回执内重复直接抛,不重复记账刷槽位。
// - 偏差随附:partial/failed 回执必须随附至少一条偏差(种类+说明),
//   无偏差随附的非成功回执直接抛,不许把失败报成干净;成功回执也可
//   随附偏差,随附偏差未销前当日恒不算干净,销账待指挥官逐项验收。
// - 回执不可改:同日重复登记直接抛,不覆盖旧回执;回执时刻须落在
//   当日窗口内(以登记方给的 dayKey 日期为准,不冒充现役真实钟点)。
// - 默认关 fail-closed(enabled 默认 false):关着时登记/断言直接抛、
//   当日判定恒不通过,不因回执模型建成自动真跑。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type PipelineRunReceiptOutcome = 'success' | 'partial' | 'failed';

export interface PipelineTableSlotReceipt {
  /** D1 五表槽位 1-5;表名由登记方给,本片不编造。 */
  slotIndex: number;
  tableName: string;
  outcome: PipelineRunReceiptOutcome;
  /** 槽位回执证据指针必填,无证据的槽位不记账。 */
  evidenceRef: string;
  /** 本槽本跑处理行数;负数/非整数直接抛。 */
  rowsProcessed: number;
}

export interface PipelineRunAttachedDeviation {
  kind: string;
  detail: string;
}

export interface PipelineRunReceipt {
  /** 当日键 YYYY-MM-DD(登记方给);回执时刻须落在当日。 */
  dayKey: string;
  runId: string;
  reportedAt: string;
  claimedOutcome: PipelineRunReceiptOutcome;
  slots: readonly PipelineTableSlotReceipt[];
  deviations: readonly PipelineRunAttachedDeviation[];
}

export interface PipelineRunReceiptDeviation {
  dayKey: string;
  runId: string;
  kind: string;
  detail: string;
  at: string;
  resolvedAt: string | null;
}

export interface PipelineRunReceiptLedger {
  enabled: boolean;
  /** 回执账,键 dayKey,每日一跑一回执不可覆盖。 */
  receipts: Map<string, PipelineRunReceipt>;
  deviations: PipelineRunReceiptDeviation[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PipelineRunDayVerdict {
  dayKey: string;
  runsPerDay: 1;
  tableCount: 5;
  received: boolean;
  receivedSlots: number[];
  missingSlots: number[];
  successSlots: number[];
  partialSlots: number[];
  failedSlots: number[];
  totalRowsProcessed: number;
  openDeviations: number;
  /** 回执到+五槽齐+逐槽成功+无未销偏差+开关开,才 true;空日恒 false。 */
  dayClean: boolean;
  blockedReasons: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 引擎管线每日一跑 D1 五表(指挥官 16:14 口径);表名不编造,只记槽位。 */
export const PIPELINE_RUNS_PER_DAY = 1;
export const PIPELINE_TABLE_COUNT = 5;

export function createPipelineRunReceiptLedger(enabled = false): PipelineRunReceiptLedger {
  return {
    enabled,
    receipts: new Map(),
    deviations: [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 登记/真跑前断言:开关关直接抛,本片不提供真跑函数。 */
export function assertPipelineRunReceiptAllowed(ledger: PipelineRunReceiptLedger): void {
  if (!ledger.enabled) {
    throw new Error('auto-acquire-pipeline-run-receipt: ledger disabled (fail-closed), no receipt');
  }
}

function validateReceipt(receipt: PipelineRunReceipt): PipelineRunReceipt {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(receipt.dayKey)
    || !Number.isFinite(Date.parse(`${receipt.dayKey}T00:00:00Z`))) {
    throw new Error(`auto-acquire-pipeline-run-receipt: invalid dayKey ${receipt.dayKey}`);
  }
  if (!receipt.runId.trim()) {
    throw new Error('auto-acquire-pipeline-run-receipt: runId required');
  }
  const reportedMs = Date.parse(receipt.reportedAt);
  if (!Number.isFinite(reportedMs)) {
    throw new Error(`auto-acquire-pipeline-run-receipt: invalid reportedAt ${receipt.reportedAt}`);
  }
  // 回执时刻须落在当日:只核对 ISO 日期前缀,不冒充现役真实钟点。
  if (!receipt.reportedAt.startsWith(receipt.dayKey)) {
    throw new Error(`auto-acquire-pipeline-run-receipt: reportedAt ${receipt.reportedAt} not in day ${receipt.dayKey}`);
  }
  const slotIndexes = new Set<number>();
  const tableNames = new Set<string>();
  for (const slot of receipt.slots) {
    if (!Number.isInteger(slot.slotIndex)
      || slot.slotIndex < 1 || slot.slotIndex > PIPELINE_TABLE_COUNT) {
      throw new Error(`auto-acquire-pipeline-run-receipt: slotIndex out of range 1-${PIPELINE_TABLE_COUNT}: ${slot.slotIndex}`);
    }
    if (slotIndexes.has(slot.slotIndex)) {
      throw new Error(`auto-acquire-pipeline-run-receipt: duplicate slotIndex ${slot.slotIndex} in one receipt`);
    }
    slotIndexes.add(slot.slotIndex);
    if (!slot.tableName.trim()) {
      throw new Error(`auto-acquire-pipeline-run-receipt: slot ${slot.slotIndex} tableName required (supplied by registrar, not invented)`);
    }
    if (tableNames.has(slot.tableName)) {
      throw new Error(`auto-acquire-pipeline-run-receipt: duplicate tableName ${slot.tableName} in one receipt`);
    }
    tableNames.add(slot.tableName);
    if (!slot.evidenceRef.trim()) {
      throw new Error(`auto-acquire-pipeline-run-receipt: slot ${slot.slotIndex} evidenceRef required`);
    }
    if (!Number.isInteger(slot.rowsProcessed) || slot.rowsProcessed < 0) {
      throw new Error(`auto-acquire-pipeline-run-receipt: slot ${slot.slotIndex} rowsProcessed must be a non-negative integer`);
    }
  }
  for (const deviation of receipt.deviations) {
    if (!deviation.kind.trim() || !deviation.detail.trim()) {
      throw new Error('auto-acquire-pipeline-run-receipt: attached deviation kind and detail required');
    }
  }
  if (receipt.claimedOutcome !== 'success' && receipt.deviations.length === 0) {
    throw new Error('auto-acquire-pipeline-run-receipt: partial/failed receipt must attach at least one deviation');
  }
  return {
    ...receipt,
    slots: receipt.slots.map((s) => ({ ...s })).sort((a, b) => a.slotIndex - b.slotIndex),
    deviations: receipt.deviations.map((d) => ({ ...d })),
  };
}

/** 缺失的五表槽位逐项点名。 */
export function missingPipelineSlots(receipt: PipelineRunReceipt): number[] {
  const present = new Set(receipt.slots.map((s) => s.slotIndex));
  return [1, 2, 3, 4, 5].filter((slot) => !present.has(slot));
}

/**
 * 以槽位证据为准的实际结果:自报成功但缺槽、或任一槽非 success,
 * 降级 partial;自报 partial/failed 照实,不升格。
 */
export function effectivePipelineRunOutcome(receipt: PipelineRunReceipt): PipelineRunReceiptOutcome {
  if (receipt.claimedOutcome !== 'success') return receipt.claimedOutcome;
  const allSlotsSuccess = missingPipelineSlots(receipt).length === 0
    && receipt.slots.every((s) => s.outcome === 'success');
  return allSlotsSuccess ? 'success' : 'partial';
}

/**
 * 登记一张日跑回执:只记账不真跑。默认关直接抛;同日重复登记拒绝
 * 不覆盖;随附偏差逐条入偏差账;自报成功槽位不齐降级 partial 并补
 * 一条偏差点名缺槽/非成功槽,不垫成功。
 */
export function registerPipelineRunReceipt(
  ledger: PipelineRunReceiptLedger,
  receipt: PipelineRunReceipt,
): PipelineRunReceiptOutcome {
  assertPipelineRunReceiptAllowed(ledger);
  const normalized = validateReceipt(receipt);
  if (ledger.receipts.has(normalized.dayKey)) {
    throw new Error(`auto-acquire-pipeline-run-receipt: duplicate receipt for ${normalized.dayKey}, receipts are immutable`);
  }
  ledger.receipts.set(normalized.dayKey, normalized);
  for (const deviation of normalized.deviations) {
    ledger.deviations.push({
      dayKey: normalized.dayKey,
      runId: normalized.runId,
      kind: deviation.kind,
      detail: deviation.detail,
      at: normalized.reportedAt,
      resolvedAt: null,
    });
  }
  const effective = effectivePipelineRunOutcome(normalized);
  if (normalized.claimedOutcome === 'success' && effective === 'partial') {
    const missing = missingPipelineSlots(normalized);
    const notSuccess = normalized.slots
      .filter((s) => s.outcome !== 'success')
      .map((s) => s.slotIndex);
    ledger.deviations.push({
      dayKey: normalized.dayKey,
      runId: normalized.runId,
      kind: 'pipeline-success-without-five-slots',
      detail: `管线自报成功但五表槽位不齐:缺槽 ${missing.join(',') || '无'},非成功槽 ${notSuccess.join(',') || '无'},降级 partial`,
      at: normalized.reportedAt,
      resolvedAt: null,
    });
  }
  return effective;
}

/** 偏差验收销账:指挥官逐项销;未销恒可见,重复销直接抛。 */
export function resolvePipelineRunReceiptDeviation(
  ledger: PipelineRunReceiptLedger,
  index: number,
  resolvedAt: string,
): void {
  const deviation = ledger.deviations[index];
  if (!deviation) {
    throw new Error(`auto-acquire-pipeline-run-receipt: no deviation at ${index}`);
  }
  if (deviation.resolvedAt !== null) {
    throw new Error(`auto-acquire-pipeline-run-receipt: deviation ${index} already resolved`);
  }
  if (!Number.isFinite(Date.parse(resolvedAt))) {
    throw new Error(`auto-acquire-pipeline-run-receipt: invalid resolvedAt ${resolvedAt}`);
  }
  deviation.resolvedAt = resolvedAt;
}

/**
 * 当日管线判定:无回执空日不通过,缺槽/非成功槽逐项点名;
 * 回执到+五槽齐+逐槽成功+无未销偏差+开关开才 dayClean。
 * dayClean 也只是回执口径对平,不等于已真跑/送达/闭环。
 */
export function judgePipelineRunDay(
  ledger: PipelineRunReceiptLedger,
  dayKey: string,
): PipelineRunDayVerdict {
  const receipt = ledger.receipts.get(dayKey);
  const receivedSlots = receipt ? receipt.slots.map((s) => s.slotIndex) : [];
  const missingSlots = receipt ? missingPipelineSlots(receipt) : [1, 2, 3, 4, 5];
  const byOutcome = (outcome: PipelineRunReceiptOutcome) => (receipt
    ? receipt.slots.filter((s) => s.outcome === outcome).map((s) => s.slotIndex)
    : []);
  const successSlots = byOutcome('success');
  const partialSlots = byOutcome('partial');
  const failedSlots = byOutcome('failed');
  const totalRowsProcessed = receipt
    ? receipt.slots.reduce((sum, s) => sum + s.rowsProcessed, 0)
    : 0;
  const openDeviations = ledger.deviations
    .filter((d) => d.dayKey === dayKey && d.resolvedAt === null).length;
  const blockedReasons: string[] = [];
  if (!ledger.enabled) blockedReasons.push('回执账开关关(fail-closed)');
  if (!receipt) blockedReasons.push('当日无回执,空日不算通过');
  if (receipt && missingSlots.length > 0) blockedReasons.push(`缺五表槽位:${missingSlots.join(',')}`);
  if (partialSlots.length > 0) blockedReasons.push(`partial 槽位:${partialSlots.join(',')}`);
  if (failedSlots.length > 0) blockedReasons.push(`failed 槽位:${failedSlots.join(',')}`);
  if (receipt && receipt.claimedOutcome !== 'success') {
    blockedReasons.push(`整跑自报 ${receipt.claimedOutcome},不冒充全成功`);
  }
  if (openDeviations > 0) blockedReasons.push(`未销偏差 ${openDeviations} 项,待指挥官验收`);
  return {
    dayKey,
    runsPerDay: PIPELINE_RUNS_PER_DAY,
    tableCount: PIPELINE_TABLE_COUNT,
    received: receipt !== undefined,
    receivedSlots,
    missingSlots,
    successSlots,
    partialSlots,
    failedSlots,
    totalRowsProcessed,
    openDeviations,
    dayClean: blockedReasons.length === 0,
    blockedReasons,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export const AUTO_ACQUIRE_PIPELINE_RUN_RECEIPT_SNAPSHOT = {
  enginePipeline: {
    runsPerDay: PIPELINE_RUNS_PER_DAY,
    target: 'd1-five-tables',
    tableCount: PIPELINE_TABLE_COUNT,
    tableNames: 'supplied-by-registrar-not-invented',
  },
  receiptRule: 'one-immutable-receipt-per-day-five-slot-receipts-missing-slots-named',
  slotEvidenceRule: 'slot+tableName+evidenceRef+rowsProcessed-required-success-without-five-slots-downgraded',
  deviationRule: 'partial-failed-must-attach-deviation-open-deviations-block-clean-day',
  dayCleanRule: 'receipt-received-five-slots-all-success-no-open-deviations-switch-on-empty-day-never-passes',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
