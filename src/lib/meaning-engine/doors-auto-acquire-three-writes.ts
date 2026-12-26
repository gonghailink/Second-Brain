// 数据源自动化获取 · 新增源三写点口径模型 · 自动化获取升级第十六片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收;
//  大脑记账机器干活、台账每源一行先入账再点火;新增源三写点:
//  D1 注册表插行、农场加维、台账入账 · liudi-auto-s1w33-1225)
//
// 本片只建「新增源三写点」口径模型(纯内存状态机),不真写 D1、不碰 D1、不推仓:
// - 三写齐才算登记:每源三写点逐项记账——d1-registry-row(D1 注册表插行)、
//   farm-dimension(农场加维)、ledger-entry(台账入账);三写全齐状态才翻
//   registered,缺任一写恒 pending-three-writes 并逐项点名缺哪写,不垫数、
//   不冒充已登记;登记不等于已点火/已抓取/已入仓/已验收。
// - 先入账再点火:台账入账是三写之一,未三写齐点火断言直接抛并点名缺写;
//   本片不提供真点火/真写 D1 函数,记账只是口径模型。
// - 每写证据必填:每写须带 evidenceRef 与 writtenAt,无证据直接抛不记账;
//   同一写重复记账直接抛防刷账(同证据同写也不重复计),改写须新登记另账。
// - 顺序不写死、齐全才算:三写可任意序到达,但状态只认齐全;半登记源
//   单列 pending 名单供偏差验收,不混入已登记名单、不双计。
// - 默认关 fail-closed:enabled 默认 false;关着时三写记账照常(登记是维护动作,
//   不点火不真写),但点火/可跑断言直接抛、可跑名单恒空。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type ThreeWriteKind = 'd1-registry-row' | 'farm-dimension' | 'ledger-entry';

export const THREE_WRITE_KINDS: readonly ThreeWriteKind[] = [
  'd1-registry-row',
  'farm-dimension',
  'ledger-entry',
] as const;

export type ThreeWritesStatus = 'pending-three-writes' | 'registered';

export interface ThreeWriteRecord {
  kind: ThreeWriteKind;
  /** 该写证据引用(D1 行回读/农场维度登记/台账行),无证据不记账。 */
  evidenceRef: string;
  writtenAt: string;
}

export interface ThreeWritesEntry {
  doorId: string;
  sourceName: string;
  writes: Partial<Record<ThreeWriteKind, ThreeWriteRecord>>;
  status: ThreeWritesStatus;
  /** 三写齐的时刻;未齐恒 null,不垫数。 */
  registeredAt: string | null;
  /** 登记不点火:恒 false,点火归总线触发/闹钟例程另账。 */
  ignited: false;
}

