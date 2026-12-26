// 数据源自动化获取偏差三处修复口径 · 自动化获取升级第二十一片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收,增源只改队列不再逐源手工派单,
//  指挥官只验收偏差 · liudi-auto-s1w38-1225)
//
// 指挥官实况(2026-12-25 16:09,本席未独立核验):220 卢旺达官方门 200、
// 真条目样本 5、总数 282;221 布隆迪、222 南苏丹全断连待补;解析器兼容和
// 官方门登记两处偏差已列必修。三处偏差至今未闭合,本片不冒充已修复。
//
// 与第三片偏差台账(deviation-ledger)、第十二片偏差验收(deviation-accept)
// 的分工:台账管登记与销账计数,验收片管修复提交与指挥官逐项销,本片管
// 「修复本身要交什么证据才算交齐」——三类偏差各有必填证据槽,逐项对槽:
// - parser-compat(解析器兼容):坏行样本 / 解析器改动指针 / 新旧双读复跑判定 /
//   回归测试指针,四槽齐全才算修复交齐。
// - official-gate-registry(官方门登记):官方身份凭据 / 注册表行指针 /
//   目录卡指针 / 许可核查指针,四槽齐全才算修复交齐。
// - disconnected-pending(断连待补):重连探活回读 / 真条目样本 / 总数回读,
//   三槽齐全才算修复交齐;探活仍断连不许靠填槽冒充修好(见判定口径)。
// - 逐项对槽:缺槽、空槽、串类槽(把别类的槽塞进来)一律不翻状态,
//   缺哪槽逐项点名;修复判定 fail 只记尝试账、状态仍 open,不抹尝试史。
// - 交齐只到 repair-ready(待指挥官验收),不等于 accepted/delivered/闭环;
//   验收仍走第十二片指挥官逐项销,本片不提供自验/自销函数。
// - 默认关 fail-closed:enabled 默认 false,关着时登记/交修复/汇总断言直接抛。
//   本片纯内存口径模型,不真修、不真抓取、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

import type { AutoAcquireDeviationLedgerKind } from './doors-auto-acquire-deviation-ledger';

export type AutoAcquireDeviationRepairKind = AutoAcquireDeviationLedgerKind;

/** 三类偏差各自必填的修复证据槽;缺一槽不算交齐,不许串类顶替。 */
export const AUTO_ACQUIRE_DEVIATION_REPAIR_SLOTS: Record<
  AutoAcquireDeviationRepairKind,
  readonly string[]
> = {
  'parser-compat': [
    'failing-row-sample',
    'parser-change-ref',
    'dual-read-rerun-verdict',
    'regression-test-ref',
  ],
  'official-gate-registry': [
    'official-identity-proof',
    'registry-row-ref',
    'catalog-card-ref',
    'license-check-ref',
  ],
  'disconnected-pending': [
    'reconnect-probe-readback',
    'true-entry-sample',
    'total-count-readback',
  ],
} as const;

export type AutoAcquireDeviationRepairState = 'open' | 'repair-ready';
export type AutoAcquireDeviationRepairVerdict = 'pass' | 'fail';

export interface AutoAcquireDeviationRepairInput {
  /** 偏差唯一 id;重复登记直接抛。 */
  deviationId: string;
  kind: AutoAcquireDeviationRepairKind;
  sourceId: string;
  detail: string;
  /** 偏差证据指针;空串不登记。 */
  evidenceRef: string;
}

export interface AutoAcquireDeviationRepairAttempt {
  at: string;
  repairedBy: string;
  verdict: AutoAcquireDeviationRepairVerdict;
  /** 本次实际交上的证据槽 -> 指针。 */
  evidence: Record<string, string>;
  /** 本次缺的必填槽,逐项点名;交齐时为空。 */
  missingSlots: string[];
}

export interface AutoAcquireDeviationRepairEntry
  extends AutoAcquireDeviationRepairInput {
  state: AutoAcquireDeviationRepairState;
  registeredAt: string;
  attempts: AutoAcquireDeviationRepairAttempt[];
  repairReadyAt: string | null;
  repairReadyBy: string | null;
}

