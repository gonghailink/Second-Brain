// 数据源自动化获取农场跑次回执口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收——农场定时器
//  一天四跑自动推 GitHub 湖 · liudi-new-s5w153-1225)
//
// 本片只建农场跑次回执口径模型(纯内存状态机),不真跑、不碰 D1、不推仓:
// - 与第十四片 farm-pipeline-wire 分工:那片管两例程接线汇总,本片管农场
//   逐日四跑的回执账——每天四槽(1-4)逐槽一张回执,缺槽逐项点名,
//   四槽齐才算当日回执齐,不拿跑次数垫当日完整。
// - 批次证据:每张回执须随附推湖批次证据清单(批次 id+证据指针+条目数),
//   自报成功但无批次证据、或批次条目合计为零,降级 partial 并进偏差,
//   不垫成功;批次 id 在同一回执内重复直接抛,不重复记账刷批次。
// - 偏差随附:partial/failed 回执必须随附至少一条偏差(种类+说明),
//   无偏差随附的非成功回执直接抛,不许把失败报成干净;成功回执也可
//   随附偏差,随附偏差未销前当日恒不算干净,销账待指挥官逐项验收。
// - 回执不可改:同日同槽重复登记直接抛,不覆盖旧回执;回执时刻须落在
//   当日窗口内(以登记方给的 dayKey 日期为准,不冒充现役真实钟点)。
// - 默认关 fail-closed(enabled 默认 false):关着时登记/断言直接抛、
//   当日判定恒不通过,不因回执模型建成自动真跑。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type FarmRunReceiptOutcome = 'success' | 'partial' | 'failed';

export interface FarmRunBatchEvidence {
  batchId: string;
  /** 推湖批次证据指针必填,无证据的批次不记账。 */
  evidenceRef: string;
  /** 本批次推湖条目数;负数/非整数直接抛。 */
  entries: number;
}

export interface FarmRunAttachedDeviation {
  kind: string;
  detail: string;
}

export interface FarmRunReceipt {
  /** 当日键 YYYY-MM-DD(登记方给);回执时刻须落在当日。 */
  dayKey: string;
  /** 四跑槽位 1-4;本片不钉真实钟点。 */
  slotIndex: number;
  runId: string;
  reportedAt: string;
  claimedOutcome: FarmRunReceiptOutcome;
  batches: readonly FarmRunBatchEvidence[];
  deviations: readonly FarmRunAttachedDeviation[];
}

export interface FarmRunReceiptDeviation {
  dayKey: string;
  slotIndex: number;
  runId: string;
  kind: string;
  detail: string;
  at: string;
  resolvedAt: string | null;
}