export interface ThreeWritesRegistry {
  enabled: boolean;
  entries: Map<string, ThreeWritesEntry>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function createThreeWritesRegistry(enabled = false): ThreeWritesRegistry {
  return {
    enabled,
    entries: new Map(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 缺写点名:按三写固定序逐项列缺,齐全恒空数组。 */
export function threeWritesMissing(entry: ThreeWritesEntry): ThreeWriteKind[] {
  return THREE_WRITE_KINDS.filter((kind) => !entry.writes[kind]);
}

function refreshStatus(entry: ThreeWritesEntry, at: string): void {
  if (threeWritesMissing(entry).length === 0) {
    entry.status = 'registered';
    entry.registeredAt = at;
  } else {
    entry.status = 'pending-three-writes';
    entry.registeredAt = null;
  }
}

/**
 * 开三写登记:新源先开一行待三写,重复 doorId 直接抛不覆盖。
 * 开行不等于已登记,三写齐才翻 registered。
 */
export function openThreeWritesEntry(
  registry: ThreeWritesRegistry,
  doorId: string,
  sourceName: string,
): ThreeWritesEntry {
  if (!doorId.trim()) throw new Error('three-writes: doorId required');
  if (!sourceName.trim()) throw new Error(`three-writes: sourceName required for ${doorId}`);
  if (registry.entries.has(doorId)) {
    throw new Error(`three-writes: duplicate door ${doorId} (重复开行拒绝,不覆盖)`);
  }
  const entry: ThreeWritesEntry = {
    doorId,
    sourceName,
    writes: {},
    status: 'pending-three-writes',
    registeredAt: null,
    ignited: false,
  };
  registry.entries.set(doorId, entry);
  return entry;
}

/**
 * 记一写:证据必填,同写重复记账直接抛防刷账;
 * 第三写落账当刻状态翻 registered 并记 registeredAt。
 * 本函数只记口径账,不真写 D1/农场/台账。
 */
export function recordThreeWrite(
  registry: ThreeWritesRegistry,
  doorId: string,
  record: ThreeWriteRecord,
): ThreeWritesEntry {
  const entry = registry.entries.get(doorId);
  if (!entry) throw new Error(`three-writes: unknown door ${doorId} (未开行不记写)`);
  if (!THREE_WRITE_KINDS.includes(record.kind)) {
    throw new Error(`three-writes: unknown write kind ${String(record.kind)} for ${doorId}`);
  }
  if (!record.evidenceRef.trim()) {
    throw new Error(`three-writes: evidenceRef required for ${doorId} ${record.kind} (无证据不记账)`);
  }
  if (!record.writtenAt.trim()) {
    throw new Error(`three-writes: writtenAt required for ${doorId} ${record.kind}`);
  }
  if (entry.writes[record.kind]) {
    throw new Error(
      `three-writes: ${record.kind} already recorded for ${doorId} (同写重复记账拒绝防刷账)`,
    );
  }
  entry.writes[record.kind] = { ...record };
  refreshStatus(entry, record.writtenAt);
  return entry;
}

/** 已登记名单:只列三写齐的源,半登记不混入。 */
export function threeWritesRegisteredDoorIds(registry: ThreeWritesRegistry): string[] {
  return [...registry.entries.values()]
    .filter((e) => e.status === 'registered')
    .map((e) => e.doorId)
    .sort();
}

/** 半登记名单:逐源点名缺哪写,供偏差验收,不双计。 */
export function threeWritesPending(
  registry: ThreeWritesRegistry,
): { doorId: string; missing: ThreeWriteKind[] }[] {
  return [...registry.entries.values()]
    .filter((e) => e.status === 'pending-three-writes')
    .map((e) => ({ doorId: e.doorId, missing: threeWritesMissing(e) }))
    .sort((a, b) => a.doorId.localeCompare(b.doorId));
}

/**
 * 点火前断言(先入账再点火):默认关直接抛;未三写齐直接抛并逐项点名缺写;
 * 未知门直接抛不垫结果。本片不提供真点火函数。
 */
export function assertThreeWritesIgnitionAllowed(
  registry: ThreeWritesRegistry,
  doorId: string,
): void {
  if (!registry.enabled) {
    throw new Error('three-writes: registry disabled (fail-closed), no ignition');
  }
  const entry = registry.entries.get(doorId);
  if (!entry) throw new Error(`three-writes: unknown door ${doorId} (未登记不点火)`);
  const missing = threeWritesMissing(entry);
  if (missing.length > 0) {
    throw new Error(
      `three-writes: ${doorId} missing ${missing.join(',')} (三写未齐不算登记,先入账再点火)`,
    );
  }
}

/** 可跑名单:默认关恒空;开闸也只列三写齐已登记源,真跑归闹钟/总线触发。 */
export function threeWritesRunnableDoorIds(registry: ThreeWritesRegistry): string[] {
  if (!registry.enabled) return [];
  return threeWritesRegisteredDoorIds(registry);
}

export interface ThreeWritesSummary {
  opened: number;
  registered: number;
  pending: number;
  missingByKind: Record<ThreeWriteKind, number>;
  ignited: 0;
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 汇总一处可查:开行/已登记/半登记/缺写分账,真数未翻。 */
export function threeWritesSummary(registry: ThreeWritesRegistry): ThreeWritesSummary {
  const missingByKind: Record<ThreeWriteKind, number> = {
    'd1-registry-row': 0,
    'farm-dimension': 0,
    'ledger-entry': 0,
  };
  let registered = 0;
  for (const entry of registry.entries.values()) {
    if (entry.status === 'registered') registered += 1;
    for (const kind of threeWritesMissing(entry)) missingByKind[kind] += 1;
  }
  return {
    opened: registry.entries.size,
    registered,
    pending: registry.entries.size - registered,
    missingByKind,
    ignited: 0,
    enabled: registry.enabled,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export const THREE_WRITES_SNAPSHOT = {
  writePoints: 'd1-registry-row+farm-dimension+ledger-entry',
  registrationRule: 'all-three-writes-required-missing-named-not-registered',
  orderRule: 'any-order-completeness-only',
  ignitionRule: 'ledger-first-no-ignition-before-three-writes-complete',
  evidenceRule: 'evidence-required-per-write-duplicate-write-rejected',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
