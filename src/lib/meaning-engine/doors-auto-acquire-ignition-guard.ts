// 数据源自动化获取 · 点火守卫口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收;
//  大脑记账机器干活、台账每源一行先入账再点火 · liudi-new-s5w152-1225)
//
// 本片只建「点火守卫」口径模型(纯内存状态机),不真点火、不碰 D1、不推仓:
// - 三关齐才许点火:三写齐(d1-registry-row D1 注册表插行 / farm-dimension
//   农场加维 / ledger-entry 台账入账)+ 合法门(门形 official/licensed/public
//   且许可已核)+ 偏差清零(未销偏差数=0 且带核查证据);缺任一关点火授权
//   直接抛并逐项点名缺哪关,不垫数、不冒充可点火。
// - 重复点火拒:每源点火授权只记一次,二次授权直接抛防重复点火/刷账;
//   授权后前置条件锁定,改三写/合法门/偏差快照直接抛,变更须新登记另账。
// - 每关证据必填:三写逐写、合法门、偏差核查都须带 evidenceRef 与 at,
//   无证据直接抛不记账;unknown 门形/许可未核不许过合法门关;
//   偏差未清零如实记账但挡点火,不抹账、不自动销偏差(销账归指挥官验收)。
// - 授权≠真点火:本片只记点火授权口径,trueIgnition 恒 false,真点火归
//   总线触发/闹钟例程另账;授权过不等于已抓取/已入仓/已送达/已验收。
// - 汇总诚实:空守卫 allAuthorized=false 不算通过;被挡源单列 blocked 名单
//   逐项点名卡在哪关,不混入已授权名单、不双计。
// - 默认关 fail-closed:enabled 默认 false;关着时守卫记账照常(维护动作,
//   不真点火),但点火授权直接抛、可点火名单恒空。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   220/221/222 为指挥官报数,明标未独立核验,不进点火判定冒充实测。

export type IgnitionWriteKind =
  | 'd1-registry-row'
  | 'farm-dimension'
  | 'ledger-entry';

export const IGNITION_WRITE_KINDS: readonly IgnitionWriteKind[] = [
  'd1-registry-row',
  'farm-dimension',
  'ledger-entry',
] as const;

export type IgnitionGateShape = 'official' | 'licensed' | 'public' | 'unknown';

export type IgnitionGuardStatus = 'guard-blocked' | 'ignition-authorized';

export interface IgnitionWriteRecord {
  kind: IgnitionWriteKind;
  evidenceRef: string;
  at: string;
}

export interface IgnitionLegalGateRecord {
  gateShape: IgnitionGateShape;
  /** 许可已核才许过关;未核如实记账但挡点火。 */
  licenseChecked: boolean;
  evidenceRef: string;
  at: string;
}

export interface IgnitionDeviationCheckRecord {
  /** 未销偏差数;0 才清零,>0 如实记账但挡点火,不抹账。 */
  openDeviations: number;
  evidenceRef: string;
  at: string;
}

export interface IgnitionAuthorizationRecord {
  evidenceRef: string;
  at: string;
}

export interface IgnitionGuardEntry {
  doorId: string;
  sourceName: string;
  writes: Partial<Record<IgnitionWriteKind, IgnitionWriteRecord>>;
  legalGate: IgnitionLegalGateRecord | null;
  deviationCheck: IgnitionDeviationCheckRecord | null;
  status: IgnitionGuardStatus;
  authorization: IgnitionAuthorizationRecord | null;
  /** 授权不真点火:恒 false,真点火归总线触发/闹钟例程另账。 */
  trueIgnition: false;
}