export interface FarmRunReceiptLedger {
  enabled: boolean;
  /** 回执账,键 `${dayKey}#${slotIndex}`,一槽一回执不可覆盖。 */
  receipts: Map<string, FarmRunReceipt>;
  deviations: FarmRunReceiptDeviation[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface FarmRunDayVerdict {
  dayKey: string;
  runsPerDay: 4;
  receivedSlots: number[];
  missingSlots: number[];
  successSlots: number[];
  partialSlots: number[];
  failedSlots: number[];
  totalBatches: number;
  totalEntries: number;
  openDeviations: number;
  /** 四槽齐+全成功+无未销偏差+开关开,才 true;空日恒 false。 */
  dayClean: boolean;
  blockedReasons: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 农场一天四跑(指挥官 16:14 口径)。 */
export const FARM_RUNS_PER_DAY = 4;

export function createFarmRunReceiptLedger(enabled = false): FarmRunReceiptLedger {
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
export function assertFarmRunReceiptAllowed(ledger: FarmRunReceiptLedger): void {
  if (!ledger.enabled) {
    throw new Error('auto-acquire-farm-run-receipt: ledger disabled (fail-closed), no receipt');
  }
}

function receiptKey(dayKey: string, slotIndex: number): string {
  return `${dayKey}#${slotIndex}`;
}

function validateReceipt(receipt: FarmRunReceipt): FarmRunReceipt {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(receipt.dayKey)
    || !Number.isFinite(Date.parse(`${receipt.dayKey}T00:00:00Z`))) {
    throw new Error(`auto-acquire-farm-run-receipt: invalid dayKey ${receipt.dayKey}`);
  }
  if (!Number.isInteger(receipt.slotIndex)
    || receipt.slotIndex < 1 || receipt.slotIndex > FARM_RUNS_PER_DAY) {
    throw new Error(`auto-acquire-farm-run-receipt: slotIndex out of range 1-${FARM_RUNS_PER_DAY}: ${receipt.slotIndex}`);
  }
  if (!receipt.runId.trim()) {
    throw new Error('auto-acquire-farm-run-receipt: runId required');
  }
  const reportedMs = Date.parse(receipt.reportedAt);
  if (!Number.isFinite(reportedMs)) {
    throw new Error(`auto-acquire-farm-run-receipt: invalid reportedAt ${receipt.reportedAt}`);
  }
  // 回执时刻须落在当日:以回执自带时区偏移换算的日期部分为准,
  // 只核对 ISO 日期前缀,不冒充现役真实钟点。
  if (!receipt.reportedAt.startsWith(receipt.dayKey)) {
    throw new Error(`auto-acquire-farm-run-receipt: reportedAt ${receipt.reportedAt} not in day ${receipt.dayKey}`);
  }
  const batchIds = new Set<string>();
  for (const batch of receipt.batches) {
    if (!batch.batchId.trim()) {
      throw new Error('auto-acquire-farm-run-receipt: batchId required');
    }
    if (batchIds.has(batch.batchId)) {
      throw new Error(`auto-acquire-farm-run-receipt: duplicate batchId ${batch.batchId} in one receipt`);
    }
    batchIds.add(batch.batchId);
    if (!batch.evidenceRef.trim()) {
      throw new Error(`auto-acquire-farm-run-receipt: batch ${batch.batchId} evidenceRef required`);
    }
    if (!Number.isInteger(batch.entries) || batch.entries < 0) {
      throw new Error(`auto-acquire-farm-run-receipt: batch ${batch.batchId} entries must be a non-negative integer`);
    }
  }
  for (const deviation of receipt.deviations) {
    if (!deviation.kind.trim() || !deviation.detail.trim()) {
      throw new Error('auto-acquire-farm-run-receipt: attached deviation kind and detail required');
    }
  }
  if (receipt.claimedOutcome !== 'success' && receipt.deviations.length === 0) {
    throw new Error('auto-acquire-farm-run-receipt: partial/failed receipt must attach at least one deviation');
  }
  return {
    ...receipt,
    batches: receipt.batches.map((b) => ({ ...b })),
    deviations: receipt.deviations.map((d) => ({ ...d })),
  };
}

/** 以批次证据为准的实际结果:自报成功但无批次/条目为零,降级 partial。 */
export function effectiveFarmRunOutcome(receipt: FarmRunReceipt): FarmRunReceiptOutcome {
  if (receipt.claimedOutcome !== 'success') return receipt.claimedOutcome;
  const totalEntries = receipt.batches.reduce((sum, b) => sum + b.entries, 0);
  return receipt.batches.length > 0 && totalEntries > 0 ? 'success' : 'partial';
}

/**
 * 登记一张跑次回执:只记账不真跑。默认关直接抛;同日同槽重复登记拒绝
 * 不覆盖;随附偏差逐条入偏差账;自报成功证据不齐降级 partial 并补一条
 * 偏差点名,不垫成功。
 */
export function registerFarmRunReceipt(
  ledger: FarmRunReceiptLedger,
  receipt: FarmRunReceipt,
): FarmRunReceiptOutcome {
  assertFarmRunReceiptAllowed(ledger);
  const normalized = validateReceipt(receipt);
  const key = receiptKey(normalized.dayKey, normalized.slotIndex);
  if (ledger.receipts.has(key)) {
    throw new Error(`auto-acquire-farm-run-receipt: duplicate receipt for ${key}, receipts are immutable`);
  }
  ledger.receipts.set(key, normalized);
  for (const deviation of normalized.deviations) {
    ledger.deviations.push({
      dayKey: normalized.dayKey,
      slotIndex: normalized.slotIndex,
      runId: normalized.runId,
      kind: deviation.kind,
      detail: deviation.detail,
      at: normalized.reportedAt,
      resolvedAt: null,
    });
  }
  const effective = effectiveFarmRunOutcome(normalized);
  if (normalized.claimedOutcome === 'success' && effective === 'partial') {
    ledger.deviations.push({
      dayKey: normalized.dayKey,
      slotIndex: normalized.slotIndex,
      runId: normalized.runId,
      kind: 'farm-success-without-batch-evidence',
      detail: '农场自报成功但无推湖批次证据或条目为零,降级 partial',
      at: normalized.reportedAt,
      resolvedAt: null,
    });
  }
  return effective;
}

/** 偏差验收销账:指挥官逐项销;未销恒可见,重复销直接抛。 */
export function resolveFarmRunReceiptDeviation(
  ledger: FarmRunReceiptLedger,
  index: number,
  resolvedAt: string,
): void {
  const deviation = ledger.deviations[index];
  if (!deviation) {
    throw new Error(`auto-acquire-farm-run-receipt: no deviation at ${index}`);
  }
  if (deviation.resolvedAt !== null) {
    throw new Error(`auto-acquire-farm-run-receipt: deviation ${index} already resolved`);
  }
  if (!Number.isFinite(Date.parse(resolvedAt))) {
    throw new Error(`auto-acquire-farm-run-receipt: invalid resolvedAt ${resolvedAt}`);
  }
  deviation.resolvedAt = resolvedAt;
}

/**
 * 当日四跑判定:缺槽逐项点名,成败按证据降级后的实际结果计;
 * 四槽齐+全成功+无未销偏差+开关开才 dayClean,空日恒不通过。
 * dayClean 也只是回执口径对平,不等于已真跑/送达/闭环。
 */
export function judgeFarmRunDay(
  ledger: FarmRunReceiptLedger,
  dayKey: string,
): FarmRunDayVerdict {
  const receivedSlots: number[] = [];
  const successSlots: number[] = [];
  const partialSlots: number[] = [];
  const failedSlots: number[] = [];
  let totalBatches = 0;
  let totalEntries = 0;
  for (let slot = 1; slot <= FARM_RUNS_PER_DAY; slot += 1) {
    const receipt = ledger.receipts.get(receiptKey(dayKey, slot));
    if (!receipt) continue;
    receivedSlots.push(slot);
    const effective = effectiveFarmRunOutcome(receipt);
    if (effective === 'success') successSlots.push(slot);
    else if (effective === 'partial') partialSlots.push(slot);
    else failedSlots.push(slot);
    totalBatches += receipt.batches.length;
    totalEntries += receipt.batches.reduce((sum, b) => sum + b.entries, 0);
  }
  const missingSlots = [1, 2, 3, 4].filter((slot) => !receivedSlots.includes(slot));
  const openDeviations = ledger.deviations
    .filter((d) => d.dayKey === dayKey && d.resolvedAt === null).length;
  const blockedReasons: string[] = [];
  if (!ledger.enabled) blockedReasons.push('回执账开关关(fail-closed)');
  if (receivedSlots.length === 0) blockedReasons.push('当日无回执,空日不算通过');
  if (missingSlots.length > 0) blockedReasons.push(`缺回执槽位:${missingSlots.join(',')}`);
  if (partialSlots.length > 0) blockedReasons.push(`partial 槽位:${partialSlots.join(',')}`);
  if (failedSlots.length > 0) blockedReasons.push(`failed 槽位:${failedSlots.join(',')}`);
  if (openDeviations > 0) blockedReasons.push(`未销偏差 ${openDeviations} 项,待指挥官验收`);
  return {
    dayKey,
    runsPerDay: FARM_RUNS_PER_DAY,
    receivedSlots,
    missingSlots,
    successSlots,
    partialSlots,
    failedSlots,
    totalBatches,
    totalEntries,
    openDeviations,
    dayClean: blockedReasons.length === 0,
    blockedReasons,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export const AUTO_ACQUIRE_FARM_RUN_RECEIPT_SNAPSHOT = {
  farm: { runsPerDay: FARM_RUNS_PER_DAY, target: 'github-lake' },
  receiptRule: 'one-immutable-receipt-per-day-slot-missing-slots-named',
  batchEvidenceRule: 'batch-id+evidenceRef+entries-required-success-without-entries-downgraded',
  deviationRule: 'partial-failed-must-attach-deviation-open-deviations-block-clean-day',
  dayCleanRule: 'four-slots-all-success-no-open-deviations-switch-on-empty-day-never-passes',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
