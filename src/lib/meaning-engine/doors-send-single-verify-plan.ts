// 意义引擎真接线 gw 单件验证计划片
// (掌舵人2026-12-25 14:38令开始真接线、14:40全权授权 · liudi-real-s3w4-1225)
//
// 照 arXiv 单件先例(topic=meaning-engine-send-judge,
// event=01MANHVKP5Q2ZTPJ7NDSP9QXNX,2026-12-25 10:53 delivered=1 readback=1):
// 单件验证候选取已接总览门首件 arXiv(doors-overview doors[0],真链 import
// wiredInOverview,注册表对账),只生成单件验证计划,不真发出、不碰 D1、不推仓。
// - 单件上限写死 1:D1 护栏下只许单件、禁批量,请求 >1 直接抛,不许放大绕护栏。
// - 开关默认关 fail-closed:guard.enabled 默认 false;D1 日读 86.2%
//   (4,311,126/5,000,000,2026-12-25 02:29 实数)≥释放阈值 70% 同挡,
//   释放须 <70% 新证据,本片不假设已释放;禁扫表、禁逐件轮询回读。
// - 回执对账字段齐列(event/topic/sha/时刻/阿拉丁确认/指挥官验收),
//   未回执全 null/pending,不编造;对账只判定,不翻 delivered/chainClosed。
// - delivered=false accepted=false price=null chainClosed=false:
//   先例单件送达≠本计划已发出,计划≠送达,未验收、未闭环,不自销账。
import { DOORS_REGISTRY } from './doors-registry';
import {
  ARXIV_SEND_PRECEDENT,
  DEFAULT_SEND_QUEUE_GUARD,
  type SendQueueGuard,
} from './doors-send-queue';

/** 单件验证上限:写死 1,禁批量。 */
export const SINGLE_VERIFY_LIMIT = 1;

export type SingleVerifyBlockReason = 'switch-default-off' | 'd1-guard-blocked';

export interface SingleVerifyCandidate {
  /** 已接总览门首件(doors-overview doors[0])。 */
  doorId: 'arxiv';
  trueChainFile: 'arxiv-true-chain.ts';
  via: 'overview-true-chain';
  wiredInOverview: true;
  state: 'ready';
  delivered: false;
}

/** 回执对账字段:未真发出前全 null/pending,回执到后逐项对版才算对上。 */
export interface SingleVerifyReceiptFields {
  topic: string | null;
  eventId: string | null;
  catalogSha256: string | null;
  receiptSha256: string | null;
  sentAt: string | null;
  deliveredAt: string | null;
  readbackAt: string | null;
  aladdinConfirmationRef: string | null;
  commanderAcceptanceRef: string | null;
  status: 'pending' | 'matched-precedent' | 'mismatch';
}

