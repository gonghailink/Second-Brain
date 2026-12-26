// 数据源自动化获取合法门优先判定 · 自动化获取升级第十片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收,增源只改队列不再逐源手工派单,
//  指挥官只验收偏差;16:14 订正:不是新起炉灶,是现役农场加引擎管线升级成
//  总线触发、会员开关、偏差验收 · liudi-auto-s1w27-1225)
//
// 本片只建合法门判定模型(纯内存状态机),不真抓取、不碰 D1、不推仓:
// - 合法门优先:official(官方) > licensed(许可) > public(公开) 排序先判先跑;
//   unknown(未识别)不放行,进偏差清单等门形识别增强,不硬抓。
// - 许可未查不放行:licenseChecked=false 一律 blocked,不分门形;
//   许可查过但获取权限未知(acquisitionPermitted=null)同样不放行,不垫数;
//   acquisitionPermitted=false 明文禁止获取,blocked 且不因官方门例外。
// - 商用/署名条件分账:获取放行与商用放行是两本账——商用未知/禁止只挡
//   商用账不挡获取账,署名要求未知按「须署名」保守记账;三账(获取/商用/
//   署名)分别计数,任一账不清不冒充全清,checked-restricted 不冒充可商用。
// - 判定证据必填:每次判定必须带 evidenceRef(许可文本/官方条款/公开声明
//   指针),无证据直接抛;同门同证据同结论重复判定直接抛防刷账,
//   带新证据可重新判定,旧偏差保留在账待指挥官验收销,不自动抹账。
// - 默认关 fail-closed:判定器 enabled 默认 false,关着时判定/断言直接抛,
//   放行名单恒空;判定放行≠已抓取≠已入仓≠可售卖。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

import type { AutoAcquireGateKind } from './doors-auto-acquire-queue';

export type { AutoAcquireGateKind };

export interface AutoAcquireLegalGateInput {
  doorId: string;
  gateKind: AutoAcquireGateKind;
  /** 许可是否已核查;未查不放行,不分门形。 */
  licenseChecked: boolean;
  /** 获取权限:true 许可获取 / false 明文禁止 / null 未知(不放行,不垫数)。 */
  acquisitionPermitted: boolean | null;
  /** 商用权限:true 可商用 / false 禁止商用 / null 未知(商用账不放行)。 */
  commercialUse: boolean | null;
  /** 署名要求:true 须署名 / false 无须署名 / null 未知(保守按须署名记账)。 */
  attributionRequired: boolean | null;
  /** 判定证据指针;空串不判定。 */
  evidenceRef: string;
}

export type AutoAcquireLegalBlockReason =
  | 'unknown-gate'
  | 'license-unchecked'
  | 'acquisition-permission-unknown'
  | 'acquisition-not-permitted';

export type AutoAcquireCommercialLedger = 'allowed' | 'blocked' | 'unknown';
export type AutoAcquireAttributionLedger = 'required' | 'not-required' | 'unknown-conservative';

export interface AutoAcquireLegalGateRecord {
  doorId: string;
  gateKind: AutoAcquireGateKind;
  licenseChecked: boolean;
  acquisitionPermitted: boolean | null;
  commercialUse: boolean | null;
  attributionRequired: boolean | null;
  evidenceRef: string;
  judgedAt: string;
  /** 获取账:无 blockedReasons 才放行。 */
  acquireAllowed: boolean;
  blockedReasons: AutoAcquireLegalBlockReason[];
  /** 商用账:与获取账分开,未知/禁止不挡获取、只挡商用。 */
  commercialLedger: AutoAcquireCommercialLedger;
  /** 署名账:未知保守按须署名记,不冒充无须署名。 */
  attributionLedger: AutoAcquireAttributionLedger;
  /** 判定次数(重新判定递增),防无证据刷结论。 */
  judgments: number;
}

export interface AutoAcquireLegalGateDeviation {
  doorId: string;
  kind: AutoAcquireLegalBlockReason;
  detail: string;
  evidenceRef: string;
  at: string;
}

