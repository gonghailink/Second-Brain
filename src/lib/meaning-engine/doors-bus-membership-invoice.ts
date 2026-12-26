// 意义引擎总线会员发票片 · 新功能(liudi-new-s6w84-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   发票口径模型,不真开票、不真收费、不碰 D1、不部署。
// - 发票只挂支付证据引用:无支付确认证据不开票申请,防口头开票;
//   金额不出现、票面金额不计算,price=null 未定价,开票判定≠
//   已收费≠已开通售卖≠税务已申报。
// - 一笔支付一票:同一支付证据重复开票在批量汇总逐件点名,
//   作废/红冲后重开须新申请另账,不覆盖原票留痕。
// - 抬头分个人/企业:企业抬头须带税号证据引用(只记引用不记
//   税号原文),无证据不受理;个人抬头不收税号证据防多收。
// - 申请窗天数配置注入、数值不写死:未配置申请窗不开申请
//   (fail-closed,不垫不限期);支付后超窗申请逐件点名拒绝。
// - 开具须开票证据引用,作废/红冲须各自证据引用且互斥;
//   未开具不能作废/红冲,已作废/已红冲不可再开具。
// - 用户权限=用户 AI 权限:同一会员记录同一发票,AI 不另开票、
//   不得自申请发票。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

export type InvoiceBuyerType = 'personal' | 'company';

/** 会员发票记录(支付系统衍生;只记证据引用,不记金额/税号原文)。 */
export interface MembershipInvoice {
  invoiceId: string;
  userId: string;
  /** 开票对应付费档;free 无支付不开票。 */
  tier: MembershipTier;
  buyerType: InvoiceBuyerType;
  /** 抬头引用(抬头原文存用户自己储存空间,本片只记引用)。 */
  buyerTitleRef: string;
  /** 企业税号证据引用;企业必填、个人不收。 */
  taxIdEvidenceRef?: string | null;
  /** 支付确认证据引用;无证据不受理申请。 */
  paymentEvidenceRef?: string | null;
  /** 支付时刻 ISO;申请窗从支付时刻起算。 */
  paidAt: string;
  /** 申请时刻 ISO。 */
  requestedAt: string;
  /** 开具时刻 ISO;须同时带开票证据引用。 */
  issuedAt?: string | null;
  /** 开票证据引用;本片不真开票、不验金额。 */
  issueEvidenceRef?: string | null;
  /** 作废时刻 ISO;须同时带作废证据引用,与红冲互斥。 */
  voidedAt?: string | null;
  voidEvidenceRef?: string | null;
  /** 红冲时刻 ISO;须同时带红冲证据引用,与作废互斥。 */
  redLetterAt?: string | null;
  redLetterEvidenceRef?: string | null;
}

export interface InvoiceConfig {
  /**
   * 支付后可申请天数(配置注入,不写死):未配置=不开申请
   * (fail-closed,不垫不限期);须为正整数。
   */
  requestWindowDays?: number;
  /** 开关默认关 fail-closed:关着只读判定照常,申请/开具/作废/红冲直接抛。 */
  enabled?: boolean;
}

export type InvoiceState =
  | 'requested' // 已申请待开具
  | 'issued' // 已开具(模型判定,非真开票)
  | 'voided' // 已作废
  | 'red-lettered' // 已红冲
  | 'invalid'; // 记录坏,fail-closed 不受理

