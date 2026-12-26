// 数据源自动化获取 · 增源上车清单口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收;
//  增源只改队列、合法门优先、目录卡读回、台账先入账再点火
//  · liudi-new-s5w151-1225)
//
// 本片只建「增源上车清单」口径模型(纯内存状态机),不真登记、不碰 D1、不推仓:
// - 上车四段严格序:queue-registration(队列登记)→ legal-gate(合法门核验)
//   → catalog-card(目录卡)→ three-writes(三写点齐);前段未过后段直接抛,
//   不许跳段上车、不许倒序补账冒充按序完成。
// - 三写点齐才可点火:three-writes 段内三写逐项记账——d1-registry-row
//   (D1 注册表插行)、farm-dimension(农场加维)、ledger-entry(台账入账);
//   三写缺任一恒 onboard-pending 并逐项点名缺哪写;四段全齐状态才翻
//   ready-to-ignite,可点火≠已点火/已抓取/已入仓/已验收,ignited 恒 false。
// - 每段每写证据必填:须带 evidenceRef 与 at,无证据直接抛不记账;
//   同段/同写重复记账直接抛防刷账;合法门段须带门形
//   (official/licensed/public),unknown 门形不许过合法门段,升偏差另账。
// - 清单汇总诚实:空清单 allReady=false 不算通过;半上车源单列 pending
//   名单逐项点名卡在哪段/缺哪写,不混入 ready 名单、不双计。
// - 默认关 fail-closed:enabled 默认 false;关着时清单记账照常(维护动作,
//   不真登记不点火),但点火断言直接抛、可点火名单恒空。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   220/221/222 为指挥官报数,明标未独立核验,不进上车判定冒充实测。

export type SourceOnboardStage =
  | 'queue-registration'
  | 'legal-gate'
  | 'catalog-card'
  | 'three-writes';

export const SOURCE_ONBOARD_STAGES: readonly SourceOnboardStage[] = [
  'queue-registration',
  'legal-gate',
  'catalog-card',
  'three-writes',
] as const;

export type SourceOnboardGateShape = 'official' | 'licensed' | 'public' | 'unknown';

export type SourceOnboardWriteKind =
  | 'd1-registry-row'
  | 'farm-dimension'
  | 'ledger-entry';

export const SOURCE_ONBOARD_WRITE_KINDS: readonly SourceOnboardWriteKind[] = [
  'd1-registry-row',
  'farm-dimension',
  'ledger-entry',
] as const;

export type SourceOnboardStatus = 'onboard-pending' | 'ready-to-ignite';

export interface SourceOnboardStageRecord {
  stage: SourceOnboardStage;
  evidenceRef: string;
  at: string;
  /** 仅 legal-gate 段必填:核验过的门形,unknown 不许过段。 */
  gateShape?: SourceOnboardGateShape;
}

export interface SourceOnboardWriteRecord {
  kind: SourceOnboardWriteKind;
  evidenceRef: string;
  at: string;
}

export interface SourceOnboardEntry {
  doorId: string;
  sourceName: string;
  stages: Partial<Record<SourceOnboardStage, SourceOnboardStageRecord>>;
  writes: Partial<Record<SourceOnboardWriteKind, SourceOnboardWriteRecord>>;
  status: SourceOnboardStatus;
  /** 四段全齐(三写齐)的时刻;未齐恒 null,不垫数。 */
  readyAt: string | null;
  /** 上车不点火:恒 false,点火归总线触发/闹钟例程另账。 */
  ignited: false;
}

