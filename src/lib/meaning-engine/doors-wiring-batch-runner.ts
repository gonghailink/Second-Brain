// 意义引擎真接线批次消费片 · 状态机 (掌舵人2026-12-25 14:38令开始真接线、14:40全权授权 · liudi-real-s4w2-1225)
// 消费 doors-wiring-batches 批次表:实盘 6 批 156 门(任务口径165为14:38快照约数,
// 实盘208 true-chain-已接52=156,以实盘对账为准不垫数),逐批状态机
// pending→wiring→wired→sendReady,只许顺序推进、跳级/回退直接抛。
// delivered/chainClosed 恒 false:须完整回执(eventId+sha256对版+阿拉丁确认+指挥官验收)
// 才翻,缺一抛错不翻;sendReady≠delivered,wired≠闭环。
// 重复门 96/138/139/143/145/172 与 190 pending 排除校验:excludedSlots 恰此7件、
// 其 id 不得出现在批次/已接名单,canonical 门照常计数不双计。
// accepted=false price=null:未验收未定价,不冒充送达/闭环。

import { DOORS_WIRING_BATCHES, type DoorsWiringBatches } from './doors-wiring-batches';

export type BatchRunStatus = 'pending' | 'wiring' | 'wired' | 'sendReady';
export const BATCH_RUN_ORDER: BatchRunStatus[] = ['pending', 'wiring', 'wired', 'sendReady'];

export interface BatchReceipt {
  eventId: string;
  sha256: string;
  aladdinConfirmed: boolean;
  commanderAccepted: boolean;
}