export interface InvoiceEvaluation {
  state: InvoiceState;
  invoiceId: string;
  tier: MembershipTier;
  buyerType: InvoiceBuyerType;
  /** 申请距支付毫秒;坏记录为 null 不垫数。 */
  msSincePaymentAtRequest: number | null;
  /** 用户与用户 AI 同一会员记录同一发票。 */
  sameInvoiceForUserAndAi: true;
  /** 票面金额不计算:未定价 price=null。 */
  invoiceAmount: null;
  /** 本片不真开票。 */
  realInvoiceIssued: false;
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

function configProblems(config: InvoiceConfig): string[] {
  const problems: string[] = [];
  const days = config.requestWindowDays;
  if (days !== undefined && (!Number.isInteger(days) || days <= 0)) {
    problems.push('request-window-days-bad');
  }
  return problems;
}

function validate(
  invoice: MembershipInvoice | null | undefined,
  config: InvoiceConfig,
): string[] {
  const problems: string[] = [...configProblems(config)];
  if (!invoice) return [...problems, 'invoice-missing'];
  if (!invoice.invoiceId) problems.push('invoice-id-empty');
  if (!invoice.userId) problems.push('user-id-empty');
  if (!MEMBERSHIP_TIERS.includes(invoice.tier)) {
    problems.push(`tier-unknown:${invoice.tier}`);
  } else if (invoice.tier === 'free') {
    problems.push('free-tier-no-invoice');
  }
  if (invoice.buyerType !== 'personal' && invoice.buyerType !== 'company') {
    problems.push(`buyer-type-unknown:${invoice.buyerType}`);
  }
  if (!invoice.buyerTitleRef) problems.push('buyer-title-ref-missing');
  if (invoice.buyerType === 'company' && !invoice.taxIdEvidenceRef) {
    problems.push('tax-id-evidence-missing');
  }
  if (invoice.buyerType === 'personal' && invoice.taxIdEvidenceRef) {
    problems.push('personal-tax-id-not-collected');
  }
  if (!invoice.paymentEvidenceRef) problems.push('payment-evidence-missing');

  const paid = parseTime(invoice.paidAt);
  const requested = parseTime(invoice.requestedAt);
  if (paid === null) problems.push('paid-at-bad');
  if (requested === null) problems.push('requested-at-bad');
  if (paid !== null && requested !== null) {
    if (requested < paid) problems.push('requested-before-payment');
    else if (
      config.requestWindowDays !== undefined &&
      Number.isInteger(config.requestWindowDays) &&
      config.requestWindowDays > 0 &&
      requested - paid > config.requestWindowDays * DAY_MS
    ) {
      problems.push('request-window-expired');
    }
  }

  const issued = parseTime(invoice.issuedAt);
  if (invoice.issuedAt != null) {
    if (issued === null) problems.push('issued-at-bad');
    if (!invoice.issueEvidenceRef) problems.push('issue-evidence-missing');
    if (issued !== null && requested !== null && issued < requested) {
      problems.push('issued-before-requested');
    }
  }
  const voided = parseTime(invoice.voidedAt);
  if (invoice.voidedAt != null) {
    if (voided === null) problems.push('voided-at-bad');
    if (!invoice.voidEvidenceRef) problems.push('void-evidence-missing');
    if (invoice.issuedAt == null) problems.push('voided-without-issued');
    else if (voided !== null && issued !== null && voided < issued) {
      problems.push('voided-before-issued');
    }
  }
  const red = parseTime(invoice.redLetterAt);
  if (invoice.redLetterAt != null) {
    if (red === null) problems.push('red-letter-at-bad');
    if (!invoice.redLetterEvidenceRef) problems.push('red-letter-evidence-missing');
    if (invoice.issuedAt == null) problems.push('red-letter-without-issued');
    else if (red !== null && issued !== null && red < issued) {
      problems.push('red-letter-before-issued');
    }
  }
  if (invoice.voidedAt != null && invoice.redLetterAt != null) {
    problems.push('voided-and-red-lettered');
  }
  return problems;
}

/**
 * 发票判定(只读):已申请/已开具/已作废/已红冲逐态点名;
 * 坏记录 invalid 逐项点名,不拿证据引用垫判定。
 * 票面金额恒 null,realInvoiceIssued 恒 false。
 */
export function evaluateMembershipInvoice(
  invoice: MembershipInvoice | null | undefined,
  nowAt: string,
  config: InvoiceConfig = {},
): InvoiceEvaluation {
  const now = parseTime(nowAt);
  const problems = validate(invoice, config);
  if (now === null) problems.push('now-bad');
  if (invoice && now !== null) {
    const requested = parseTime(invoice.requestedAt);
    if (requested !== null && requested > now) problems.push('requested-in-future');
    const issued = parseTime(invoice.issuedAt);
    if (issued !== null && issued > now) problems.push('issued-in-future');
  }

  const paid = invoice ? parseTime(invoice.paidAt) : null;
  const requested = invoice ? parseTime(invoice.requestedAt) : null;
  const base = {
    invoiceId: invoice?.invoiceId ?? '',
    tier: invoice?.tier ?? ('free' as MembershipTier),
    buyerType: invoice?.buyerType ?? ('personal' as InvoiceBuyerType),
    msSincePaymentAtRequest:
      paid !== null && requested !== null ? requested - paid : null,
    sameInvoiceForUserAndAi: true as const,
    invoiceAmount: null as const,
    realInvoiceIssued: false as const,
    charged: false as const,
    delivered: false as const,
    accepted: false as const,
    price: null as const,
    chainClosed: false as const,
  };

  if (problems.length > 0 || now === null || !invoice) {
    return { ...base, state: 'invalid', problems };
  }

  let state: InvoiceState;
  if (parseTime(invoice.voidedAt) !== null) state = 'voided';
  else if (parseTime(invoice.redLetterAt) !== null) state = 'red-lettered';
  else if (parseTime(invoice.issuedAt) !== null) state = 'issued';
  else state = 'requested';

  return { ...base, state, problems };
}

export interface InvoiceResult {
  invoice: MembershipInvoice;
  evaluation: InvoiceEvaluation;
  realInvoiceIssued: false;
  charged: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function result(
  invoice: MembershipInvoice,
  nowAt: string,
  config: InvoiceConfig,
): InvoiceResult {
  return {
    invoice,
    evaluation: evaluateMembershipInvoice(invoice, nowAt, config),
    realInvoiceIssued: false,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 开票申请:开关关/未配置申请窗/无支付证据/free 档/企业无
 * 税号证据/超申请窗/申请早于支付,一律抛(fail-closed)。
 * 返回新记录,不真开票、不收费、金额不出现。
 */
export function requestMembershipInvoice(
  input: {
    invoiceId: string;
    userId: string;
    tier: MembershipTier;
    buyerType: InvoiceBuyerType;
    buyerTitleRef: string;
    taxIdEvidenceRef?: string | null;
    paymentEvidenceRef: string;
    paidAt: string;
    requestedAt: string;
  },
  config: InvoiceConfig = {},
): InvoiceResult {
  if (config.enabled !== true) {
    throw new Error('membership invoice disabled (fail-closed)');
  }
  if (config.requestWindowDays === undefined) {
    throw new Error('invoice request window not configured (fail-closed)');
  }
  const invoice: MembershipInvoice = {
    ...input,
    taxIdEvidenceRef: input.taxIdEvidenceRef ?? null,
    issuedAt: null,
    issueEvidenceRef: null,
    voidedAt: null,
    voidEvidenceRef: null,
    redLetterAt: null,
    redLetterEvidenceRef: null,
  };
  const problems = validate(invoice, config);
  if (problems.length > 0) {
    throw new Error(`invoice request invalid: ${problems.join(',')}`);
  }
  return result(invoice, input.requestedAt, config);
}

/**
 * 开具记账:须带开票证据引用,无证据不记账;已开具/已作废/
 * 已红冲/坏记录抛并点名状态。返回新记录,原记录不改;
 * realInvoiceIssued 恒 false,记账≠已真开票≠税务已申报。
 */
export function issueMembershipInvoice(
  invoice: MembershipInvoice,
  input: { nowAt: string; issueEvidenceRef: string },
  config: InvoiceConfig = {},
): InvoiceResult {
  if (config.enabled !== true) {
    throw new Error('membership invoice disabled (fail-closed)');
  }
  if (!input.issueEvidenceRef) {
    throw new Error('invoice issue needs issue evidence ref');
  }
  const before = evaluateMembershipInvoice(invoice, input.nowAt, config);
  if (before.state !== 'requested') {
    throw new Error(
      `invoice not issuable: ${before.state}${before.problems.length ? ` (${before.problems.join(',')})` : ''}`,
    );
  }
  const next: MembershipInvoice = {
    ...invoice,
    issuedAt: input.nowAt,
    issueEvidenceRef: input.issueEvidenceRef,
  };
  return result(next, input.nowAt, config);
}

/**
 * 作废/红冲记账:只许已开具票,须带对应证据引用;已作废/
 * 已红冲互斥不可再办。返回新记录,原票留痕不覆盖,
 * 重开须新申请另账。
 */
export function voidOrRedLetterMembershipInvoice(
  invoice: MembershipInvoice,
  input: {
    nowAt: string;
    action: 'void' | 'red-letter';
    evidenceRef: string;
  },
  config: InvoiceConfig = {},
): InvoiceResult {
  if (config.enabled !== true) {
    throw new Error('membership invoice disabled (fail-closed)');
  }
  if (!input.evidenceRef) {
    throw new Error(`invoice ${input.action} needs evidence ref`);
  }
  const before = evaluateMembershipInvoice(invoice, input.nowAt, config);
  if (before.state !== 'issued') {
    throw new Error(
      `invoice not ${input.action}able: ${before.state}${before.problems.length ? ` (${before.problems.join(',')})` : ''}`,
    );
  }
  const next: MembershipInvoice =
    input.action === 'void'
      ? { ...invoice, voidedAt: input.nowAt, voidEvidenceRef: input.evidenceRef }
      : {
          ...invoice,
          redLetterAt: input.nowAt,
          redLetterEvidenceRef: input.evidenceRef,
        };
  return result(next, input.nowAt, config);
}

export interface InvoiceSummary {
  total: number;
  byState: Record<InvoiceState, number>;
  /** 已开具票逐个点名,不拿总数掩盖。 */
  issuedInvoiceIds: string[];
  /** 同一支付证据重复开票逐件点名(一笔支付一票)。 */
  duplicatePaymentInvoiceIds: string[];
  /** 空批不算通过。 */
  allEvaluated: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 批量发票汇总:逐状态计数+已开具点名+同支付证据重复点名
 * (作废/红冲票不占一票名额,重开新申请不算重复);空批不通过。
 */
export function summarizeMembershipInvoices(
  invoices: readonly (MembershipInvoice | null | undefined)[],
  nowAt: string,
  config: InvoiceConfig = {},
): InvoiceSummary {
  const byState: Record<InvoiceState, number> = {
    requested: 0,
    issued: 0,
    voided: 0,
    'red-lettered': 0,
    invalid: 0,
  };
  const issuedInvoiceIds: string[] = [];
  const activeByPayment = new Map<string, string[]>();
  for (const invoice of invoices) {
    const ev = evaluateMembershipInvoice(invoice, nowAt, config);
    byState[ev.state] += 1;
    if (ev.state === 'issued' && invoice?.invoiceId) {
      issuedInvoiceIds.push(invoice.invoiceId);
    }
    if (
      invoice?.invoiceId &&
      invoice.paymentEvidenceRef &&
      (ev.state === 'requested' || ev.state === 'issued')
    ) {
      const list = activeByPayment.get(invoice.paymentEvidenceRef) ?? [];
      list.push(invoice.invoiceId);
      activeByPayment.set(invoice.paymentEvidenceRef, list);
    }
  }
  const duplicatePaymentInvoiceIds: string[] = [];
  for (const list of activeByPayment.values()) {
    if (list.length > 1) duplicatePaymentInvoiceIds.push(...list);
  }
  return {
    total: invoices.length,
    byState,
    issuedInvoiceIds,
    duplicatePaymentInvoiceIds,
    allEvaluated: invoices.length > 0 && duplicatePaymentInvoiceIds.length === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
