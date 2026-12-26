// 数据源自动化获取 · 源退役口径 · 自动化获取升级第三十二片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收;
//  增源只改队列,退役同理只走队列与开关口径 · liudi-auto-s1w49-1225)
//
// 本片只建「源退役」口径模型(纯内存状态机),不真退役、不碰 D1、不推仓:
// - 退役三步严格序:queue-stopped(停队列,不再新排)→ switch-closed
//   (关会员开关,用户与用户 AI 同一开关同关)→ ledger-retained
//   (留账不删,台账/目录卡/回执保留可查);跳步/倒序直接抛并点名卡步,
//   不许先关开关再停队列冒充按序退役。
// - 留账不删恒定:deleteLedger 恒 false,删账动作恒抛(开关打开也不放行);
//   退役≠删除,历史数据与账本保留,删除走生命周期口径另账,不在本片。
// - 偏差随附:退役须随附偏差快照(未销偏差逐条 id 随附,空清单须明示
//   核查证据);未销偏差随退役单保留待指挥官逐项验收,不因退役自动销账、
//   不抹账;偏差快照未随附不许完成退役。
// - 每步证据必填:须带 evidenceRef 与 at,无证据直接抛不记账;
//   同步重复记账、重复退役登记、重复完成退役直接抛防刷账;
//   退役原因必填,无原因不登记。
// - 完成≠真退役:trueRetirement 恒 false,真停队列/真关开关归现役
//   农场与会员系统另账;完成只记口径,不等于已停抓/已下架/已验收。
// - 汇总诚实:空登记 allRetired=false 不算通过;半退役源单列 pending
//   名单逐项点名卡在哪步/偏差随附未到,不混入已退役名单、不双计。
// - 默认关 fail-closed:enabled 默认 false;关着时退役记账照常(维护动作,
//   不真退役),但完成退役直接抛、可完成名单恒空。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   220/221/222 为指挥官报数,明标未独立核验,不进退役判定冒充实测。

export type SourceRetireStep =
  | 'queue-stopped'
  | 'switch-closed'
  | 'ledger-retained';

export const SOURCE_RETIRE_STEPS: readonly SourceRetireStep[] = [
  'queue-stopped',
  'switch-closed',
  'ledger-retained',
] as const;

export type SourceRetireStatus = 'retire-pending' | 'retired';

export interface SourceRetireStepRecord {
  step: SourceRetireStep;
  evidenceRef: string;
  at: string;
}

export interface SourceRetireDeviationSnapshot {
  /** 未销偏差 id 逐条随附;空数组=核查后无未销,须带核查证据。 */
  openDeviationIds: string[];
  evidenceRef: string;
  at: string;
}

export interface SourceRetireCompletionRecord {
  evidenceRef: string;
  at: string;
}

export interface SourceRetireEntry {
  doorId: string;
  sourceName: string;
  reason: string;
  steps: Partial<Record<SourceRetireStep, SourceRetireStepRecord>>;
  deviationSnapshot: SourceRetireDeviationSnapshot | null;
  status: SourceRetireStatus;
  completion: SourceRetireCompletionRecord | null;
  /** 留账不删恒定:退役永不授权删账。 */
  deleteLedger: false;
  /** 完成不真退役:恒 false,真停队列/真关开关归现役系统另账。 */
  trueRetirement: false;
}

