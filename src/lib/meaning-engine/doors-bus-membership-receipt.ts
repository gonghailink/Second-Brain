// 意义引擎总线会员收据片 · 新功能(liudi-new-s6w85-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   收据口径模型,不真出具收据、不真收费、不碰 D1、不部署。
// - 收据≠发票:收据是支付凭证回执,发票走发票片另账;收据只挂
//   支付确认证据引用,无证据不出具,金额不出现、收据金额不计算,
//   price=null 未定价,出具判定≠已收费≠税务凭证。
// - 一笔支付一收据:同一支付证据重复出具在批量汇总逐件点名;
//   作废后重出须新收据另账,不覆盖原收据留痕。
// - 下载窗天数配置注入、数值不写死:未配置下载窗不开放下载
//   (fail-closed,不垫不限期);出具后超窗下载逐件点名拒绝,
//   补出须带补出证据引用另记补出次数,不静默重置出具时刻。
// - 出具须出具证据引用,作废须作废证据引用;未出具不能作废,
//   已作废不可再出具/下载/补出。
// - 退费后收据须标退费关联:带退费证据引用的收据判定为
//   refund-linked,不再冒充有效支付凭证;无退费证据自报退费
//   判 invalid 不采信。
// - 用户权限=用户 AI 权限:同一会员记录同一收据,AI 不另出收据、
//   不得自申请下载/补出。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 会员收据记录(支付系统衍生;只记证据引用,不记金额)。 */
export interface MembershipReceipt {
  receiptId: string;
  userId: string;
  /** 收据对应付费档;free 无支付不出收据。 */
  tier: MembershipTier;
  /** 支付确认证据引用;无证据不出具。 */
  paymentEvidenceRef?: string | null;
  /** 支付时刻 ISO。 */
  paidAt: string;
  /** 出具时刻 ISO;须同时带出具证据引用。 */
  issuedAt?: string | null;
  issueEvidenceRef?: string | null;
  /** 作废时刻 ISO;须同时带作废证据引用。 */
  voidedAt?: string | null;
  voidEvidenceRef?: string | null;
  /** 退费证据引用;带上即标退费关联,不再冒充有效凭证。 */
  refundEvidenceRef?: string | null;
  /** 自报已退费标记;无退费证据自报判 invalid。 */
  refundClaimed?: boolean;
  /** 补出次数;补出须带证据另账,不重置出具时刻。 */
  reissueCount?: number;
  lastReissueAt?: string | null;
  lastReissueEvidenceRef?: string | null;
}

export interface ReceiptConfig {
  /**
   * 出具后可下载天数(配置注入,不写死):未配置=不开放下载
   * (fail-closed,不垫不限期);须为正整数。
   */
  downloadWindowDays?: number;
  /**
   * 补出次数上限(配置注入,不写死):未配置=不开放补出
   * (fail-closed,不垫不限次);须为非负整数。
   */
  maxReissues?: number;
  /** 开关默认关 fail-closed:关着只读判定照常,出具/作废/下载/补出直接抛。 */
  enabled?: boolean;
}

export type ReceiptState =
  | 'pending' // 待出具(有支付证据未出具)
  | 'issued' // 已出具(模型判定,非真出具)
  | 'voided' // 已作废
  | 'refund-linked' // 已关联退费,不再冒充有效凭证
  | 'invalid'; // 记录坏,fail-closed 不受理

