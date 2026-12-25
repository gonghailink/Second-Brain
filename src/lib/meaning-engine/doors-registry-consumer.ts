// 意义引擎小门注册表消费方 · 真接线片 (掌舵人2026-12-25 14:38令开始真接线、14:40全权授权 · liudi-real-s2w2-1225)
// 读 doors-registry 快照(207 true-chain / 42 已接总览 / 165 未接),提供:
// unwired 分批查询、已接清单、sendJudgeOnly5 单列、duplicate6/pending190 排除校验。
// 消费方只读注册表,不改注册表、不接线、不送判:查询结果≠已接线≠已送达。
// delivered=false accepted=false price=null chainClosed=false:未经 gw 真发出、未验收、未闭环。
import { DOORS_REGISTRY, type DoorRegistryEntry, type DoorsRegistry } from './doors-registry';

export interface DoorsRegistryConsumerSummary {
  kind: 'meaning-engine-doors-registry-consumer';
  snapshotAt: string;
  trueChainFiles: number;
  wiredCount: number;
  unwiredCount: number;
  sendJudgeOnlyCount: number;
  duplicateExcludedCount: number;
  pendingExcludedCount: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface UnwiredBatch {
  batchIndex: number;
  batchSize: number;
  entries: DoorRegistryEntry[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface ExclusionValidation {
  ok: boolean;
  duplicateDoorNumbers: number[];
  pendingDoorNumbers: number[];
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const EXPECTED_DUPLICATE_DOORS = [96, 138, 139, 143, 145, 172] as const;
const EXPECTED_PENDING_DOORS = [190] as const;

function byId(a: DoorRegistryEntry, b: DoorRegistryEntry): number {
  return a.id.localeCompare(b.id);
}

/** 已接清单:wiredInOverview=true 的条目,按 id 排序。 */
export function listWiredDoors(registry: DoorsRegistry = DOORS_REGISTRY): DoorRegistryEntry[] {
  return registry.entries.filter((e) => e.wiredInOverview).sort(byId);
}

/** 未接清单:有 true-chain 但未接总览的条目(含 sendJudgeOnly5),按 id 排序。 */
export function listUnwiredDoors(registry: DoorsRegistry = DOORS_REGISTRY): DoorRegistryEntry[] {
  return registry.entries
    .filter((e) => e.trueChainFile !== null && !e.wiredInOverview)
    .sort(byId);
}

/**
 * unwired 分批查询:把未接清单按 batchSize 切批,供逐批扩接总览。
 * batchSize 必须为正整数,否则抛错,不垫数不静默修正。
 */
export function queryUnwiredBatches(
  batchSize: number,
  registry: DoorsRegistry = DOORS_REGISTRY,
): UnwiredBatch[] {
  if (!Number.isInteger(batchSize) || batchSize <= 0) {
    throw new Error(`batchSize must be a positive integer, got ${batchSize}`);
  }
  const unwired = listUnwiredDoors(registry);
  const batches: UnwiredBatch[] = [];
  for (let i = 0; i < unwired.length; i += batchSize) {
    batches.push({
      batchIndex: batches.length,
      batchSize,
      entries: unwired.slice(i, i + batchSize),
      delivered: false,
      accepted: false,
      price: null,
      chainClosed: false,
    });
  }
  return batches;
}

/** 取第 batchIndex 批未接条目;越界抛错,不返回假空批冒充完成。 */
export function queryUnwiredBatch(
  batchIndex: number,
  batchSize: number,
  registry: DoorsRegistry = DOORS_REGISTRY,
): UnwiredBatch {
  const batches = queryUnwiredBatches(batchSize, registry);
  if (!Number.isInteger(batchIndex) || batchIndex < 0 || batchIndex >= batches.length) {
    throw new Error(`batchIndex ${batchIndex} out of range 0..${batches.length - 1}`);
  }
  return batches[batchIndex];
}

/** sendJudgeOnly 单列:在总览内走 send-judge 路径、true-chain 未被总览 import 的条目。 */
export function listSendJudgeOnlyDoors(
  registry: DoorsRegistry = DOORS_REGISTRY,
): DoorRegistryEntry[] {
  return registry.entries.filter((e) => e.inOverviewViaSendJudgeOnly).sort(byId);
}

/**
 * duplicate6/pending190 排除校验:
 * - excludedSlots 恰为重复门 96/138/139/143/145/172(duplicate)与 190(pending);
 * - 排除槽位无 true-chain、未接总览,不双计;
 * - 排除 id 不得同时出现在 entries;
 * - entries 内不得有 duplicate/pending 标记。
 * 任一不符记入 problems,ok=false,不静默放行。
 */
export function validateExclusions(
  registry: DoorsRegistry = DOORS_REGISTRY,
): ExclusionValidation {
  const problems: string[] = [];
  const duplicates = registry.excludedSlots.filter((e) => e.duplicate);
  const pendings = registry.excludedSlots.filter((e) => e.pending);
  const duplicateDoorNumbers = duplicates
    .map((e) => e.doorNumber)
    .filter((n): n is number => n !== null)
    .sort((a, b) => a - b);
  const pendingDoorNumbers = pendings
    .map((e) => e.doorNumber)
    .filter((n): n is number => n !== null)
    .sort((a, b) => a - b);

  if (JSON.stringify(duplicateDoorNumbers) !== JSON.stringify([...EXPECTED_DUPLICATE_DOORS])) {
    problems.push(
      `duplicate doors ${JSON.stringify(duplicateDoorNumbers)} != expected ${JSON.stringify([...EXPECTED_DUPLICATE_DOORS])}`,
    );
  }
  if (JSON.stringify(pendingDoorNumbers) !== JSON.stringify([...EXPECTED_PENDING_DOORS])) {
    problems.push(
      `pending doors ${JSON.stringify(pendingDoorNumbers)} != expected ${JSON.stringify([...EXPECTED_PENDING_DOORS])}`,
    );
  }
  for (const slot of registry.excludedSlots) {
    if (slot.trueChainFile !== null) problems.push(`excluded ${slot.id} has trueChainFile`);
    if (slot.wiredInOverview) problems.push(`excluded ${slot.id} wiredInOverview`);
    if (slot.inOverviewViaSendJudgeOnly) problems.push(`excluded ${slot.id} sendJudgeOnly`);
    if (registry.entries.some((e) => e.id === slot.id)) {
      problems.push(`excluded ${slot.id} also in entries (double count)`);
    }
  }
  for (const entry of registry.entries) {
    if (entry.duplicate) problems.push(`entry ${entry.id} marked duplicate`);
    if (entry.pending) problems.push(`entry ${entry.id} marked pending`);
  }
  if (registry.totals.duplicateExcluded !== duplicates.length) {
    problems.push('totals.duplicateExcluded mismatch');
  }
  if (registry.totals.pendingExcluded !== pendings.length) {
    problems.push('totals.pendingExcluded mismatch');
  }

  return {
    ok: problems.length === 0,
    duplicateDoorNumbers,
    pendingDoorNumbers,
    problems,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 消费方汇总:计数全部由注册表实算,不抄 totals 冒充对账。 */
export function summarizeRegistryConsumer(
  registry: DoorsRegistry = DOORS_REGISTRY,
): DoorsRegistryConsumerSummary {
  return {
    kind: 'meaning-engine-doors-registry-consumer',
    snapshotAt: registry.snapshotAt,
    trueChainFiles: registry.entries.filter((e) => e.trueChainFile !== null).length,
    wiredCount: listWiredDoors(registry).length,
    unwiredCount: listUnwiredDoors(registry).length,
    sendJudgeOnlyCount: listSendJudgeOnlyDoors(registry).length,
    duplicateExcludedCount: registry.excludedSlots.filter((e) => e.duplicate).length,
    pendingExcludedCount: registry.excludedSlots.filter((e) => e.pending).length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