export interface SourceRetireRegistry {
  enabled: boolean;
  entries: Map<string, SourceRetireEntry>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const AUTO_ACQUIRE_SOURCE_RETIRE_SNAPSHOT = {
  defaultEnabled: false,
  emptyIsRetired: false,
  deleteLedgerAllowed: false,
  deviationsCarriedOver: true,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createSourceRetireRegistry(enabled = false): SourceRetireRegistry {
  return {
    enabled,
    entries: new Map(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function requireEvidence(evidenceRef: string, at: string, label: string): void {
  if (!evidenceRef || !evidenceRef.trim()) {
    throw new Error(`auto-acquire-source-retire: evidenceRef required for ${label}`);
  }
  if (!Number.isFinite(Date.parse(at))) {
    throw new Error(`auto-acquire-source-retire: invalid at for ${label}: ${at}`);
  }
}

function getEntry(registry: SourceRetireRegistry, doorId: string): SourceRetireEntry {
  const entry = registry.entries.get(doorId);
  if (!entry) {
    throw new Error(
      `auto-acquire-source-retire: unknown doorId ${doorId}, register retirement first`,
    );
  }
  return entry;
}

function requireNotRetired(entry: SourceRetireEntry, label: string): void {
  if (entry.status === 'retired') {
    throw new Error(
      `auto-acquire-source-retire: ${entry.doorId} already retired, ${label} locked, re-register instead`,
    );
  }
}

/** 缺步点名:按三步固定序逐项列缺,齐全恒空数组。 */
export function sourceRetireMissingSteps(entry: SourceRetireEntry): SourceRetireStep[] {
  return SOURCE_RETIRE_STEPS.filter((step) => !entry.steps[step]);
}

/**
 * 退役挡关点名:缺步逐项列、偏差快照未随附列;
 * 未销偏差随附不挡完成(随单保留待验收),只在汇总点名,不自动销。
 */
export function sourceRetireBlockers(entry: SourceRetireEntry): string[] {
  const blockers: string[] = sourceRetireMissingSteps(entry).map(
    (step) => `step:${step}`,
  );
  if (!entry.deviationSnapshot) {
    blockers.push('deviations:not-attached');
  }
  return blockers;
}

/** 退役登记:只建条目,不真退役;原因必填,重复登记直接抛防双计。 */
export function registerSourceRetire(
  registry: SourceRetireRegistry,
  doorId: string,
  sourceName: string,
  reason: string,
): SourceRetireEntry {
  if (!doorId || !doorId.trim()) {
    throw new Error('auto-acquire-source-retire: doorId required');
  }
  if (!sourceName || !sourceName.trim()) {
    throw new Error('auto-acquire-source-retire: sourceName required');
  }
  if (!reason || !reason.trim()) {
    throw new Error('auto-acquire-source-retire: retire reason required');
  }
  if (registry.entries.has(doorId)) {
    throw new Error(`auto-acquire-source-retire: duplicate doorId ${doorId}`);
  }
  const entry: SourceRetireEntry = {
    doorId,
    sourceName,
    reason,
    steps: {},
    deviationSnapshot: null,
    status: 'retire-pending',
    completion: null,
    deleteLedger: false,
    trueRetirement: false,
  };
  registry.entries.set(doorId, entry);
  return entry;
}

/**
 * 记一步:严格按序——前步未过直接抛并点名卡步;证据必填;
 * 同步重复直接抛防刷账;已退役后锁定。
 */
export function recordSourceRetireStep(
  registry: SourceRetireRegistry,
  doorId: string,
  record: SourceRetireStepRecord,
): SourceRetireEntry {
  const entry = getEntry(registry, doorId);
  requireNotRetired(entry, `step ${record.step}`);
  if (!SOURCE_RETIRE_STEPS.includes(record.step)) {
    throw new Error(`auto-acquire-source-retire: invalid step ${record.step}`);
  }
  requireEvidence(record.evidenceRef, record.at, `step ${record.step}`);
  if (entry.steps[record.step]) {
    throw new Error(
      `auto-acquire-source-retire: step ${record.step} already recorded for ${doorId}`,
    );
  }
  const stepIndex = SOURCE_RETIRE_STEPS.indexOf(record.step);
  for (const prior of SOURCE_RETIRE_STEPS.slice(0, stepIndex)) {
    if (!entry.steps[prior]) {
      throw new Error(
        `auto-acquire-source-retire: step ${record.step} out of order for ${doorId}, missing prior step ${prior}`,
      );
    }
  }
  entry.steps[record.step] = { ...record };
  return entry;
}

/**
 * 随附偏差快照:未销偏差逐条 id 随附,空清单须带核查证据明示无未销;
 * 重复 id/空 id 直接抛不垫数;重复随附直接抛,已退役后锁定。
 * 本片不销偏差,随附的未销偏差保留待指挥官逐项验收另账。
 */
export function attachSourceRetireDeviations(
  registry: SourceRetireRegistry,
  doorId: string,
  snapshot: SourceRetireDeviationSnapshot,
): SourceRetireEntry {
  const entry = getEntry(registry, doorId);
  requireNotRetired(entry, 'deviation-snapshot');
  requireEvidence(snapshot.evidenceRef, snapshot.at, 'deviation-snapshot');
  if (entry.deviationSnapshot) {
    throw new Error(
      `auto-acquire-source-retire: deviation snapshot already attached for ${doorId}`,
    );
  }
  const seen = new Set<string>();
  for (const id of snapshot.openDeviationIds) {
    if (!id || !id.trim()) {
      throw new Error(
        `auto-acquire-source-retire: empty deviation id in snapshot for ${doorId}`,
      );
    }
    if (seen.has(id)) {
      throw new Error(
        `auto-acquire-source-retire: duplicate deviation id ${id} in snapshot for ${doorId}`,
      );
    }
    seen.add(id);
  }
  entry.deviationSnapshot = {
    openDeviationIds: [...snapshot.openDeviationIds],
    evidenceRef: snapshot.evidenceRef,
    at: snapshot.at,
  };
  return entry;
}

/**
 * 完成退役:默认关直接抛;三步未齐或偏差未随附直接抛并逐项点名挡关;
 * 已退役再完成直接抛(重复退役拒)。完成只记口径,trueRetirement 恒 false,
 * 随附未销偏差不自动销。
 */
export function completeSourceRetire(
  registry: SourceRetireRegistry,
  doorId: string,
  record: SourceRetireCompletionRecord,
): SourceRetireEntry {
  if (!registry.enabled) {
    throw new Error('auto-acquire-source-retire: fail-closed, source retire gate disabled');
  }
  const entry = getEntry(registry, doorId);
  requireEvidence(record.evidenceRef, record.at, 'retire-completion');
  if (entry.status === 'retired') {
    throw new Error(
      `auto-acquire-source-retire: repeat retirement rejected for ${doorId}, already retired at ${entry.completion?.at}`,
    );
  }
  const blockers = sourceRetireBlockers(entry);
  if (blockers.length > 0) {
    throw new Error(
      `auto-acquire-source-retire: retirement blocked for ${doorId}, blockers ${blockers.join(', ')}`,
    );
  }
  entry.status = 'retired';
  entry.completion = { ...record };
  return entry;
}

/** 删账恒禁:退役留账不删,开关打开也不放行,删除走生命周期口径另账。 */
export function deleteSourceRetireLedger(
  registry: SourceRetireRegistry,
  doorId: string,
): never {
  getEntry(registry, doorId);
  throw new Error(
    `auto-acquire-source-retire: ledger deletion forbidden for ${doorId}, retirement retains ledger`,
  );
}

export interface SourceRetirePendingItem {
  doorId: string;
  blockers: string[];
}

export interface SourceRetireSummary {
  enabled: boolean;
  total: number;
  retired: number;
  pending: SourceRetirePendingItem[];
  /** 随附未销偏差总数(已退役+待退役):退役不销偏差,如实点名。 */
  carriedOpenDeviations: number;
  /** 空登记恒 false:没登记不说明已退役。 */
  allRetired: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function summarizeSourceRetire(
  registry: SourceRetireRegistry,
): SourceRetireSummary {
  const pending: SourceRetirePendingItem[] = [];
  let retired = 0;
  let carriedOpenDeviations = 0;
  for (const entry of registry.entries.values()) {
    carriedOpenDeviations += entry.deviationSnapshot?.openDeviationIds.length ?? 0;
    if (entry.status === 'retired') {
      retired += 1;
    } else {
      pending.push({ doorId: entry.doorId, blockers: sourceRetireBlockers(entry) });
    }
  }
  const total = registry.entries.size;
  return {
    enabled: registry.enabled,
    total,
    retired,
    pending,
    carriedOpenDeviations,
    allRetired: total > 0 && pending.length === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 可完成名单:默认关恒空;开着也只列三步齐+偏差随附且未退役者,防重复退役。 */
export function sourceRetireCompletableDoors(registry: SourceRetireRegistry): string[] {
  if (!registry.enabled) return [];
  return [...registry.entries.values()]
    .filter(
      (entry) =>
        entry.status !== 'retired' && sourceRetireBlockers(entry).length === 0,
    )
    .map((entry) => entry.doorId);
}
