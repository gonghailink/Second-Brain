// 意义引擎第十八批重登四门作废裁定包 · 重登证据/不双计/无裁定不动
// (liudi-new-s2w87-1225 · 新功能片,停轮刷快照)
// 第十八批 4 门 thecocktaildb-search/themealdb-search/tvmaze-shows-search/
// ucsc-genomes 已于第十七批以 batch15-tail-unregistered 补登,第十八批为
// 漏门补批复核登记(batch18 plan 明标 alsoRegisteredInBatch17=true,
// 施工以一批为准、另一批作废待指挥官裁)。覆盖对账 duplicateDoorIds
// 正是此 4 门:计划毛登记 160、唯一 156、重门 4,不双计扩接门数;
// 四门已随第十七批真接进总览(208 全接、未接 0),作废对象只是
// 第十八批的重复登记,不是门本身,更不是已接线成果。
// 裁定选项恒为作废第十八批登记(保留第十七批为准)/作废第十七批登记
// (保留第十八批为准)/两批都保留只记账不双计,裁定权只在指挥官;
// 无裁定不动:删登记恒禁(本包永不授权删登记,删除属保留域另行放行),
// 作废/改批/双计在无裁定证据引用时恒抛,开关打开也不放行自裁。
// 默认关 fail-closed:enabled=false 时只出裁定包供看,任何处置动作抛错。
// 空包不算通过(empty-not-pass)。
// delivered=false accepted=false price=null chainClosed=false:
// 裁定包≠已裁定≠登记已作废≠已送达≠验收≠闭环,真数未翻
// (delivered=0,chainClosed=0),不删登记、不碰 D1。
import { DOORS_WIRING_BATCH17_PLAN } from './doors-wiring-batch17-plan';
import { DOORS_WIRING_BATCH18_PLAN } from './doors-wiring-batch18-plan';
import { DOORS_WIRING_COVERAGE_AUDIT } from './doors-wiring-coverage-audit';

export type Batch18VoidOption =
  | 'void-batch18-keep-batch17'
  | 'void-batch17-keep-batch18'
  | 'keep-both-no-double-count';

export const BATCH18_VOID_OPTIONS: Batch18VoidOption[] = [
  'void-batch18-keep-batch17',
  'void-batch17-keep-batch18',
  'keep-both-no-double-count',
];

export interface Batch18ReregisteredEvidence {
  doorId: string;
  trueChainFile: string;
  /** 第十七批登记实证(同 id 在 batch17 plan 名单内) */
  registeredInBatch17: boolean;
  /** 第十八批登记实证(同 id 在 batch18 plan 名单内且明标 alsoRegisteredInBatch17) */
  registeredInBatch18: boolean;
  /** 覆盖对账 duplicateDoorIds 含此门(重登被对账点名,不双计) */
  namedDuplicateInAudit: boolean;
  /** 两批登记的 trueChainFile 逐字全等,同一门不是同名异门 */
  sameTrueChainFile: boolean;
  evidenceNote: string;
}

export interface Batch18VoidPackItem extends Batch18ReregisteredEvidence {
  voidOptions: Batch18VoidOption[];
  /** 裁定权只在指挥官,六弟不自裁 */
  rulingOwner: 'commander';
  /** 证据清单齐(双登+对账点名+同文件)才算可裁;缺件先补证据 */
  evidenceComplete: boolean;
  missingEvidence: string[];
  /** 无裁定不动:恒 false,裁定包永不授权删登记 */
  deleteRegistrationAllowed: false;
  /** 不双计:此门在计划唯一数中只计一次,毛登记多出的 1 不入扩接数 */
  countedOnceInUniquePlanned: true;
  actionWithoutRuling: 'none-hold';
}