export interface ReceiptEvaluation {
  state: ReceiptState;
  receiptId: string;
  tier: MembershipTier;
  /** 出具距支付毫秒;未出具/坏记录为 null 不垫数。 */
  msSincePaymentAtIssue: number | null;
  /** 当前是否在下载窗内;未配置下载窗恒 false。 */
  withinDownloadWindow: boolean;
  /** 补出次数(缺省 0);坏数判 invalid。 */
  reissueCount: number;
  /** 用户与用户 AI 同一会员记录同一收据。 */
  sameReceiptForUserAndAi: true;
  /** 收据金额不计算:未定价 price=null。 */
  receiptAmount: null;
  /** 本片不真出具收据。 */
  realReceiptIssued: false;
  charged: false;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 86_400_000;

function parseTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

function configProblems(config: ReceiptConfig): string[] {
  const problems: string[] = [];
  const days = config.downloadWindowDays;
  if (days !== undefined && (!Number.isInteger(days) || days <= 0)) {
    problems.push('download-window-days-bad');
  }
  const max = config.maxReissues;
  if (max !== undefined && (!Number.isInteger(max) || max < 0)) {
    problems.push('max-reissues-bad');
  }
  return problems;
}

function validate(
  receipt: MembershipReceipt | null | undefined,
  config: ReceiptConfig,
): string[] {
  const problems: string[] = [...configProblems(config)];
  if (!receipt) return [...problems, 'receipt-missing'];
  if (!receipt.receiptId) problems.push('receipt-id-empty');
  if (!receipt.userId) problems.push('user-id-empty');
  if (!MEMBERSHIP_TIERS.includes(receipt.tier)) {
    problems.push(`tier-unknown:${receipt.tier}`);
  } else if (receipt.tier === 'free') {
    problems.push('free-tier-no-receipt');
  }
  if (!receipt.paymentEvidenceRef) problems.push('payment-evidence-missing');

  const paid = parseTime(receipt.paidAt);
  if (paid === null) problems.push('paid-at-bad');

  const issued = parseTime(receipt.issuedAt);
  if (receipt.issuedAt != null) {
    if (issued === null) problems.push('issued-at-bad');
    if (!receipt.issueEvidenceRef) problems.push('issue-evidence-missing');
    if (issued !== null && paid !== null && issued < paid) {
      problems.push('issued-before-payment');
    }
  } else if (receipt.issueEvidenceRef) {
    problems.push('issue-evidence-without-issued');
  }

  const voided = parseTime(receipt.voidedAt);
  if (receipt.voidedAt != null) {
    if (voided === null) problems.push('voided-at-bad');
    if (!receipt.voidEvidenceRef) problems.push('void-evidence-missing');
    if (receipt.issuedAt == null) problems.push('voided-without-issued');
    else if (voided !== null && issued !== null && voided < issued) {
      problems.push('voided-before-issued');
    }
  }

  if (receipt.refundClaimed === true && !receipt.refundEvidenceRef) {
    problems.push('refund-claimed-without-evidence');
  }
  if (receipt.refundEvidenceRef && receipt.issuedAt == null) {
    problems.push('refund-linked-without-issued');
  }

  const count = receipt.reissueCount ?? 0;
  if (!Number.isInteger(count) || count < 0) {
    problems.push('reissue-count-bad');
  } else if (count > 0) {
    if (receipt.issuedAt == null) problems.push('reissued-without-issued');
    if (!receipt.lastReissueEvidenceRef) {
      problems.push('reissue-evidence-missing');
    }
    const last = parseTime(receipt.lastReissueAt);
    if (last === null) problems.push('reissue-at-bad');
    else if (issued !== null && last < issued) {
      problems.push('reissued-before-issued');
    }
  } else if (receipt.lastReissueAt != null || receipt.lastReissueEvidenceRef) {
    problems.push('reissue-fields-without-count');
  }
  return problems;
}

/**
 * 收据判定(只读):待出具/已出具/已作废/退费关联逐态点名;
 * 坏记录 invalid 逐项点名,不拿证据引用垫判定。
 * 收据金额恒 null,realReceiptIssued 恒 false。
 */
export function evaluateMembershipReceipt(
  receipt: MembershipReceipt | null | undefined,
  nowAt: string,
  config: ReceiptConfig = {},
): ReceiptEvaluation {
  const now = parseTime(nowAt);
  const problems = validate(receipt, config);
  if (now === null) problems.push('now-bad');
  if (receipt && now !== null) {
    const issued = parseTime(receipt.issuedAt);
    if (issued !== null && issued > now) problems.push('issued-in-future');
  }

  const paid = receipt ? parseTime(receipt.paidAt) : null;
  const issued = receipt ? parseTime(receipt.issuedAt) : null;
  const withinDownloadWindow =
    now !== null &&
    issued !== null &&
    config.downloadWindowDays !== undefined &&
    Number.isInteger(config.downloadWindowDays) &&
    config.downloadWindowDays > 0 &&
    now - issued <= config.downloadWindowDays * DAY_MS;
  const base = {
    receiptId: receipt?.receiptId ?? '',
    tier: receipt?.tier ?? ('free' as MembershipTier),
    msSincePaymentAtIssue:
      paid !== null && issued !== null ? issued - paid : null,
    withinDownloadWindow,
    reissueCount:
      receipt && Number.isInteger(receipt.reissueCount ?? 0)
        ? (receipt.reissueCount ?? 0)
        : 0,
    sameReceiptForUserAndAi: true as const,
    receiptAmount: null as const,
    realReceiptIssued: false as const,
    charged: false as const,
    delivered: false as const,
    accepted: false as const,
    price: null as const,
    chainClosed: false as const,
  };

  if (problems.length > 0 || now === null || !receipt) {
    return { ...base, state: 'invalid', withinDownloadWindow: false, problems };
  }

  let state: ReceiptState;
  if (parseTime(receipt.voidedAt) !== null) state = 'voided';
  else if (receipt.refundEvidenceRef) state = 'refund-linked';
  else if (issued !== null) state = 'issued';
  else state = 'pending';

  return {
    ...base,
    state,
    withinDownloadWindow: state === 'issued' && withinDownloadWindow,
    problems,
  };
}

export interface ReceiptResult {
  receipt: MembershipReceipt;
  evaluation: ReceiptEvaluation;
  realReceiptIssued: false;
  charged: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function result(
  receipt: MembershipReceipt,
  nowAt: string,
  config: ReceiptConfig,
): ReceiptResult {
  return {
    receipt,
    evaluation: evaluateMembershipReceipt(receipt, nowAt, config),
    realReceiptIssued: false,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 出具记账:开关关/无支付证据/free 档/已出具/已作废/退费关联/
 * 坏记录一律抛(fail-closed)。返回新记录,不真出具、不收费、
 * 金额不出现;记账≠已真出具≠税务凭证。
 */
export function issueMembershipReceipt(
  receipt: MembershipReceipt,
  input: { nowAt: string; issueEvidenceRef: string },
  config: ReceiptConfig = {},
): ReceiptResult {
  if (config.enabled !== true) {
    throw new Error('membership receipt disabled (fail-closed)');
  }
  if (!input.issueEvidenceRef) {
    throw new Error('receipt issue needs issue evidence ref');
  }
  const before = evaluateMembershipReceipt(receipt, input.nowAt, config);
  if (before.state !== 'pending') {
    throw new Error(
      `receipt not issuable: ${before.state}${before.problems.length ? ` (${before.problems.join(',')})` : ''}`,
    );
  }
  const next: MembershipReceipt = {
    ...receipt,
    issuedAt: input.nowAt,
    issueEvidenceRef: input.issueEvidenceRef,
  };
  return result(next, input.nowAt, config);
}

/**
 * 作废记账:只许已出具收据,须带作废证据引用;已作废/退费
 * 关联不可再办。返回新记录,原收据留痕不覆盖,重出须新收据另账。
 */
export function voidMembershipReceipt(
  receipt: MembershipReceipt,
  input: { nowAt: string; voidEvidenceRef: string },
  config: ReceiptConfig = {},
): ReceiptResult {
  if (config.enabled !== true) {
    throw new Error('membership receipt disabled (fail-closed)');
  }
  if (!input.voidEvidenceRef) {
    throw new Error('receipt void needs void evidence ref');
  }
  const before = evaluateMembershipReceipt(receipt, input.nowAt, config);
  if (before.state !== 'issued') {
    throw new Error(
      `receipt not voidable: ${before.state}${before.problems.length ? ` (${before.problems.join(',')})` : ''}`,
    );
  }
  const next: MembershipReceipt = {
    ...receipt,
    voidedAt: input.nowAt,
    voidEvidenceRef: input.voidEvidenceRef,
  };
  return result(next, input.nowAt, config);
}

/**
 * 下载断言:开关关/未配置下载窗/非已出具/超下载窗一律抛
 * 并点名;退费关联与已作废不开放下载,不冒充有效凭证。
 */
export function assertMembershipReceiptDownloadable(
  receipt: MembershipReceipt,
  nowAt: string,
  config: ReceiptConfig = {},
): ReceiptEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership receipt disabled (fail-closed)');
  }
  if (config.downloadWindowDays === undefined) {
    throw new Error('receipt download window not configured (fail-closed)');
  }
  const ev = evaluateMembershipReceipt(receipt, nowAt, config);
  if (ev.state !== 'issued') {
    throw new Error(
      `receipt not downloadable: ${ev.state}${ev.problems.length ? ` (${ev.problems.join(',')})` : ''}`,
    );
  }
  if (!ev.withinDownloadWindow) {
    throw new Error('receipt download window expired');
  }
  return ev;
}

/**
 * 补出记账:只许已出具收据,须带补出证据引用;未配置补出上限
 * 不开放、达上限拒补出。不重置出具时刻,只记次数与末次补出。
 */
export function reissueMembershipReceipt(
  receipt: MembershipReceipt,
  input: { nowAt: string; reissueEvidenceRef: string },
  config: ReceiptConfig = {},
): ReceiptResult {
  if (config.enabled !== true) {
    throw new Error('membership receipt disabled (fail-closed)');
  }
  if (config.maxReissues === undefined) {
    throw new Error('receipt max reissues not configured (fail-closed)');
  }
  if (!input.reissueEvidenceRef) {
    throw new Error('receipt reissue needs reissue evidence ref');
  }
  const before = evaluateMembershipReceipt(receipt, input.nowAt, config);
  if (before.state !== 'issued') {
    throw new Error(
      `receipt not reissuable: ${before.state}${before.problems.length ? ` (${before.problems.join(',')})` : ''}`,
    );
  }
  if (before.reissueCount >= config.maxReissues) {
    throw new Error(
      `receipt reissue cap reached: ${before.reissueCount}/${config.maxReissues}`,
    );
  }
  const next: MembershipReceipt = {
    ...receipt,
    reissueCount: before.reissueCount + 1,
    lastReissueAt: input.nowAt,
    lastReissueEvidenceRef: input.reissueEvidenceRef,
  };
  return result(next, input.nowAt, config);
}

export interface ReceiptSummary {
  total: number;
  byState: Record<ReceiptState, number>;
  /** 已出具收据逐个点名,不拿总数掩盖。 */
  issuedReceiptIds: string[];
  /** 同一支付证据重复出具逐件点名(一笔支付一收据)。 */
  duplicatePaymentReceiptIds: string[];
  /** 空批不算通过。 */
  allEvaluated: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 批量收据汇总:逐状态计数+已出具点名+同支付证据重复点名
 * (作废收据不占一收据名额,重出新收据不算重复);空批不通过。
 */
export function summarizeMembershipReceipts(
  receipts: readonly (MembershipReceipt | null | undefined)[],
  nowAt: string,
  config: ReceiptConfig = {},
): ReceiptSummary {
  const byState: Record<ReceiptState, number> = {
    pending: 0,
    issued: 0,
    voided: 0,
    'refund-linked': 0,
    invalid: 0,
  };
  const issuedReceiptIds: string[] = [];
  const activeByPayment = new Map<string, string[]>();
  for (const receipt of receipts) {
    const ev = evaluateMembershipReceipt(receipt, nowAt, config);
    byState[ev.state] += 1;
    if (ev.state === 'issued' && receipt?.receiptId) {
      issuedReceiptIds.push(receipt.receiptId);
    }
    if (
      receipt?.receiptId &&
      receipt.paymentEvidenceRef &&
      (ev.state === 'pending' || ev.state === 'issued')
    ) {
      const list = activeByPayment.get(receipt.paymentEvidenceRef) ?? [];
      list.push(receipt.receiptId);
      activeByPayment.set(receipt.paymentEvidenceRef, list);
    }
  }
  const duplicatePaymentReceiptIds: string[] = [];
  for (const list of activeByPayment.values()) {
    if (list.length > 1) duplicatePaymentReceiptIds.push(...list);
  }
  return {
    total: receipts.length,
    byState,
    issuedReceiptIds,
    duplicatePaymentReceiptIds,
    allEvaluated: receipts.length > 0 && duplicatePaymentReceiptIds.length === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