export interface AutoAcquireDeviationRepairBook {
  enabled: boolean;
  entries: Map<string, AutoAcquireDeviationRepairEntry>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireDeviationRepairSummary {
  total: number;
  open: number;
  repairReady: number;
  /** 清单非空且逐项 repair-ready 才 true;空清单不算交齐。 */
  allRepairReady: boolean;
  byKind: Record<
    AutoAcquireDeviationRepairKind,
    { total: number; open: number; repairReady: number }
  >;
  /** 未交齐项逐项点名还缺哪些槽,给指挥官只验收偏差。 */
  pending: { deviationId: string; kind: AutoAcquireDeviationRepairKind; missingSlots: string[] }[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 指挥官 2026-12-25 16:09 报数快照(本席未独立核验,不冒充实测/已修复)。 */
export const AUTO_ACQUIRE_DEVIATION_REPAIR_SNAPSHOT = {
  at: '2026-12-25T16:09:00+08:00',
  repairKinds: [
    'parser-compat',
    'official-gate-registry',
    'disconnected-pending',
  ] as const,
  commanderReported: {
    rwanda220: { gateStatus: 200, sampleEntries: 5, total: 282 },
    burundi221: 'disconnected-pending',
    southSudan222: 'disconnected-pending',
  },
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createAutoAcquireDeviationRepairBook(
  enabled = false,
): AutoAcquireDeviationRepairBook {
  return {
    enabled,
    entries: new Map(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(book: AutoAcquireDeviationRepairBook): void {
  if (!book.enabled) {
    throw new Error('auto-acquire-deviation-repair-disabled');
  }
}

function getEntry(
  book: AutoAcquireDeviationRepairBook,
  deviationId: string,
): AutoAcquireDeviationRepairEntry {
  const entry = book.entries.get(deviationId);
  if (!entry) {
    throw new Error(`auto-acquire-deviation-repair-unknown:${deviationId}`);
  }
  return entry;
}

/** 某类偏差还缺的必填槽:按必填表逐项对,空指针算缺。 */
export function missingAutoAcquireDeviationRepairSlots(
  kind: AutoAcquireDeviationRepairKind,
  evidence: Record<string, string>,
): string[] {
  return AUTO_ACQUIRE_DEVIATION_REPAIR_SLOTS[kind].filter(
    (slot) => !evidence[slot],
  );
}

export function registerAutoAcquireDeviationForRepair(
  book: AutoAcquireDeviationRepairBook,
  input: AutoAcquireDeviationRepairInput,
  at: string,
): AutoAcquireDeviationRepairEntry {
  assertEnabled(book);
  if (!input.deviationId || !input.sourceId || !input.detail) {
    throw new Error('auto-acquire-deviation-repair-incomplete');
  }
  if (!AUTO_ACQUIRE_DEVIATION_REPAIR_SLOTS[input.kind]) {
    throw new Error(`auto-acquire-deviation-repair-kind-unknown:${input.kind}`);
  }
  if (!input.evidenceRef) {
    throw new Error('auto-acquire-deviation-repair-evidence-required');
  }
  if (book.entries.has(input.deviationId)) {
    throw new Error(
      `auto-acquire-deviation-repair-duplicate:${input.deviationId}`,
    );
  }
  const entry: AutoAcquireDeviationRepairEntry = {
    ...input,
    state: 'open',
    registeredAt: at,
    attempts: [],
    repairReadyAt: null,
    repairReadyBy: null,
  };
  book.entries.set(input.deviationId, entry);
  return entry;
}

/**
 * 交修复证据:逐项对槽。串类槽直接抛不入账;缺槽或判定 fail 只记尝试账、
 * 状态仍 open 并点名缺槽;四/三槽齐全且判定 pass 才翻 repair-ready。
 * repair-ready 只是待指挥官验收,不等于已验收/已送达/闭环。
 */
export function submitAutoAcquireDeviationRepair(
  book: AutoAcquireDeviationRepairBook,
  deviationId: string,
  repairedBy: string,
  verdict: AutoAcquireDeviationRepairVerdict,
  evidence: Record<string, string>,
  at: string,
): AutoAcquireDeviationRepairEntry {
  assertEnabled(book);
  const entry = getEntry(book, deviationId);
  if (!repairedBy) {
    throw new Error('auto-acquire-deviation-repair-repairer-required');
  }
  if (verdict !== 'pass' && verdict !== 'fail') {
    throw new Error(`auto-acquire-deviation-repair-verdict-unknown:${verdict}`);
  }
  if (entry.state === 'repair-ready') {
    throw new Error(
      `auto-acquire-deviation-repair-already-ready:${deviationId}`,
    );
  }
  const required = AUTO_ACQUIRE_DEVIATION_REPAIR_SLOTS[entry.kind];
  for (const slot of Object.keys(evidence)) {
    if (!required.includes(slot)) {
      throw new Error(
        `auto-acquire-deviation-repair-slot-not-for-kind:${entry.kind}:${slot}`,
      );
    }
  }
  const missingSlots = missingAutoAcquireDeviationRepairSlots(
    entry.kind,
    evidence,
  );
  entry.attempts.push({
    at,
    repairedBy,
    verdict,
    evidence: { ...evidence },
    missingSlots,
  });
  if (verdict === 'pass' && missingSlots.length === 0) {
    entry.state = 'repair-ready';
    entry.repairReadyAt = at;
    entry.repairReadyBy = repairedBy;
  }
  return entry;
}

/** 汇总:逐类计数 + 未交齐项缺槽点名;空清单 allRepairReady 恒 false。 */
export function summarizeAutoAcquireDeviationRepair(
  book: AutoAcquireDeviationRepairBook,
): AutoAcquireDeviationRepairSummary {
  assertEnabled(book);
  const byKind: AutoAcquireDeviationRepairSummary['byKind'] = {
    'parser-compat': { total: 0, open: 0, repairReady: 0 },
    'official-gate-registry': { total: 0, open: 0, repairReady: 0 },
    'disconnected-pending': { total: 0, open: 0, repairReady: 0 },
  };
  const pending: AutoAcquireDeviationRepairSummary['pending'] = [];
  let repairReady = 0;
  for (const entry of book.entries.values()) {
    byKind[entry.kind].total += 1;
    if (entry.state === 'repair-ready') {
      byKind[entry.kind].repairReady += 1;
      repairReady += 1;
    } else {
      byKind[entry.kind].open += 1;
      const last = entry.attempts[entry.attempts.length - 1];
      pending.push({
        deviationId: entry.deviationId,
        kind: entry.kind,
        missingSlots: last
          ? last.missingSlots
          : [...AUTO_ACQUIRE_DEVIATION_REPAIR_SLOTS[entry.kind]],
      });
    }
  }
  return {
    total: book.entries.size,
    open: book.entries.size - repairReady,
    repairReady,
    allRepairReady: book.entries.size > 0 && repairReady === book.entries.size,
    byKind,
    pending,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
