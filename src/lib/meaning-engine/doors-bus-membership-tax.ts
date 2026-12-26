// 意义引擎总线会员税务片 · 新功能(liudi-new-s6w86-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   税务判定/申报台账口径模型,不真收费、不真申报、不碰 D1、不部署。
// - 与发票片分工:发票片管一笔支付一票/抬头/申请窗;本片管税务
//   辖区、税率配置、免税/反向征收证据、申报期与逾期点名。
// - 税率按辖区配置注入(基点 bps),数值不写死:辖区未配置税率
//   恒不判定(fail-closed,不垫 0 税率冒充免税);坏税率逐项点名。
// - 金额不出现、税额不计算:未定价 price=null,taxAmount 恒 null,
//   税务判定≠已收费≠已开通售卖≠税务已申报。
// - 免税须免税证据引用,无证据不采信;反向征收只许企业且须
//   税号证据+反向征收证据双齐,个人不收税号证据防多收。
// - 申报期 periodKey(YYYY-MM)须与支付时刻同月对账;申报须
//   申报证据引用,逾期未申报逐件点名,申报期限天数配置注入
//   未配置不记账(fail-closed,不垫不限期)。
// - 用户权限=用户 AI 权限:同一会员记录同一税务记录,AI 不另建
//   税务记录、不得自申报。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

export type TaxBuyerType = 'personal' | 'company';
export type TaxTreatment = 'standard' | 'exempt' | 'reverse-charge';

/** 会员税务记录(支付系统衍生;只记证据引用,不记金额/税号原文)。 */
export interface MembershipTaxRecord {
  taxRecordId: string;
  userId: string;
  /** 对应付费档;free 无支付无税务记录。 */
  tier: MembershipTier;
  buyerType: TaxBuyerType;
  /** 税务辖区代码(如 CN / DE / US-CA;只核格式,不冒充辖区全表)。 */
  jurisdiction: string;
  treatment: TaxTreatment;
  /** 企业税号证据引用;企业必填、个人不收。 */
  taxIdEvidenceRef?: string | null;
  /** 免税证据引用;exempt 必填,standard/reverse-charge 不收。 */
  exemptionEvidenceRef?: string | null;
  /** 反向征收证据引用;reverse-charge 必填,其余不收。 */
  reverseChargeEvidenceRef?: string | null;
  /** 支付确认证据引用;无证据不建税务记录。 */
  paymentEvidenceRef?: string | null;
  /** 支付时刻 ISO;申报期须与支付同月。 */
  paidAt: string;
  /** 申报期 YYYY-MM。 */
  periodKey: string;
  /** 申报时刻 ISO;须同时带申报证据引用。 */
  filedAt?: string | null;
  /** 申报证据引用;本片不真申报。 */
  filingEvidenceRef?: string | null;
}

export interface TaxConfig {
  /**
   * 各辖区税率基点 bps(配置注入,不写死):辖区未配置=不判定
   * (fail-closed,不垫 0);须为 0..10000 整数。
   */
  rateBpsByJurisdiction?: Record<string, number>;
  /**
   * 申报期结束后申报期限天数(配置注入,不写死):未配置=不记账
   * 判定逾期(fail-closed,不垫不限期);须为正整数。
   */
  filingDueDaysAfterPeriodEnd?: number;
  /** 开关默认关 fail-closed:关着只读判定照常,建账/申报直接抛。 */
  enabled?: boolean;
}

export type TaxState =
  | 'pending-filing' // 标准税待申报(未逾期)
  | 'overdue' // 标准税逾期未申报
  | 'exempt' // 免税(证据齐,不进申报)
  | 'reverse-charge' // 反向征收(证据齐,不进本方申报)
  | 'filed' // 已申报记账(模型判定,非真申报)
  | 'invalid'; // 记录坏,fail-closed 不判定