export interface Batch18VoidPackResult {
  enabled: boolean;
  verdict: 'blocked-default-off' | 'awaiting-commander-ruling' | 'empty-not-pass';
  items: Batch18VoidPackItem[];
  totals: {
    reregisteredDoors: number;
    evidenceComplete: number;
    evidenceIncomplete: number;
    awaitingRuling: number;
    /** 毛登记多出数 = 重登门数,不双计入唯一计划数 */
    grossOvercount: number;
    deleteRegistrationAllowed: 0;
    delivered: 0;
    chainClosed: 0;
  };
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 组作废裁定包:逐门核重登证据清单,裁定选项恒定,缺证据门点名缺件
 * 仍入包待补,不因缺件被悄悄剔除。同门重复上报直接抛,不双计。
 */
export function buildBatch18VoidPack(
  doors: Batch18ReregisteredEvidence[],
  options: { enabled?: boolean } = {},
): Batch18VoidPackResult {
  const enabled = options.enabled ?? false;
  const seen = new Set<string>();
  const items: Batch18VoidPackItem[] = doors.map((door) => {
    if (seen.has(door.doorId)) {
      throw new Error(`重登门重复上报不双计: ${door.doorId}`);
    }
    seen.add(door.doorId);
    const missingEvidence: string[] = [];
    if (!door.registeredInBatch17) missingEvidence.push('batch17-registration-proof');
    if (!door.registeredInBatch18) missingEvidence.push('batch18-registration-proof');
    if (!door.namedDuplicateInAudit) missingEvidence.push('coverage-audit-duplicate-naming');
    if (!door.sameTrueChainFile) missingEvidence.push('same-true-chain-file-proof');
    if (!door.evidenceNote?.trim()) missingEvidence.push('evidence-note');
    return {
      ...door,
      voidOptions: [...BATCH18_VOID_OPTIONS],
      rulingOwner: 'commander' as const,
      evidenceComplete: missingEvidence.length === 0,
      missingEvidence,
      deleteRegistrationAllowed: false as const,
      countedOnceInUniquePlanned: true as const,
      actionWithoutRuling: 'none-hold' as const,
    };
  });
  return {
    enabled,
    verdict: !enabled
      ? 'blocked-default-off'
      : items.length === 0
        ? 'empty-not-pass'
        : 'awaiting-commander-ruling',
    items,
    totals: {
      reregisteredDoors: items.length,
      evidenceComplete: items.filter((i) => i.evidenceComplete).length,
      evidenceIncomplete: items.filter((i) => !i.evidenceComplete).length,
      awaitingRuling: items.length,
      grossOvercount: items.length,
      deleteRegistrationAllowed: 0,
      delivered: 0,
      chainClosed: 0,
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export type Batch18RegistrationAction =
  | 'delete-registration'
  | 'void-batch18'
  | 'void-batch17'
  | 'keep-both'
  | 'double-count';

/**
 * 无裁定不动闸:删登记恒抛(裁定包永不授权删除,删除属保留域另行放行);
 * 双计恒抛(裁定选了两批都保留也只记账不双计);默认关恒抛;其余处置
 * 须指挥官裁定证据引用,且裁定选项须与动作对应(作废十八批↔
 * void-batch18-keep-batch17、作废十七批↔void-batch17-keep-batch18、
 * 两批保留↔keep-both-no-double-count),证据不齐先补证据再处置。
 */
export function assertBatch18RegistrationActionAllowed(
  item: Batch18VoidPackItem,
  action: Batch18RegistrationAction,
  options: {
    enabled?: boolean;
    commanderRulingRef?: string;
    rulingOption?: Batch18VoidOption;
  } = {},
): void {
  if (action === 'delete-registration') {
    throw new Error(`裁定包不授权删登记: ${item.doorId}`);
  }
  if (action === 'double-count') {
    throw new Error(`重登门不双计,裁定后仍只计一次: ${item.doorId}`);
  }
  if (!(options.enabled ?? false)) {
    throw new Error(`第十八批作废裁定包默认关,处置被挡: ${item.doorId}`);
  }
  if (!options.commanderRulingRef?.trim()) {
    throw new Error(`无裁定不动,须指挥官裁定后才处置: ${item.doorId}`);
  }
  const optionForAction: Record<string, Batch18VoidOption> = {
    'void-batch18': 'void-batch18-keep-batch17',
    'void-batch17': 'void-batch17-keep-batch18',
    'keep-both': 'keep-both-no-double-count',
  };
  if (options.rulingOption !== optionForAction[action]) {
    throw new Error(
      `裁定选项与动作不对应: ${item.doorId} action=${action} ruling=${options.rulingOption ?? 'none'}`,
    );
  }
  if (!item.evidenceComplete) {
    throw new Error(
      `证据清单不齐先补证据再处置: ${item.doorId} missing=${item.missingEvidence.join(',')}`,
    );
  }
}

export interface DoorsBatch18VoidPack extends Batch18VoidPackResult {
  kind: 'meaning-engine-doors-batch18-void-pack';
  snapshotAt: string;
  enabled: false;
}

const batch17ById = new Map(DOORS_WIRING_BATCH17_PLAN.doors.map((d) => [d.id, d]));
const auditDuplicateIds = new Set(DOORS_WIRING_COVERAGE_AUDIT.duplicateDoorIds);

const DOOR_EVIDENCE: Batch18ReregisteredEvidence[] =
  DOORS_WIRING_BATCH18_PLAN.doors.map((door) => {
    const inBatch17 = batch17ById.get(door.id);
    return {
      doorId: door.id,
      trueChainFile: door.trueChainFile,
      registeredInBatch17: inBatch17 !== undefined,
      registeredInBatch18: door.alsoRegisteredInBatch17 === true,
      namedDuplicateInAudit: auditDuplicateIds.has(door.id),
      sameTrueChainFile: inBatch17?.trueChainFile === door.trueChainFile,
      evidenceNote:
        '第十七批 batch15-tail-unregistered 补登,第十八批复核重登明标 alsoRegisteredInBatch17;覆盖对账 duplicateDoorIds 点名,毛登记160唯一156不双计;门已真接总览,作废对象只是重复登记待裁',
    };
  });

// 包内门号须与覆盖对账 duplicateDoorIds 逐件相等,漂移即抛不冒充对平。
const packDoorIds = DOOR_EVIDENCE.map((d) => d.doorId).sort();
const auditDoorIds = [...auditDuplicateIds].sort();
if (JSON.stringify(packDoorIds) !== JSON.stringify(auditDoorIds)) {
  throw new Error(
    `作废裁定包门号与覆盖对账漂移: pack=${packDoorIds.join(',')} audit=${auditDoorIds.join(',')}`,
  );
}

export const DOORS_BATCH18_VOID_PACK: DoorsBatch18VoidPack = {
  kind: 'meaning-engine-doors-batch18-void-pack',
  snapshotAt: '2026-12-25T17:03:00+08:00',
  ...buildBatch18VoidPack(DOOR_EVIDENCE),
  enabled: false,
};