export interface AutoAcquireLegalGateJudge {
  enabled: boolean;
  records: Map<string, AutoAcquireLegalGateRecord>;
  deviations: AutoAcquireLegalGateDeviation[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireLegalGateLedgerSummary {
  judged: number;
  acquireAllowed: number;
  acquireBlocked: number;
  byGateKind: Record<AutoAcquireGateKind, number>;
  commercial: Record<AutoAcquireCommercialLedger, number>;
  attribution: Record<AutoAcquireAttributionLedger, number>;
  blockedByReason: Record<AutoAcquireLegalBlockReason, number>;
}

const GATE_RANK: Record<AutoAcquireGateKind, number> = {
  official: 0,
  licensed: 1,
  public: 2,
  unknown: 3,
};

const BLOCK_DETAIL: Record<AutoAcquireLegalBlockReason, string> = {
  'unknown-gate': '门形未识别,进偏差清单不放行,等门形识别增强后带新证据重新判定',
  'license-unchecked': '许可未查,不放行,查清许可文本后带证据重新判定',
  'acquisition-permission-unknown': '许可查过但获取权限未知,不放行不垫数,查清条款后重新判定',
  'acquisition-not-permitted': '许可明文禁止获取,不放行,不因官方门例外',
};

export function createAutoAcquireLegalGateJudge(
  enabled = false,
): AutoAcquireLegalGateJudge {
  return {
    enabled,
    records: new Map(),
    deviations: [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(judge: AutoAcquireLegalGateJudge): void {
  if (!judge.enabled) {
    throw new Error('auto-acquire-legal-gate-disabled');
  }
}

/**
 * 合法门判定(纯函数):unknown/许可未查/获取权限未知或禁止任一命中即
 * 获取账 blocked(多因全记不吞);商用、署名各自成账,不与获取账混判。
 */
export function judgeAutoAcquireLegalGate(
  input: AutoAcquireLegalGateInput,
): Omit<AutoAcquireLegalGateRecord, 'judgedAt' | 'judgments'> {
  const blockedReasons: AutoAcquireLegalBlockReason[] = [];
  if (input.gateKind === 'unknown') blockedReasons.push('unknown-gate');
  if (!input.licenseChecked) {
    blockedReasons.push('license-unchecked');
  } else if (input.acquisitionPermitted === null) {
    blockedReasons.push('acquisition-permission-unknown');
  } else if (!input.acquisitionPermitted) {
    blockedReasons.push('acquisition-not-permitted');
  }
  return {
    doorId: input.doorId,
    gateKind: input.gateKind,
    licenseChecked: input.licenseChecked,
    acquisitionPermitted: input.acquisitionPermitted,
    commercialUse: input.commercialUse,
    attributionRequired: input.attributionRequired,
    evidenceRef: input.evidenceRef,
    acquireAllowed: blockedReasons.length === 0,
    blockedReasons,
    commercialLedger: input.commercialUse === null
      ? 'unknown'
      : input.commercialUse ? 'allowed' : 'blocked',
    attributionLedger: input.attributionRequired === null
      ? 'unknown-conservative'
      : input.attributionRequired ? 'required' : 'not-required',
  };
}

/**
 * 判定一门并记账:证据必填;blocked 逐因进偏差清单;
 * 同门同证据同结论重复判定直接抛,带新证据可重新判定(旧偏差留账待销)。
 */
export function recordAutoAcquireLegalGateJudgment(
  judge: AutoAcquireLegalGateJudge,
  input: AutoAcquireLegalGateInput,
  at: string,
): AutoAcquireLegalGateRecord {
  assertEnabled(judge);
  if (!input.doorId.trim()) {
    throw new Error('auto-acquire-legal-gate-door-required');
  }
  if (!input.evidenceRef.trim()) {
    throw new Error('auto-acquire-legal-gate-evidence-required');
  }
  const verdict = judgeAutoAcquireLegalGate(input);
  const prior = judge.records.get(input.doorId);
  if (
    prior
    && prior.evidenceRef === input.evidenceRef
    && prior.acquireAllowed === verdict.acquireAllowed
    && prior.commercialLedger === verdict.commercialLedger
    && prior.attributionLedger === verdict.attributionLedger
  ) {
    throw new Error(`auto-acquire-legal-gate-duplicate:${input.doorId}`);
  }
  const record: AutoAcquireLegalGateRecord = {
    ...verdict,
    judgedAt: at,
    judgments: (prior?.judgments ?? 0) + 1,
  };
  judge.records.set(input.doorId, record);
  for (const reason of verdict.blockedReasons) {
    judge.deviations.push({
      doorId: input.doorId,
      kind: reason,
      detail: BLOCK_DETAIL[reason],
      evidenceRef: input.evidenceRef,
      at,
    });
  }
  return record;
}

/** 合法门优先放行名单:获取账放行者按 official>licensed>public、doorId 排序。 */
export function allowedAutoAcquireLegalGates(
  judge: AutoAcquireLegalGateJudge,
): AutoAcquireLegalGateRecord[] {
  if (!judge.enabled) return [];
  return [...judge.records.values()]
    .filter((r) => r.acquireAllowed)
    .sort((a, b) =>
      GATE_RANK[a.gateKind] - GATE_RANK[b.gateKind]
      || a.doorId.localeCompare(b.doorId));
}

/** 三账分账汇总:获取/商用/署名分别计数,任一账不清不冒充全清。 */
export function autoAcquireLegalGateLedgerSummary(
  judge: AutoAcquireLegalGateJudge,
): AutoAcquireLegalGateLedgerSummary {
  const summary: AutoAcquireLegalGateLedgerSummary = {
    judged: judge.records.size,
    acquireAllowed: 0,
    acquireBlocked: 0,
    byGateKind: { official: 0, licensed: 0, public: 0, unknown: 0 },
    commercial: { allowed: 0, blocked: 0, unknown: 0 },
    attribution: { required: 0, 'not-required': 0, 'unknown-conservative': 0 },
    blockedByReason: {
      'unknown-gate': 0,
      'license-unchecked': 0,
      'acquisition-permission-unknown': 0,
      'acquisition-not-permitted': 0,
    },
  };
  for (const record of judge.records.values()) {
    if (record.acquireAllowed) summary.acquireAllowed += 1;
    else summary.acquireBlocked += 1;
    summary.byGateKind[record.gateKind] += 1;
    summary.commercial[record.commercialLedger] += 1;
    summary.attribution[record.attributionLedger] += 1;
    for (const reason of record.blockedReasons) {
      summary.blockedByReason[reason] += 1;
    }
  }
  return summary;
}

/** 偏差清单:验收只看这张清单逐项销;返回副本防外部改账。 */
export function autoAcquireLegalGateDeviations(
  judge: AutoAcquireLegalGateJudge,
): readonly AutoAcquireLegalGateDeviation[] {
  return judge.deviations.map((d) => ({ ...d }));
}

/** 真抓取前断言:判定器关或获取账未放行直接抛,本片不提供真抓取函数。 */
export function assertAutoAcquireLegalGateAllowed(
  judge: AutoAcquireLegalGateJudge,
  doorId: string,
): void {
  assertEnabled(judge);
  const record = judge.records.get(doorId);
  if (!record || !record.acquireAllowed) {
    throw new Error(`auto-acquire-legal-gate-not-allowed:${doorId}`);
  }
}

export const AUTO_ACQUIRE_LEGAL_GATE_SNAPSHOT = {
  gateKinds: ['official', 'licensed', 'public', 'unknown'] as const,
  priorityRule: 'official>licensed>public>unknown-blocked',
  licenseRule: 'license-unchecked-or-acquisition-unknown-or-prohibited-blocked',
  ledgerRule: 'acquire-commercial-attribution-three-ledgers-separated',
  attributionUnknownRule: 'conservative-required',
  evidenceRequired: true,
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
