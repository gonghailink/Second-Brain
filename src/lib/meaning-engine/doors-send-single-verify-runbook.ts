// 意义引擎真接线 · 单门真验运行手册口径片 (掌舵人2026-12-25 14:38令开始真接线 ·
// liudi-new-s3w81-1225 新功能片)
//
// 与单件验证计划片(doors-send-single-verify-plan)的分工:计划片管候选与过闸
// 判定,本片管真验这一趟怎么跑的运行手册口径——五段严格顺序、每段证据必填、
// 任一段对不上停在原地或走回退,不许跳段、不许无证据垫完成:
// - 五段:选门(select)→前置(preconditions)→发出(dispatch)→回读(readback)
//   →回退(rollback,仅异常时走)。前四段顺序推进,跳段/重复完成直接抛;
//   回退不是第五个必经段,是异常出口:任一段已开始后可凭原因+证据回退,
//   回退后整趟封存(rolled-back),不许再推进,重跑须新开一趟。
// - 选门段只认计划片候选(已接总览门首件 arXiv,单件上限 1 禁批量),
//   证据须带 doorId 与注册表对账引用,选别门/多门直接抛。
// - 前置段证据须带开关开启引用与 D1 释放证据(<70% 新实数),且计划片过闸
//   判定须放行(dispatchAllowed),双挡任一在场前置段完成不了。
// - 发出段证据须带 eventId 与发出时刻;本片只记手册不真发出——发出动作归
//   gw 总线真跑,手册记下 eventId 才算这一段走完,delivered 恒 false。
// - 回读段证据须带回执 sha256(与登记 catalogSha 全等,未登记则只验格式)、
//   回读时刻与阿拉丁确认引用;回读齐≠闭环,指挥官验收另行销账,不自销账。
// - 默认关 fail-closed:enabled 默认 false,关着推进/回退直接抛,手册只读。
//   不调 gw、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false
//   全局恒定,手册走完≠已送达≠闭环≠验收。

import {
  assertSingleVerifyAllowed,
  buildDoorsSendSingleVerifyPlan,
  SINGLE_VERIFY_LIMIT,
  type BuildSingleVerifyPlanOptions,
  type DoorsSendSingleVerifyPlan,
} from './doors-send-single-verify-plan';

export type SingleVerifyRunbookStageId =
  | 'select'
  | 'preconditions'
  | 'dispatch'
  | 'readback'
  | 'rollback';

/** 前四段必经顺序;rollback 为异常出口,不在必经序内。 */
export const SINGLE_VERIFY_RUNBOOK_STAGE_ORDER: readonly SingleVerifyRunbookStageId[] = [
  'select',
  'preconditions',
  'dispatch',
  'readback',
];

/** 每段证据必填槽位:缺一完成不了,不垫数。 */
export const SINGLE_VERIFY_RUNBOOK_REQUIRED_EVIDENCE: Record<
  SingleVerifyRunbookStageId,
  readonly string[]
> = {
  select: ['doorId', 'registryRef'],
  preconditions: ['switchRef', 'd1ReleaseEvidenceRef'],
  dispatch: ['eventId', 'sentAt'],
  readback: ['receiptSha256', 'readbackAt', 'aladdinConfirmationRef'],
  rollback: ['reason', 'evidenceRef'],
};

export type SingleVerifyRunbookStageStatus = 'pending' | 'done' | 'rolled-back';

export interface SingleVerifyRunbookStage {
  id: SingleVerifyRunbookStageId;
  status: SingleVerifyRunbookStageStatus;
  /** 本段完成时登记的证据槽位原样留痕;未完成恒 null。 */
  evidence: Record<string, string> | null;
  completedAt: string | null;
}

export type SingleVerifyRunbookStatus =
  | 'not-started'
  | 'in-progress'
  | 'completed-awaiting-acceptance'
  | 'rolled-back';