export interface BatchRunDoor { id: string; trueChainFile: string; status: BatchRunStatus; }
export interface BatchRun {
  batch: number;
  status: BatchRunStatus;
  count: number;
  doors: BatchRunDoor[];
  delivered: boolean;
  chainClosed: boolean;
  receipt: BatchReceipt | null;
}
export interface DoorsWiringBatchRun {
  kind: 'meaning-engine-doors-wiring-batch-run';
  snapshotAt: string;
  batches: BatchRun[];
  excludedDoorNumbers: number[];
  totals: { batchCount: number; batchEntries: number; wiredInOverview: number; excludedSlots: number; delivered: number; chainClosed: number };
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const EXCLUDED_DOOR_NUMBERS = [96, 138, 139, 143, 145, 172, 190];

export function validateExclusions(table: DoorsWiringBatches = DOORS_WIRING_BATCHES): void {
  const nums = table.excludedSlots.map((s) => s.doorNumber).sort((a, b) => a - b);
  if (JSON.stringify(nums) !== JSON.stringify(EXCLUDED_DOOR_NUMBERS)) {
    throw new Error(`excludedSlots must be exactly ${EXCLUDED_DOOR_NUMBERS.join('/')}, got ${nums.join('/')}`);
  }
  const inPlay = new Set<string>([
    ...table.wiredInOverview.map((d) => d.id),
    ...table.batches.flatMap((b) => b.doors.map((d) => d.id)),
  ]);
  for (const slot of table.excludedSlots) {
    if (inPlay.has(slot.id)) throw new Error(`excluded door ${slot.doorNumber} ${slot.id} must not be in batches/wired`);
    if (slot.doorNumber === 190 && slot.kind !== 'pending') throw new Error('door 190 must stay pending-excluded');
    if (slot.doorNumber !== 190 && slot.kind !== 'duplicate') throw new Error(`door ${slot.doorNumber} must stay duplicate-excluded`);
  }
  const ids = table.batches.flatMap((b) => b.doors.map((d) => d.id));
  if (new Set(ids).size !== ids.length) throw new Error('duplicate door id inside wiring batches');
  const wiredIds = new Set(table.wiredInOverview.map((d) => d.id));
  for (const id of ids) if (wiredIds.has(id)) throw new Error(`door ${id} both wired and in batch`);
  const sum = table.batches.reduce((n, b) => n + b.doors.length, 0);
  if (sum !== table.totals.batchEntries) throw new Error(`batchEntries mismatch ${sum} != ${table.totals.batchEntries}`);
  if (sum + table.wiredInOverview.length !== table.totals.trueChainFiles) {
    throw new Error('batches + wired must equal trueChainFiles');
  }
}

export function createBatchRun(table: DoorsWiringBatches = DOORS_WIRING_BATCHES): DoorsWiringBatchRun {
  validateExclusions(table);
  return {
    kind: 'meaning-engine-doors-wiring-batch-run',
    snapshotAt: table.snapshotAt,
    batches: table.batches.map((b) => ({
      batch: b.batch,
      status: 'pending' as BatchRunStatus,
      count: b.doors.length,
      doors: b.doors.map((d) => ({ id: d.id, trueChainFile: d.trueChainFile, status: 'pending' as BatchRunStatus })),
      delivered: false,
      chainClosed: false,
      receipt: null,
    })),
    excludedDoorNumbers: [...EXCLUDED_DOOR_NUMBERS],
    totals: {
      batchCount: table.batches.length,
      batchEntries: table.totals.batchEntries,
      wiredInOverview: table.wiredInOverview.length,
      excludedSlots: table.excludedSlots.length,
      delivered: 0,
      chainClosed: 0,
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function nextStatus(from: BatchRunStatus): BatchRunStatus | null {
  const i = BATCH_RUN_ORDER.indexOf(from);
  return i >= 0 && i < BATCH_RUN_ORDER.length - 1 ? BATCH_RUN_ORDER[i + 1] : null;
}

/** 逐批顺序推进一格:pending→wiring→wired→sendReady,门状态同步;跳级/回退/越界抛。 */
export function advanceBatch(run: DoorsWiringBatchRun, batchNo: number, to?: BatchRunStatus): DoorsWiringBatchRun {
  const idx = run.batches.findIndex((b) => b.batch === batchNo);
  if (idx < 0) throw new Error(`unknown wiring batch ${batchNo}`);
  const cur = run.batches[idx];
  const expected = nextStatus(cur.status);
  if (!expected) throw new Error(`batch ${batchNo} already sendReady, cannot advance without receipt`);
  if (to && to !== expected) throw new Error(`batch ${batchNo} must go ${cur.status}->${expected}, not ${to}`);
  const batches = run.batches.map((b, i) =>
    i === idx
      ? { ...b, status: expected, doors: b.doors.map((d) => ({ ...d, status: expected })) }
      : b,
  );
  return { ...run, batches };
}

/** 回执翻牌:仅 sendReady 批可收;eventId/sha256/阿拉丁确认/指挥官验收缺一抛、delivered/chainClosed 不翻。 */
export function applyBatchReceipt(run: DoorsWiringBatchRun, batchNo: number, receipt: BatchReceipt): DoorsWiringBatchRun {
  const idx = run.batches.findIndex((b) => b.batch === batchNo);
  if (idx < 0) throw new Error(`unknown wiring batch ${batchNo}`);
  const cur = run.batches[idx];
  if (cur.status !== 'sendReady') throw new Error(`batch ${batchNo} is ${cur.status}, receipt only at sendReady`);
  if (!receipt.eventId) throw new Error('receipt missing eventId, delivered stays false');
  if (!/^[0-9a-f]{64}$/.test(receipt.sha256)) throw new Error('receipt sha256 must be 64 hex, delivered stays false');
  if (!receipt.aladdinConfirmed) throw new Error('receipt missing Aladdin confirmation, chainClosed stays false');
  if (!receipt.commanderAccepted) throw new Error('receipt missing commander acceptance, chainClosed stays false');
  const batches = run.batches.map((b, i) =>
    i === idx ? { ...b, delivered: true, chainClosed: true, receipt: { ...receipt } } : b,
  );
  return {
    ...run,
    batches,
    totals: {
      ...run.totals,
      delivered: batches.filter((b) => b.delivered).length,
      chainClosed: batches.filter((b) => b.chainClosed).length,
    },
  };
}

export const DOORS_WIRING_BATCH_RUN: DoorsWiringBatchRun = createBatchRun();