export interface DoorsSendSingleVerifyPlan {
  kind: 'meaning-engine-doors-send-single-verify-plan';
  route: 'gw_bus';
  keyIssuer: 'gw_assigned';
  directConnection: false;
  /** 照 arXiv 单件先例登记,只作路径实证,不计入本计划 delivered。 */
  precedent: typeof ARXIV_SEND_PRECEDENT;
  candidate: SingleVerifyCandidate;
  candidateCount: 1;
  singleLimit: 1;
  batchAllowed: false;
  guard: SendQueueGuard;
  /** 过闸判定(只判定不发出):开关关或 D1 未降到释放阈值下任一命中即挡。 */
  dispatchAllowed: boolean;
  blockedReasons: SingleVerifyBlockReason[];
  receipt: SingleVerifyReceiptFields;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface BuildSingleVerifyPlanOptions {
  guard?: Partial<SendQueueGuard>;
  /** 登记候选 catalogSha256,回执 sha 须与之对版;不传为 null 不垫数。 */
  catalogSha256?: string;
}

const SHA_RE = /^[0-9a-f]{64}$/;

export function evaluateSingleVerifyGate(guard: SendQueueGuard): {
  allowed: boolean;
  blockedReasons: SingleVerifyBlockReason[];
} {
  const blockedReasons: SingleVerifyBlockReason[] = [];
  if (!guard.enabled) blockedReasons.push('switch-default-off');
  if (!(guard.d1DailyReadRatio < guard.d1ReleaseThreshold)) {
    blockedReasons.push('d1-guard-blocked');
  }
  return { allowed: blockedReasons.length === 0, blockedReasons };
}

/** 生成单件验证计划:候选只取总览首件 arXiv,注册表未接线即抛,不垫数。 */
export function buildDoorsSendSingleVerifyPlan(
  opts: BuildSingleVerifyPlanOptions = {},
): DoorsSendSingleVerifyPlan {
  const entry = DOORS_REGISTRY.entries.find(
    (e) => e.trueChainFile === 'arxiv-true-chain.ts',
  );
  if (!entry || !entry.wiredInOverview || entry.duplicate || entry.pending) {
    throw new Error('single-verify candidate arxiv not wired in overview registry');
  }
  if (opts.catalogSha256 !== undefined && !SHA_RE.test(opts.catalogSha256)) {
    throw new Error('single-verify catalogSha256 invalid');
  }
  const guard: SendQueueGuard = {
    ...DEFAULT_SEND_QUEUE_GUARD,
    ...opts.guard,
    tableScanAllowed: false,
  };
  const gate = evaluateSingleVerifyGate(guard);
  return {
    kind: 'meaning-engine-doors-send-single-verify-plan',
    route: 'gw_bus',
    keyIssuer: 'gw_assigned',
    directConnection: false,
    precedent: ARXIV_SEND_PRECEDENT,
    candidate: {
      doorId: 'arxiv',
      trueChainFile: 'arxiv-true-chain.ts',
      via: 'overview-true-chain',
      wiredInOverview: true,
      state: 'ready',
      delivered: false,
    },
    candidateCount: SINGLE_VERIFY_LIMIT,
    singleLimit: SINGLE_VERIFY_LIMIT,
    batchAllowed: false,
    guard,
    dispatchAllowed: gate.allowed,
    blockedReasons: gate.blockedReasons,
    receipt: {
      topic: null,
      eventId: null,
      catalogSha256: opts.catalogSha256 ?? null,
      receiptSha256: null,
      sentAt: null,
      deliveredAt: null,
      readbackAt: null,
      aladdinConfirmationRef: null,
      commanderAcceptanceRef: null,
      status: 'pending',
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 单件过闸断言(fail-closed):请求件数 ≠1、开关未开、D1 未释放任一命中直接抛。
 * 过闸只是判定放行,本片不真发出,delivered 恒 false。
 */
export function assertSingleVerifyAllowed(
  plan: DoorsSendSingleVerifyPlan,
  requestedCount: number,
): void {
  if (requestedCount !== SINGLE_VERIFY_LIMIT) {
    throw new Error(
      `single-verify batch forbidden: requested ${requestedCount}, only ${SINGLE_VERIFY_LIMIT} allowed under D1 guard`,
    );
  }
  if (!plan.guard.enabled) throw new Error('single-verify disabled (fail-closed, switch default off)');
  if (!(plan.guard.d1DailyReadRatio < plan.guard.d1ReleaseThreshold)) {
    throw new Error(
      `single-verify D1 guard: daily read ${(plan.guard.d1DailyReadRatio * 100).toFixed(1)}% `
      + `>= release ${(plan.guard.d1ReleaseThreshold * 100).toFixed(0)}%, dispatch blocked`,
    );
  }
}

export interface SingleVerifyReceiptInput {
  topic?: string | null;
  eventId?: string | null;
  receiptSha256?: string | null;
  sentAt?: string | null;
  deliveredAt?: string | null;
  readbackAt?: string | null;
  aladdinConfirmationRef?: string | null;
  commanderAcceptanceRef?: string | null;
}

/**
 * 回执对账(只判定不翻状态):与先例 topic/event 对版、sha 格式与登记
 * catalogSha 对版、时刻齐,才记 matched-precedent;缺项 pending、错项 mismatch。
 * 无论对账结果,本计划 delivered/chainClosed 恒 false,闭环须阿拉丁确认+
 * 指挥官验收另行销账,不自销账。
 */
export function reconcileSingleVerifyReceipt(
  plan: DoorsSendSingleVerifyPlan,
  receipt: SingleVerifyReceiptInput,
): { receipt: SingleVerifyReceiptFields; missing: string[]; mismatched: string[]; delivered: false; chainClosed: false } {
  const missing: string[] = [];
  const mismatched: string[] = [];
  const check = (name: string, value: string | null | undefined, expected?: string) => {
    if (value === null || value === undefined || value.trim() === '') missing.push(name);
    else if (expected !== undefined && value !== expected) mismatched.push(name);
  };
  check('topic', receipt.topic, plan.precedent.topic);
  check('eventId', receipt.eventId, plan.precedent.eventId);
  check('receiptSha256', receipt.receiptSha256);
  if (receipt.receiptSha256 && !SHA_RE.test(receipt.receiptSha256)) mismatched.push('receiptSha256');
  if (
    plan.receipt.catalogSha256 !== null
    && receipt.receiptSha256
    && receipt.receiptSha256 !== plan.receipt.catalogSha256
  ) mismatched.push('catalogSha256');
  check('sentAt', receipt.sentAt);
  check('deliveredAt', receipt.deliveredAt);
  check('readbackAt', receipt.readbackAt);
  check('aladdinConfirmationRef', receipt.aladdinConfirmationRef);
  check('commanderAcceptanceRef', receipt.commanderAcceptanceRef);
  const status = mismatched.length > 0
    ? 'mismatch' as const
    : missing.length > 0
      ? 'pending' as const
      : 'matched-precedent' as const;
  return {
    receipt: {
      topic: receipt.topic ?? null,
      eventId: receipt.eventId ?? null,
      catalogSha256: plan.receipt.catalogSha256,
      receiptSha256: receipt.receiptSha256 ?? null,
      sentAt: receipt.sentAt ?? null,
      deliveredAt: receipt.deliveredAt ?? null,
      readbackAt: receipt.readbackAt ?? null,
      aladdinConfirmationRef: receipt.aladdinConfirmationRef ?? null,
      commanderAcceptanceRef: receipt.commanderAcceptanceRef ?? null,
      status,
    },
    missing,
    mismatched,
    delivered: false,
    chainClosed: false,
  };
}

/** 默认单件验证计划快照:候选 arXiv 首件、单件上限 1、开关默认关 + D1 86.2% 双挡。 */
export const DOORS_SEND_SINGLE_VERIFY_PLAN: DoorsSendSingleVerifyPlan =
  buildDoorsSendSingleVerifyPlan();
