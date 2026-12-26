// 数据源自动化获取偏差清单验收台账 · 自动化获取升级第三片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收,增源只改队列不再逐源手工派单,
//  指挥官只验收偏差 · liudi-auto-s1w20-1225)
//
// 指挥官实况(2026-12-25 16:09 截图,本席未独立核验):220 卢旺达官方门 200、
// 真条目样本 5、总数 282;221 布隆迪、222 南苏丹全断连待补;队列可跑,
// 解析器兼容和官方门登记两处偏差已列必修。
//
// 本片只建偏差清单验收台账(纯内存状态机),不真抓取、不碰 D1、不推仓:
// - 三类必修偏差登记:parser-compat(解析器兼容)/ official-gate-registry
//   (官方门登记)/ disconnected-pending(断连待补),逐项入账带源与证据指针,
//   登记本身不等于已修复/已验收。
// - 逐项销账:销账须带修复证据指针;重复销直接抛、未知项销直接抛、
//   无证据销直接抛,不垫数不冒充销账。
// - 验收口径:未销清零才过验收;任一未销在账,验收判定恒为未过,
//   并列出未销清单给指挥官只验收偏差。
// - 默认关 fail-closed:台账 enabled 默认 false,关着时登记/销账/验收断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type AutoAcquireDeviationLedgerKind =
  | 'parser-compat'
  | 'official-gate-registry'
  | 'disconnected-pending';

export interface AutoAcquireDeviationInput {
  /** 偏差唯一 id;重复登记直接抛。 */
  deviationId: string;
  kind: AutoAcquireDeviationLedgerKind;
  /** 出偏差的源/门 id,如 220 卢旺达、221 布隆迪。 */
  sourceId: string;
  detail: string;
  /** 偏差证据指针(日志/样本/回读);空串不登记。 */
  evidenceRef: string;
}

export interface AutoAcquireDeviationEntry extends AutoAcquireDeviationInput {
  registeredAt: string;
  resolvedAt: string | null;
  resolutionEvidenceRef: string | null;
}

export interface AutoAcquireDeviationLedger {
  enabled: boolean;
  entries: Map<string, AutoAcquireDeviationEntry>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireDeviationAcceptance {
  passed: boolean;
  total: number;
  resolved: number;
  open: AutoAcquireDeviationEntry[];
  byKind: Record<AutoAcquireDeviationLedgerKind, { total: number; open: number }>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 指挥官 2026-12-25 16:09 报数快照(本席未独立核验,不冒充实测)。 */
export const AUTO_ACQUIRE_DEVIATION_SNAPSHOT = {
  at: '2026-12-25T16:09:00+08:00',
  mustFixKinds: ['parser-compat', 'official-gate-registry', 'disconnected-pending'] as const,
  commanderReported: {
    rwanda220: { gateStatus: 200, sampleEntries: 5, total: 282 },
    burundi221: 'disconnected-pending',
    southSudan222: 'disconnected-pending',
  },
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createAutoAcquireDeviationLedger(
  enabled = false,
): AutoAcquireDeviationLedger {
  return {
    enabled,
    entries: new Map(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(ledger: AutoAcquireDeviationLedger): void {
  if (!ledger.enabled) {
    throw new Error('auto-acquire-deviation-ledger-disabled');
  }
}

export function registerAutoAcquireDeviation(
  ledger: AutoAcquireDeviationLedger,
  input: AutoAcquireDeviationInput,
  at: string,
): AutoAcquireDeviationEntry {
  assertEnabled(ledger);
  if (!input.deviationId || !input.sourceId || !input.detail) {
    throw new Error('auto-acquire-deviation-incomplete');
  }
  if (!input.evidenceRef) {
    throw new Error('auto-acquire-deviation-evidence-required');
  }
  if (ledger.entries.has(input.deviationId)) {
    throw new Error(`auto-acquire-deviation-duplicate:${input.deviationId}`);
  }
  const entry: AutoAcquireDeviationEntry = {
    ...input,
    registeredAt: at,
    resolvedAt: null,
    resolutionEvidenceRef: null,
  };
  ledger.entries.set(input.deviationId, entry);
  return entry;
}

export function resolveAutoAcquireDeviationEntry(
  ledger: AutoAcquireDeviationLedger,
  deviationId: string,
  resolutionEvidenceRef: string,
  at: string,
): AutoAcquireDeviationEntry {
  assertEnabled(ledger);
  const entry = ledger.entries.get(deviationId);
  if (!entry) {
    throw new Error(`auto-acquire-deviation-unknown:${deviationId}`);
  }
  if (entry.resolvedAt !== null) {
    throw new Error(`auto-acquire-deviation-already-resolved:${deviationId}`);
  }
  if (!resolutionEvidenceRef) {
    throw new Error('auto-acquire-deviation-resolution-evidence-required');
  }
  entry.resolvedAt = at;
  entry.resolutionEvidenceRef = resolutionEvidenceRef;
  return entry;
}

export function openAutoAcquireDeviationEntries(
  ledger: AutoAcquireDeviationLedger,
): AutoAcquireDeviationEntry[] {
  return [...ledger.entries.values()].filter((e) => e.resolvedAt === null);
}

/** 验收:未销清零才过;空台账不算过(无偏差登记≠已验收)。 */
export function judgeAutoAcquireDeviationAcceptance(
  ledger: AutoAcquireDeviationLedger,
): AutoAcquireDeviationAcceptance {
  assertEnabled(ledger);
  const open = openAutoAcquireDeviationEntries(ledger);
  const byKind: AutoAcquireDeviationAcceptance['byKind'] = {
    'parser-compat': { total: 0, open: 0 },
    'official-gate-registry': { total: 0, open: 0 },
    'disconnected-pending': { total: 0, open: 0 },
  };
  for (const entry of ledger.entries.values()) {
    byKind[entry.kind].total += 1;
    if (entry.resolvedAt === null) byKind[entry.kind].open += 1;
  }
  return {
    passed: ledger.entries.size > 0 && open.length === 0,
    total: ledger.entries.size,
    resolved: ledger.entries.size - open.length,
    open,
    byKind,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