export interface DoorsSendSingleVerifyRunbook {
  kind: 'meaning-engine-doors-send-single-verify-runbook';
  enabled: boolean;
  plan: DoorsSendSingleVerifyPlan;
  stages: SingleVerifyRunbookStage[];
  status: SingleVerifyRunbookStatus;
  /** 下一必经段;走完或已回退恒 null。 */
  nextStage: SingleVerifyRunbookStageId | null;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface BuildSingleVerifyRunbookOptions extends BuildSingleVerifyPlanOptions {
  /** 手册推进开关,默认关 fail-closed;与计划片 guard.enabled 分开登记。 */
  enabled?: boolean;
}

const SHA_RE = /^[0-9a-f]{64}$/;

function freshStages(): SingleVerifyRunbookStage[] {
  return [...SINGLE_VERIFY_RUNBOOK_STAGE_ORDER, 'rollback' as const].map((id) => ({
    id,
    status: 'pending' as const,
    evidence: null,
    completedAt: null,
  }));
}

function deriveStatus(stages: SingleVerifyRunbookStage[]): {
  status: SingleVerifyRunbookStatus;
  nextStage: SingleVerifyRunbookStageId | null;
} {
  const rollback = stages.find((s) => s.id === 'rollback');
  if (rollback?.status === 'rolled-back') return { status: 'rolled-back', nextStage: null };
  const next = SINGLE_VERIFY_RUNBOOK_STAGE_ORDER.find(
    (id) => stages.find((s) => s.id === id)?.status !== 'done',
  );
  if (next === undefined) return { status: 'completed-awaiting-acceptance', nextStage: null };
  const anyDone = stages.some((s) => s.status === 'done');
  return { status: anyDone ? 'in-progress' : 'not-started', nextStage: next };
}

function withStages(
  runbook: DoorsSendSingleVerifyRunbook,
  stages: SingleVerifyRunbookStage[],
): DoorsSendSingleVerifyRunbook {
  const { status, nextStage } = deriveStatus(stages);
  return { ...runbook, stages, status, nextStage };
}

/** 新开一趟单门真验手册:候选与过闸判定取计划片,五段全 pending,默认关。 */
export function buildDoorsSendSingleVerifyRunbook(
  opts: BuildSingleVerifyRunbookOptions = {},
): DoorsSendSingleVerifyRunbook {
  const { enabled = false, ...planOpts } = opts;
  const plan = buildDoorsSendSingleVerifyPlan(planOpts);
  const stages = freshStages();
  const { status, nextStage } = deriveStatus(stages);
  return {
    kind: 'meaning-engine-doors-send-single-verify-runbook',
    enabled,
    plan,
    stages,
    status,
    nextStage,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(runbook: DoorsSendSingleVerifyRunbook): void {
  if (!runbook.enabled) {
    throw new Error('single-verify runbook disabled (fail-closed, switch default off)');
  }
}

function checkEvidence(
  stageId: SingleVerifyRunbookStageId,
  evidence: Record<string, string>,
): void {
  const missing = SINGLE_VERIFY_RUNBOOK_REQUIRED_EVIDENCE[stageId].filter(
    (slot) => !evidence[slot] || evidence[slot].trim() === '',
  );
  if (missing.length > 0) {
    throw new Error(
      `single-verify runbook stage ${stageId} evidence missing: ${missing.join(', ')}`,
    );
  }
}

/**
 * 推进必经段(只记手册不真发出):须 enabled、须正是 nextStage、证据槽位齐;
 * 选门只认候选门、前置须计划片过闸放行、回读 sha 须与登记 catalogSha 全等。
 * 返回新手册,原手册不改;delivered/chainClosed 恒 false。
 */
export function advanceSingleVerifyRunbook(
  runbook: DoorsSendSingleVerifyRunbook,
  stageId: SingleVerifyRunbookStageId,
  evidence: Record<string, string>,
  completedAt: string,
): DoorsSendSingleVerifyRunbook {
  assertEnabled(runbook);
  if (runbook.status === 'rolled-back') {
    throw new Error('single-verify runbook already rolled back, start a new run');
  }
  if (stageId === 'rollback') {
    throw new Error('single-verify runbook rollback is an exit, use rollbackSingleVerifyRunbook');
  }
  if (stageId !== runbook.nextStage) {
    throw new Error(
      `single-verify runbook stage order: expected ${runbook.nextStage ?? 'none'}, got ${stageId}`,
    );
  }
  if (!completedAt || completedAt.trim() === '') {
    throw new Error('single-verify runbook completedAt required');
  }
  checkEvidence(stageId, evidence);
  if (stageId === 'select' && evidence.doorId !== runbook.plan.candidate.doorId) {
    throw new Error(
      `single-verify runbook select door mismatch: expected ${runbook.plan.candidate.doorId}, got ${evidence.doorId}`,
    );
  }
  if (stageId === 'preconditions') {
    // 双挡任一在场(开关关/D1 未释放)前置段完成不了,判定归计划片。
    assertSingleVerifyAllowed(runbook.plan, SINGLE_VERIFY_LIMIT);
  }
  if (stageId === 'readback') {
    if (!SHA_RE.test(evidence.receiptSha256)) {
      throw new Error('single-verify runbook receiptSha256 invalid');
    }
    const catalogSha = runbook.plan.receipt.catalogSha256;
    if (catalogSha !== null && evidence.receiptSha256 !== catalogSha) {
      throw new Error('single-verify runbook receiptSha256 mismatch with catalogSha256');
    }
  }
  const stages = runbook.stages.map((s) =>
    s.id === stageId
      ? { ...s, status: 'done' as const, evidence: { ...evidence }, completedAt }
      : s,
  );
  return withStages(runbook, stages);
}

/**
 * 异常回退:须 enabled、整趟已开始且未走完、原因+证据齐;回退后封存,
 * 已完成段留痕不抹,delivered/chainClosed 恒 false,重跑须新开一趟。
 */
export function rollbackSingleVerifyRunbook(
  runbook: DoorsSendSingleVerifyRunbook,
  evidence: Record<string, string>,
  completedAt: string,
): DoorsSendSingleVerifyRunbook {
  assertEnabled(runbook);
  if (runbook.status === 'rolled-back') {
    throw new Error('single-verify runbook already rolled back');
  }
  if (runbook.status === 'completed-awaiting-acceptance') {
    throw new Error('single-verify runbook already completed, rollback window closed');
  }
  if (runbook.status === 'not-started') {
    throw new Error('single-verify runbook not started, nothing to roll back');
  }
  if (!completedAt || completedAt.trim() === '') {
    throw new Error('single-verify runbook completedAt required');
  }
  checkEvidence('rollback', evidence);
  const stages = runbook.stages.map((s) =>
    s.id === 'rollback'
      ? { ...s, status: 'rolled-back' as const, evidence: { ...evidence }, completedAt }
      : s,
  );
  return withStages(runbook, stages);
}

/** 手册判定:走完只到待验收,回退/未走完列明停在哪段,不翻真数。 */
export function evaluateSingleVerifyRunbook(runbook: DoorsSendSingleVerifyRunbook): {
  status: SingleVerifyRunbookStatus;
  doneStages: SingleVerifyRunbookStageId[];
  nextStage: SingleVerifyRunbookStageId | null;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
} {
  return {
    status: runbook.status,
    doneStages: runbook.stages.filter((s) => s.status === 'done').map((s) => s.id),
    nextStage: runbook.nextStage,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 默认手册快照:五段全 pending、默认关、计划片双挡在场,未开始。 */
export const DOORS_SEND_SINGLE_VERIFY_RUNBOOK: DoorsSendSingleVerifyRunbook =
  buildDoorsSendSingleVerifyRunbook();