export interface TaxEvaluation {
  state: TaxState;
  taxRecordId: string;
  tier: MembershipTier;
  buyerType: TaxBuyerType;
  jurisdiction: string;
  treatment: TaxTreatment;
  /** 配置税率 bps;辖区未配置/坏税率为 null 不垫 0。 */
  rateBps: number | null;
  /** 申报截止时刻 ISO;未配置期限/坏期为 null 不垫日期。 */
  filingDueAt: string | null;
  /** 是否逾期未申报;免税/反向征收/已申报恒 false。 */
  overdue: boolean;
  /** 用户与用户 AI 同一会员记录同一税务记录。 */
  sameTaxRecordForUserAndAi: true;
  /** 税额不计算:未定价 price=null。 */
  taxAmount: null;
  /** 本片不真申报。 */
  realTaxFiled: false;
  charged: false;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 86_400_000;
const JURISDICTION_RE = /^[A-Z]{2}(-[A-Z0-9]{1,3})?$/;
const PERIOD_RE = /^(\d{4})-(\d{2})$/;

function parseTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

/** 申报期起止(UTC 月界);坏期返回 null。 */
function periodBounds(periodKey: string): { start: number; end: number } | null {
  const m = PERIOD_RE.exec(periodKey ?? '');
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  const start = Date.UTC(year, month - 1, 1);
  const end = Date.UTC(year, month, 1);
  return { start, end };
}

function configProblems(config: TaxConfig): string[] {
  const problems: string[] = [];
  const due = config.filingDueDaysAfterPeriodEnd;
  if (due !== undefined && (!Number.isInteger(due) || due <= 0)) {
    problems.push('filing-due-days-bad');
  }
  if (config.rateBpsByJurisdiction) {
    for (const [jurisdiction, bps] of Object.entries(config.rateBpsByJurisdiction)) {
      if (!Number.isInteger(bps) || bps < 0 || bps > 10_000) {
        problems.push(`rate-bps-bad:${jurisdiction}`);
      }
    }
  }
  return problems;
}

function configuredRateBps(
  jurisdiction: string,
  config: TaxConfig,
): number | null {
  const bps = config.rateBpsByJurisdiction?.[jurisdiction];
  if (bps === undefined) return null;
  if (!Number.isInteger(bps) || bps < 0 || bps > 10_000) return null;
  return bps;
}

function validate(
  record: MembershipTaxRecord | null | undefined,
  config: TaxConfig,
): string[] {
  const problems: string[] = [...configProblems(config)];
  if (!record) return [...problems, 'tax-record-missing'];
  if (!record.taxRecordId) problems.push('tax-record-id-empty');
  if (!record.userId) problems.push('user-id-empty');
  if (!MEMBERSHIP_TIERS.includes(record.tier)) {
    problems.push(`tier-unknown:${record.tier}`);
  } else if (record.tier === 'free') {
    problems.push('free-tier-no-tax-record');
  }
  if (record.buyerType !== 'personal' && record.buyerType !== 'company') {
    problems.push(`buyer-type-unknown:${record.buyerType}`);
  }
  if (!JURISDICTION_RE.test(record.jurisdiction ?? '')) {
    problems.push(`jurisdiction-bad:${record.jurisdiction}`);
  } else if (configuredRateBps(record.jurisdiction, config) === null) {
    // 辖区未配置税率恒不判定,不垫 0 税率冒充免税。
    problems.push(`tax-rate-not-configured:${record.jurisdiction}`);
  }
  if (
    record.treatment !== 'standard' &&
    record.treatment !== 'exempt' &&
    record.treatment !== 'reverse-charge'
  ) {
    problems.push(`treatment-unknown:${record.treatment}`);
  }
  if (record.buyerType === 'company' && !record.taxIdEvidenceRef) {
    problems.push('tax-id-evidence-missing');
  }
  if (record.buyerType === 'personal' && record.taxIdEvidenceRef) {
    problems.push('personal-tax-id-not-collected');
  }
  if (record.treatment === 'exempt' && !record.exemptionEvidenceRef) {
    problems.push('exemption-evidence-missing');
  }
  if (record.treatment !== 'exempt' && record.exemptionEvidenceRef) {
    problems.push('exemption-evidence-unexpected');
  }
  if (record.treatment === 'reverse-charge') {
    if (record.buyerType !== 'company') {
      problems.push('reverse-charge-company-only');
    }
    if (!record.reverseChargeEvidenceRef) {
      problems.push('reverse-charge-evidence-missing');
    }
  } else if (record.reverseChargeEvidenceRef) {
    problems.push('reverse-charge-evidence-unexpected');
  }
  if (!record.paymentEvidenceRef) problems.push('payment-evidence-missing');

  const paid = parseTime(record.paidAt);
  if (paid === null) problems.push('paid-at-bad');
  const bounds = periodBounds(record.periodKey);
  if (bounds === null) problems.push(`period-key-bad:${record.periodKey}`);
  else if (paid !== null && (paid < bounds.start || paid >= bounds.end)) {
    problems.push('period-mismatch-payment');
  }

  const filed = parseTime(record.filedAt);
  if (record.filedAt != null) {
    if (filed === null) problems.push('filed-at-bad');
    if (!record.filingEvidenceRef) problems.push('filing-evidence-missing');
    if (record.treatment !== 'standard') {
      problems.push('filed-treatment-not-standard');
    }
    if (filed !== null && bounds !== null && filed < bounds.end) {
      problems.push('filed-before-period-end');
    }
  } else if (record.filingEvidenceRef) {
    problems.push('filing-evidence-without-filed-at');
  }
  return problems;
}

/**
 * 税务判定(只读):标准待申报/逾期/免税/反向征收/已申报逐态
 * 点名;坏记录 invalid 逐项点名,不拿证据引用垫判定。
 * 税额恒 null,realTaxFiled 恒 false。
 */
export function evaluateMembershipTax(
  record: MembershipTaxRecord | null | undefined,
  nowAt: string,
  config: TaxConfig = {},
): TaxEvaluation {
  const now = parseTime(nowAt);
  const problems = validate(record, config);
  if (now === null) problems.push('now-bad');
  if (record && now !== null) {
    const paid = parseTime(record.paidAt);
    if (paid !== null && paid > now) problems.push('paid-in-future');
    const filed = parseTime(record.filedAt);
    if (filed !== null && filed > now) problems.push('filed-in-future');
  }

  const bounds = record ? periodBounds(record.periodKey) : null;
  const dueDays = config.filingDueDaysAfterPeriodEnd;
  const dueMs =
    bounds !== null &&
    dueDays !== undefined &&
    Number.isInteger(dueDays) &&
    dueDays > 0
      ? bounds.end + dueDays * DAY_MS
      : null;

  const base = {
    taxRecordId: record?.taxRecordId ?? '',
    tier: record?.tier ?? ('free' as MembershipTier),
    buyerType: record?.buyerType ?? ('personal' as TaxBuyerType),
    jurisdiction: record?.jurisdiction ?? '',
    treatment: record?.treatment ?? ('standard' as TaxTreatment),
    rateBps: record ? configuredRateBps(record.jurisdiction, config) : null,
    filingDueAt: dueMs !== null ? new Date(dueMs).toISOString() : null,
    sameTaxRecordForUserAndAi: true as const,
    taxAmount: null as const,
    realTaxFiled: false as const,
    charged: false as const,
    delivered: false as const,
    accepted: false as const,
    price: null as const,
    chainClosed: false as const,
  };

  if (problems.length > 0 || now === null || !record) {
    return { ...base, state: 'invalid', overdue: false, problems };
  }

  if (record.treatment === 'exempt') {
    return { ...base, state: 'exempt', overdue: false, problems };
  }
  if (record.treatment === 'reverse-charge') {
    return { ...base, state: 'reverse-charge', overdue: false, problems };
  }
  if (parseTime(record.filedAt) !== null) {
    return { ...base, state: 'filed', overdue: false, problems };
  }
  const overdue = dueMs !== null && now > dueMs;
  return {
    ...base,
    state: overdue ? 'overdue' : 'pending-filing',
    overdue,
    problems,
  };
}

export interface TaxResult {
  record: MembershipTaxRecord;
  evaluation: TaxEvaluation;
  realTaxFiled: false;
  charged: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function result(
  record: MembershipTaxRecord,
  nowAt: string,
  config: TaxConfig,
): TaxResult {
  return {
    record,
    evaluation: evaluateMembershipTax(record, nowAt, config),
    realTaxFiled: false,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 税务建账判定:开关关/辖区税率未配置/未配置申报期限/无支付
 * 证据/free 档/免税无证据/反向征收证据不齐/申报期对不上,
 * 一律抛(fail-closed)。返回新记录,不真收费不真申报、金额不出现。
 */
export function determineMembershipTax(
  input: {
    taxRecordId: string;
    userId: string;
    tier: MembershipTier;
    buyerType: TaxBuyerType;
    jurisdiction: string;
    treatment: TaxTreatment;
    taxIdEvidenceRef?: string | null;
    exemptionEvidenceRef?: string | null;
    reverseChargeEvidenceRef?: string | null;
    paymentEvidenceRef: string;
    paidAt: string;
    periodKey: string;
  },
  config: TaxConfig = {},
): TaxResult {
  if (config.enabled !== true) {
    throw new Error('membership tax disabled (fail-closed)');
  }
  if (config.filingDueDaysAfterPeriodEnd === undefined) {
    throw new Error('tax filing due days not configured (fail-closed)');
  }
  const record: MembershipTaxRecord = {
    ...input,
    taxIdEvidenceRef: input.taxIdEvidenceRef ?? null,
    exemptionEvidenceRef: input.exemptionEvidenceRef ?? null,
    reverseChargeEvidenceRef: input.reverseChargeEvidenceRef ?? null,
    filedAt: null,
    filingEvidenceRef: null,
  };
  const problems = validate(record, config);
  if (problems.length > 0) {
    throw new Error(`tax determination invalid: ${problems.join(',')}`);
  }
  return result(record, input.paidAt, config);
}

/**
 * 申报记账:只许标准税待申报/逾期记录,须带申报证据引用且不早于
 * 申报期结束;免税/反向征收/已申报/坏记录抛并点名状态。
 * 返回新记录,原记录不改;realTaxFiled 恒 false,记账≠已真申报。
 */
export function fileMembershipTax(
  record: MembershipTaxRecord,
  input: { nowAt: string; filingEvidenceRef: string },
  config: TaxConfig = {},
): TaxResult {
  if (config.enabled !== true) {
    throw new Error('membership tax disabled (fail-closed)');
  }
  if (!input.filingEvidenceRef) {
    throw new Error('tax filing needs filing evidence ref');
  }
  const before = evaluateMembershipTax(record, input.nowAt, config);
  if (before.state !== 'pending-filing' && before.state !== 'overdue') {
    throw new Error(
      `tax record not filable: ${before.state}${before.problems.length ? ` (${before.problems.join(',')})` : ''}`,
    );
  }
  const bounds = periodBounds(record.periodKey);
  const now = parseTime(input.nowAt);
  if (bounds !== null && now !== null && now < bounds.end) {
    throw new Error('tax filing before period end');
  }
  const next: MembershipTaxRecord = {
    ...record,
    filedAt: input.nowAt,
    filingEvidenceRef: input.filingEvidenceRef,
  };
  return result(next, input.nowAt, config);
}

export interface TaxSummary {
  total: number;
  byState: Record<TaxState, number>;
  /** 各辖区记录数逐辖区分列,不拿总数掩盖。 */
  byJurisdiction: Record<string, number>;
  /** 逾期未申报逐件点名。 */
  overdueTaxRecordIds: string[];
  /** 免税/反向征收逐件点名,不混称已申报。 */
  exemptTaxRecordIds: string[];
  reverseChargeTaxRecordIds: string[];
  /** 同一支付证据重复建税务记录逐件点名(一笔支付一账)。 */
  duplicatePaymentTaxRecordIds: string[];
  /** 空批不算通过。 */
  allEvaluated: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 批量税务汇总:逐状态计数+辖区分列+逾期/免税/反向征收点名+
 * 同支付证据重复点名;空批不通过。
 */
export function summarizeMembershipTax(
  records: readonly (MembershipTaxRecord | null | undefined)[],
  nowAt: string,
  config: TaxConfig = {},
): TaxSummary {
  const byState: Record<TaxState, number> = {
    'pending-filing': 0,
    overdue: 0,
    exempt: 0,
    'reverse-charge': 0,
    filed: 0,
    invalid: 0,
  };
  const byJurisdiction: Record<string, number> = {};
  const overdueTaxRecordIds: string[] = [];
  const exemptTaxRecordIds: string[] = [];
  const reverseChargeTaxRecordIds: string[] = [];
  const byPayment = new Map<string, string[]>();
  for (const record of records) {
    const ev = evaluateMembershipTax(record, nowAt, config);
    byState[ev.state] += 1;
    if (ev.jurisdiction) {
      byJurisdiction[ev.jurisdiction] = (byJurisdiction[ev.jurisdiction] ?? 0) + 1;
    }
    if (record?.taxRecordId) {
      if (ev.state === 'overdue') overdueTaxRecordIds.push(record.taxRecordId);
      if (ev.state === 'exempt') exemptTaxRecordIds.push(record.taxRecordId);
      if (ev.state === 'reverse-charge') {
        reverseChargeTaxRecordIds.push(record.taxRecordId);
      }
      if (record.paymentEvidenceRef && ev.state !== 'invalid') {
        const list = byPayment.get(record.paymentEvidenceRef) ?? [];
        list.push(record.taxRecordId);
        byPayment.set(record.paymentEvidenceRef, list);
      }
    }
  }
  const duplicatePaymentTaxRecordIds: string[] = [];
  for (const list of byPayment.values()) {
    if (list.length > 1) duplicatePaymentTaxRecordIds.push(...list);
  }
  return {
    total: records.length,
    byState,
    byJurisdiction,
    overdueTaxRecordIds,
    exemptTaxRecordIds,
    reverseChargeTaxRecordIds,
    duplicatePaymentTaxRecordIds,
    allEvaluated: records.length > 0 && duplicatePaymentTaxRecordIds.length === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
