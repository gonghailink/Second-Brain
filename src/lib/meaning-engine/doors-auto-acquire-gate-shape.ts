// 数据源自动化获取门形识别增强 · 自动化获取升级第六片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收,增源只改队列不再逐源手工派单,
//  指挥官只验收偏差;16:14 订正:不是新起炉灶,是现役农场加引擎管线升级成
//  总线触发、会员开关、偏差验收 · liudi-auto-s1w23-1225)
//
// 本片只建门形识别模型(纯内存状态机),不真抓取、不碰 D1、不推仓:
// - 门形分类四类:official(官方门)/ licensed(许可门)/ public(公开门)/
//   unknown(未识别);分类只认登记信号,不凭名字猜、不垫数。
// - 识别证据必填:每次识别必须带 evidenceRef(官方页/许可文本/公开声明/
//   探查回读指针),无证据直接抛,不登记、不冒充已识别。
// - 未知门形进偏差不跑:unknown 识别结果自动进偏差清单(kind=unknown-gate),
//   runnable 恒 false;等增强门形识别后再重新识别,不硬抓。
// - 合法门优先口径与队列片一致:official > licensed > public 排序,
//   unknown 不进可跑名单;识别≠许可已核≠已抓取≠已入仓。
// - 重新识别:同一门可带新证据重新识别(门形增强后),旧偏差保留在账
//   待指挥官验收销,不自动抹账;重复同证据同结论直接抛防刷账。
// - 默认关 fail-closed:识别器 enabled 默认 false,关着时识别/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

import type { AutoAcquireGateKind } from './doors-auto-acquire-queue';

export type { AutoAcquireGateKind };

/** 门形识别信号:只认显式信号,缺信号即 unknown,不猜。 */
export interface AutoAcquireGateSignals {
  /** 官方机构自有发布门(官网/官方 API/官方数据门户)。 */
  officialPublisher: boolean;
  /** 须许可/授权才可取(许可文本或授权通道已定位)。 */
  licenseRequired: boolean;
  /** 公开声明可自由取用(公开许可/开放数据声明已定位)。 */
  publicDeclared: boolean;
}

export interface AutoAcquireGateShapeInput {
  doorId: string;
  signals: AutoAcquireGateSignals;
  /** 识别证据指针;空串不识别。 */
  evidenceRef: string;
}

export interface AutoAcquireGateShapeRecord {
  doorId: string;
  gateKind: AutoAcquireGateKind;
  signals: AutoAcquireGateSignals;
  evidenceRef: string;
  recognizedAt: string;
  /** unknown 恒 false;其余只表示门形可跑,许可/目录卡仍由队列片判。 */
  runnable: boolean;
  /** 识别次数(重新识别递增),防无证据刷结论。 */
  recognitions: number;
}

export interface AutoAcquireGateShapeDeviation {
  doorId: string;
  kind: 'unknown-gate';
  detail: string;
  evidenceRef: string;
  at: string;
}

export interface AutoAcquireGateShapeRecognizer {
  enabled: boolean;
  records: Map<string, AutoAcquireGateShapeRecord>;
  deviations: AutoAcquireGateShapeDeviation[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const GATE_RANK: Record<AutoAcquireGateKind, number> = {
  official: 0,
  licensed: 1,
  public: 2,
  unknown: 3,
};

export function createAutoAcquireGateShapeRecognizer(
  enabled = false,
): AutoAcquireGateShapeRecognizer {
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

function assertEnabled(recognizer: AutoAcquireGateShapeRecognizer): void {
  if (!recognizer.enabled) {
    throw new Error('auto-acquire-gate-shape-disabled');
  }
}

/**
 * 门形分类(纯函数):官方信号优先于许可、许可优先于公开;
 * 三信号全无即 unknown,不凭名字/域名猜门形。
 */
export function classifyAutoAcquireGateShape(
  signals: AutoAcquireGateSignals,
): AutoAcquireGateKind {
  if (signals.officialPublisher) return 'official';
  if (signals.licenseRequired) return 'licensed';
  if (signals.publicDeclared) return 'public';
  return 'unknown';
}

/**
 * 识别一门:证据必填;unknown 自动进偏差清单且 runnable=false;
 * 同门同证据同结论重复识别直接抛,带新证据可重新识别(旧偏差留账待销)。
 */
export function recognizeAutoAcquireGateShape(
  recognizer: AutoAcquireGateShapeRecognizer,
  input: AutoAcquireGateShapeInput,
  at: string,
): AutoAcquireGateShapeRecord {
  assertEnabled(recognizer);
  if (!input.doorId.trim()) {
    throw new Error('auto-acquire-gate-shape-door-required');
  }
  if (!input.evidenceRef.trim()) {
    throw new Error('auto-acquire-gate-shape-evidence-required');
  }
  const gateKind = classifyAutoAcquireGateShape(input.signals);
  const prior = recognizer.records.get(input.doorId);
  if (prior && prior.evidenceRef === input.evidenceRef && prior.gateKind === gateKind) {
    throw new Error(`auto-acquire-gate-shape-duplicate:${input.doorId}`);
  }
  const record: AutoAcquireGateShapeRecord = {
    doorId: input.doorId,
    gateKind,
    signals: { ...input.signals },
    evidenceRef: input.evidenceRef,
    recognizedAt: at,
    runnable: gateKind !== 'unknown',
    recognitions: (prior?.recognitions ?? 0) + 1,
  };
  recognizer.records.set(input.doorId, record);
  if (gateKind === 'unknown') {
    recognizer.deviations.push({
      doorId: input.doorId,
      kind: 'unknown-gate',
      detail: '门形未识别,进偏差清单不跑,等增强门形识别后带新证据重新识别',
      evidenceRef: input.evidenceRef,
      at,
    });
  }
  return record;
}

/** 合法门优先:可跑门形按 official>licensed>public、doorId 排序,unknown 不入列。 */
export function runnableAutoAcquireGateShapes(
  recognizer: AutoAcquireGateShapeRecognizer,
): AutoAcquireGateShapeRecord[] {
  return [...recognizer.records.values()]
    .filter((r) => r.runnable)
    .sort((a, b) =>
      GATE_RANK[a.gateKind] - GATE_RANK[b.gateKind]
      || a.doorId.localeCompare(b.doorId));
}

/** 未知门形偏差清单:验收只看这张清单逐项销;返回副本防外部改账。 */
export function autoAcquireGateShapeDeviations(
  recognizer: AutoAcquireGateShapeRecognizer,
): readonly AutoAcquireGateShapeDeviation[] {
  return recognizer.deviations.map((d) => ({ ...d }));
}

/** 真跑前断言:识别器关或门形 unknown/未识别直接抛,本片不提供真抓取函数。 */
export function assertAutoAcquireGateShapeRunnable(
  recognizer: AutoAcquireGateShapeRecognizer,
  doorId: string,
): void {
  assertEnabled(recognizer);
  const record = recognizer.records.get(doorId);
  if (!record || !record.runnable) {
    throw new Error(`auto-acquire-gate-shape-not-runnable:${doorId}`);
  }
}

export const AUTO_ACQUIRE_GATE_SHAPE_SNAPSHOT = {
  gateKinds: ['official', 'licensed', 'public', 'unknown'] as const,
  classifyRule: 'official>licensed>public>unknown-no-signal-no-guess',
  evidenceRequired: true,
  unknownRule: 'deviation-listed-not-runnable',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