export interface SourceOnboardRegistry {
  enabled: boolean;
  entries: Map<string, SourceOnboardEntry>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const AUTO_ACQUIRE_SOURCE_ONBOARD_SNAPSHOT = {
  defaultEnabled: false,
  emptyIsReady: false,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createSourceOnboardRegistry(enabled = false): SourceOnboardRegistry {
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
    throw new Error(`auto-acquire-source-onboard: evidenceRef required for ${label}`);
  }
  if (!Number.isFinite(Date.parse(at))) {
    throw new Error(`auto-acquire-source-onboard: invalid at for ${label}: ${at}`);
  }
}

function getEntry(registry: SourceOnboardRegistry, doorId: string): SourceOnboardEntry {
  const entry = registry.entries.get(doorId);
  if (!entry) {
    throw new Error(`auto-acquire-source-onboard: unknown doorId ${doorId}, onboard first`);
  }
  return entry;
}

/** 缺段点名:按四段固定序逐项列缺(three-writes 段以三写齐为准),齐全恒空。 */
export function sourceOnboardMissingStages(entry: SourceOnboardEntry): SourceOnboardStage[] {
  return SOURCE_ONBOARD_STAGES.filter((stage) =>
    stage === 'three-writes'
      ? sourceOnboardMissingWrites(entry).length > 0
      : !entry.stages[stage],
  );
}

/** 缺写点名:按三写固定序逐项列缺,齐全恒空数组。 */
export function sourceOnboardMissingWrites(
  entry: SourceOnboardEntry,
): SourceOnboardWriteKind[] {
  return SOURCE_ONBOARD_WRITE_KINDS.filter((kind) => !entry.writes[kind]);
}

function refreshStatus(entry: SourceOnboardEntry, at: string): void {
  if (sourceOnboardMissingStages(entry).length === 0) {
    entry.status = 'ready-to-ignite';
    entry.readyAt = at;
  } else {
    entry.status = 'onboard-pending';
    entry.readyAt = null;
  }
}

/** 上车登记:只建清单条目,不真登记、不点火;重复上车直接抛防双计。 */
export function onboardSource(
  registry: SourceOnboardRegistry,
  doorId: string,
  sourceName: string,
): SourceOnboardEntry {
  if (!doorId || !doorId.trim()) {
    throw new Error('auto-acquire-source-onboard: doorId required');
  }
  if (!sourceName || !sourceName.trim()) {
    throw new Error('auto-acquire-source-onboard: sourceName required');
  }
  if (registry.entries.has(doorId)) {
    throw new Error(`auto-acquire-source-onboard: duplicate doorId ${doorId}`);
  }
  const entry: SourceOnboardEntry = {
    doorId,
    sourceName,
    stages: {},
    writes: {},
    status: 'onboard-pending',
    readyAt: null,
    ignited: false,
  };
  registry.entries.set(doorId, entry);
  return entry;
}

/**
 * 记一段(前三段):严格按序——前段未过直接抛并点名卡段;
 * legal-gate 段须带已核门形,unknown 不许过段。
 * three-writes 段不走此口,逐写走 recordSourceOnboardWrite。
 */
export function recordSourceOnboardStage(
  registry: SourceOnboardRegistry,
  doorId: string,
  record: SourceOnboardStageRecord,
): SourceOnboardEntry {
  const entry = getEntry(registry, doorId);
  if (record.stage === 'three-writes') {
    throw new Error(
      'auto-acquire-source-onboard: three-writes recorded per write, not as one stage',
    );
  }
  if (!SOURCE_ONBOARD_STAGES.includes(record.stage)) {
    throw new Error(`auto-acquire-source-onboard: invalid stage ${record.stage}`);
  }
  requireEvidence(record.evidenceRef, record.at, `stage ${record.stage}`);
  if (entry.stages[record.stage]) {
    throw new Error(
      `auto-acquire-source-onboard: stage ${record.stage} already recorded for ${doorId}`,
    );
  }
  const stageIndex = SOURCE_ONBOARD_STAGES.indexOf(record.stage);
  for (const prior of SOURCE_ONBOARD_STAGES.slice(0, stageIndex)) {
    if (prior !== 'three-writes' && !entry.stages[prior]) {
      throw new Error(
        `auto-acquire-source-onboard: stage ${record.stage} out of order for ${doorId}, missing prior stage ${prior}`,
      );
    }
  }
  if (record.stage === 'legal-gate') {
    if (!record.gateShape) {
      throw new Error('auto-acquire-source-onboard: gateShape required for legal-gate stage');
    }
    if (record.gateShape === 'unknown') {
      throw new Error(
        `auto-acquire-source-onboard: unknown gate shape cannot pass legal-gate for ${doorId}, raise deviation instead`,
      );
    }
  }
  entry.stages[record.stage] = { ...record };
  refreshStatus(entry, record.at);
  return entry;
}

/**
 * 记一写(三写点):前三段未齐直接抛并点名卡段;同写重复直接抛防刷账。
 * 三写齐且前三段齐,状态才翻 ready-to-ignite。
 */
export function recordSourceOnboardWrite(
  registry: SourceOnboardRegistry,
  doorId: string,
  record: SourceOnboardWriteRecord,
): SourceOnboardEntry {
  const entry = getEntry(registry, doorId);
  if (!SOURCE_ONBOARD_WRITE_KINDS.includes(record.kind)) {
    throw new Error(`auto-acquire-source-onboard: invalid write kind ${record.kind}`);
  }
  requireEvidence(record.evidenceRef, record.at, `write ${record.kind}`);
  const missingPrior = SOURCE_ONBOARD_STAGES.slice(0, 3).filter(
    (stage) => !entry.stages[stage],
  );
  if (missingPrior.length > 0) {
    throw new Error(
      `auto-acquire-source-onboard: write ${record.kind} out of order for ${doorId}, missing prior stage ${missingPrior[0]}`,
    );
  }
  if (entry.writes[record.kind]) {
    throw new Error(
      `auto-acquire-source-onboard: write ${record.kind} already recorded for ${doorId}`,
    );
  }
  entry.writes[record.kind] = { ...record };
  refreshStatus(entry, record.at);
  return entry;
}

export interface SourceOnboardPendingItem {
  doorId: string;
  missingStages: SourceOnboardStage[];
  missingWrites: SourceOnboardWriteKind[];
}

export interface SourceOnboardSummary {
  enabled: boolean;
  total: number;
  ready: number;
  pending: SourceOnboardPendingItem[];
  /** 空清单恒 false:没上车不说明可点火。 */
  allReady: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function summarizeSourceOnboard(
  registry: SourceOnboardRegistry,
): SourceOnboardSummary {
  const pending: SourceOnboardPendingItem[] = [];
  let ready = 0;
  for (const entry of registry.entries.values()) {
    if (entry.status === 'ready-to-ignite') {
      ready += 1;
    } else {
      pending.push({
        doorId: entry.doorId,
        missingStages: sourceOnboardMissingStages(entry),
        missingWrites: sourceOnboardMissingWrites(entry),
      });
    }
  }
  const total = registry.entries.size;
  return {
    enabled: registry.enabled,
    total,
    ready,
    pending,
    allReady: total > 0 && pending.length === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 可点火名单:默认关恒空;开着也只列四段全齐者,可点火≠已点火。 */
export function sourceOnboardIgnitableDoors(registry: SourceOnboardRegistry): string[] {
  if (!registry.enabled) return [];
  return [...registry.entries.values()]
    .filter((entry) => entry.status === 'ready-to-ignite')
    .map((entry) => entry.doorId);
}

/** 点火断言:关着直接抛;未齐直接抛并点名缺段/缺写。断言过≠已点火。 */
export function assertSourceOnboardIgnitable(
  registry: SourceOnboardRegistry,
  doorId: string,
): void {
  if (!registry.enabled) {
    throw new Error('auto-acquire-source-onboard: fail-closed, source onboard gate disabled');
  }
  const entry = getEntry(registry, doorId);
  if (entry.status !== 'ready-to-ignite') {
    const missing = [
      ...sourceOnboardMissingStages(entry).map((s) => `stage:${s}`),
      ...sourceOnboardMissingWrites(entry).map((w) => `write:${w}`),
    ];
    throw new Error(
      `auto-acquire-source-onboard: ${doorId} not ready to ignite, missing ${missing.join(', ')}`,
    );
  }
}