export interface IgnitionGuardRegistry {
  enabled: boolean;
  entries: Map<string, IgnitionGuardEntry>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const AUTO_ACQUIRE_IGNITION_GUARD_SNAPSHOT = {
  defaultEnabled: false,
  emptyIsAuthorized: false,
  repeatIgnitionRejected: true,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createIgnitionGuardRegistry(enabled = false): IgnitionGuardRegistry {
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
    throw new Error(`auto-acquire-ignition-guard: evidenceRef required for ${label}`);
  }
  if (!Number.isFinite(Date.parse(at))) {
    throw new Error(`auto-acquire-ignition-guard: invalid at for ${label}: ${at}`);
  }
}

function getEntry(registry: IgnitionGuardRegistry, doorId: string): IgnitionGuardEntry {
  const entry = registry.entries.get(doorId);
  if (!entry) {
    throw new Error(
      `auto-acquire-ignition-guard: unknown doorId ${doorId}, register guard first`,
    );
  }
  return entry;
}

function requireUnlocked(entry: IgnitionGuardEntry, label: string): void {
  if (entry.status === 'ignition-authorized') {
    throw new Error(
      `auto-acquire-ignition-guard: ${entry.doorId} already ignition-authorized, ${label} locked, re-register instead`,
    );
  }
}

/** 缺写点名:按三写固定序逐项列缺,齐全恒空数组。 */
export function ignitionGuardMissingWrites(
  entry: IgnitionGuardEntry,
): IgnitionWriteKind[] {
  return IGNITION_WRITE_KINDS.filter((kind) => !entry.writes[kind]);
}

/**
 * 点火挡关点名:三写缺项逐写列、合法门缺/门形 unknown/许可未核列、
 * 偏差未核/未清零列;三关全齐恒空数组。
 */
export function ignitionGuardBlockers(entry: IgnitionGuardEntry): string[] {
  const blockers: string[] = ignitionGuardMissingWrites(entry).map(
    (kind) => `write:${kind}`,
  );
  if (!entry.legalGate) {
    blockers.push('legal-gate:missing');
  } else {
    if (entry.legalGate.gateShape === 'unknown') {
      blockers.push('legal-gate:unknown-shape');
    }
    if (!entry.legalGate.licenseChecked) {
      blockers.push('legal-gate:license-unchecked');
    }
  }
  if (!entry.deviationCheck) {
    blockers.push('deviations:unchecked');
  } else if (entry.deviationCheck.openDeviations > 0) {
    blockers.push(`deviations:open-${entry.deviationCheck.openDeviations}`);
  }
  return blockers;
}

/** 守卫登记:只建条目,不真点火;重复登记直接抛防双计。 */
export function registerIgnitionGuard(
  registry: IgnitionGuardRegistry,
  doorId: string,
  sourceName: string,
): IgnitionGuardEntry {
  if (!doorId || !doorId.trim()) {
    throw new Error('auto-acquire-ignition-guard: doorId required');
  }
  if (!sourceName || !sourceName.trim()) {
    throw new Error('auto-acquire-ignition-guard: sourceName required');
  }
  if (registry.entries.has(doorId)) {
    throw new Error(`auto-acquire-ignition-guard: duplicate doorId ${doorId}`);
  }
  const entry: IgnitionGuardEntry = {
    doorId,
    sourceName,
    writes: {},
    legalGate: null,
    deviationCheck: null,
    status: 'guard-blocked',
    authorization: null,
    trueIgnition: false,
  };
  registry.entries.set(doorId, entry);
  return entry;
}

/** 记一写(三写点):证据必填,同写重复直接抛防刷账,授权后锁定。 */
export function recordIgnitionWrite(
  registry: IgnitionGuardRegistry,
  doorId: string,
  record: IgnitionWriteRecord,
): IgnitionGuardEntry {
  const entry = getEntry(registry, doorId);
  requireUnlocked(entry, `write ${record.kind}`);
  if (!IGNITION_WRITE_KINDS.includes(record.kind)) {
    throw new Error(`auto-acquire-ignition-guard: invalid write kind ${record.kind}`);
  }
  requireEvidence(record.evidenceRef, record.at, `write ${record.kind}`);
  if (entry.writes[record.kind]) {
    throw new Error(
      `auto-acquire-ignition-guard: write ${record.kind} already recorded for ${doorId}`,
    );
  }
  entry.writes[record.kind] = { ...record };
  return entry;
}

/**
 * 记合法门关:门形与许可核查如实记账——unknown 门形/许可未核不抛错抹账,
 * 但在 blockers 里挡点火;重复记合法门直接抛,授权后锁定。
 */
export function recordIgnitionLegalGate(
  registry: IgnitionGuardRegistry,
  doorId: string,
  record: IgnitionLegalGateRecord,
): IgnitionGuardEntry {
  const entry = getEntry(registry, doorId);
  requireUnlocked(entry, 'legal-gate');
  requireEvidence(record.evidenceRef, record.at, 'legal-gate');
  if (entry.legalGate) {
    throw new Error(
      `auto-acquire-ignition-guard: legal-gate already recorded for ${doorId}`,
    );
  }
  entry.legalGate = { ...record };
  return entry;
}

/**
 * 记偏差核查:未销偏差数如实记账——>0 不抛错抹账,但挡点火;
 * 坏计数(负数/非整数)直接抛;重复核查直接抛,授权后锁定。
 * 本片不销偏差,清零须带核查证据,销账归指挥官逐项验收另账。
 */
export function recordIgnitionDeviationCheck(
  registry: IgnitionGuardRegistry,
  doorId: string,
  record: IgnitionDeviationCheckRecord,
): IgnitionGuardEntry {
  const entry = getEntry(registry, doorId);
  requireUnlocked(entry, 'deviation-check');
  requireEvidence(record.evidenceRef, record.at, 'deviation-check');
  if (!Number.isInteger(record.openDeviations) || record.openDeviations < 0) {
    throw new Error(
      `auto-acquire-ignition-guard: invalid openDeviations ${record.openDeviations} for ${doorId}`,
    );
  }
  if (entry.deviationCheck) {
    throw new Error(
      `auto-acquire-ignition-guard: deviation-check already recorded for ${doorId}`,
    );
  }
  entry.deviationCheck = { ...record };
  return entry;
}

/**
 * 点火授权:默认关直接抛;三关未齐直接抛并逐项点名挡关;
 * 已授权再授权直接抛(重复点火拒)。授权只记口径,trueIgnition 恒 false。
 */
export function authorizeIgnition(
  registry: IgnitionGuardRegistry,
  doorId: string,
  record: IgnitionAuthorizationRecord,
): IgnitionGuardEntry {
  if (!registry.enabled) {
    throw new Error('auto-acquire-ignition-guard: fail-closed, ignition guard disabled');
  }
  const entry = getEntry(registry, doorId);
  requireEvidence(record.evidenceRef, record.at, 'ignition-authorization');
  if (entry.status === 'ignition-authorized') {
    throw new Error(
      `auto-acquire-ignition-guard: repeat ignition rejected for ${doorId}, already authorized at ${entry.authorization?.at}`,
    );
  }
  const blockers = ignitionGuardBlockers(entry);
  if (blockers.length > 0) {
    throw new Error(
      `auto-acquire-ignition-guard: ignition blocked for ${doorId}, blockers ${blockers.join(', ')}`,
    );
  }
  entry.status = 'ignition-authorized';
  entry.authorization = { ...record };
  return entry;
}

export interface IgnitionGuardBlockedItem {
  doorId: string;
  blockers: string[];
}

export interface IgnitionGuardSummary {
  enabled: boolean;
  total: number;
  authorized: number;
  blocked: IgnitionGuardBlockedItem[];
  /** 空守卫恒 false:没登记不说明可点火。 */
  allAuthorized: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function summarizeIgnitionGuard(
  registry: IgnitionGuardRegistry,
): IgnitionGuardSummary {
  const blocked: IgnitionGuardBlockedItem[] = [];
  let authorized = 0;
  for (const entry of registry.entries.values()) {
    if (entry.status === 'ignition-authorized') {
      authorized += 1;
    } else {
      blocked.push({ doorId: entry.doorId, blockers: ignitionGuardBlockers(entry) });
    }
  }
  const total = registry.entries.size;
  return {
    enabled: registry.enabled,
    total,
    authorized,
    blocked,
    allAuthorized: total > 0 && blocked.length === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 可点火名单:默认关恒空;开着也只列三关全齐且未授权者,防重复点火。 */
export function ignitionGuardIgnitableDoors(registry: IgnitionGuardRegistry): string[] {
  if (!registry.enabled) return [];
  return [...registry.entries.values()]
    .filter(
      (entry) =>
        entry.status !== 'ignition-authorized' &&
        ignitionGuardBlockers(entry).length === 0,
    )
    .map((entry) => entry.doorId);
}
