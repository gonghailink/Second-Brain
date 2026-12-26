// 意义引擎总线会员转化片 · 新功能(liudi-new-s6w119-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员转化口径模型,不真收费、不真开通、不碰 D1、不部署。
//   转化判定备齐≠已真转化≠已收费≠已送达,金额不出现不计算,
//   price=null。支付只记证据引用不记金额不记卡号。
// - 与漏斗/旅程/触点/归因/召回/再激活片分工:漏斗管阶段人数,
//   旅程管单个用户序列,触点管单个触点成立,归因管一次转化分
//   权重,召回管流失后回来;本片管转化本身——谁有资格进分母、
//   哪次付费算首次转化、转化窗内还是窗外、对照增量是不是活动
//   带来的。续费/升级/降级不冒充首次转化,免费开通不冒充付费。
// - 资格先行:样本须有资格时刻+资格证据+起始档位;已付费者
//   不进首次转化分母。曝光须在资格之后,转化须在曝光之后、
//   归因窗(配置注入)之内才算活动转化;窗外转化单列 organic
//   不算活动成功,无曝光转化逐件点名。归因窗未配置活动转化
//   恒 null,不垫判定。
// - 转化三齐:目标付费档+用户同意证据+支付证据引用,缺一不算
//   付费转化逐件点名。试用转付费单列 trial-to-paid 与免费直转
//   free-to-paid 分开报,不混报。目标档不高于起始档恒挡。
// - 对照组增量:holdout 不许被活动曝光,触达组与对照组转化率
//   分开报,增量=触达组-对照组;无对照或任一组分母零增量恒
//   null,不拿总转化冒充增量疗效。
// - 分母只算有资格已曝光且归因窗已走完者(触达组)与有资格
//   未曝光对照者;未成熟单列 censored 不进分母,活动窗未结束
//   判 immature 率恒 null,分母零率恒 null。最小样本与转化率
//   下限配置注入,未注入恒 null 不垫判定,不四舍五入凑过线。
// - 用户 AI 与用户同一权限同一开关,不另开 AI 转化账,
//   actorUserId 须等于样本用户。原文码/IP/设备号/卡号不进账。
//   样本/用户/幂等重复逐件点名,同用户只计首次转化。
// - 声明分母/转化数/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。批量比较须同归因窗、同转化类集,
//   不一致逐件点名 incomparable;同用户跨报告重复逐件点名。
// - 默认关 fail-closed:关着只读判读照常,passed 恒 false、
//   使用断言抛。delivered=false accepted=false price=null
//   chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 转化两类登记:免费直转与试用转付费分开,不混报。 */
export const CONVERSION_KINDS = ['free-to-paid', 'trial-to-paid'] as const;
export type ConversionKind = (typeof CONVERSION_KINDS)[number];

const TIER_RANK: Record<MembershipTier, number> = { free: 0, entry: 1, mid: 2, high: 3 };
const DAY_MS = 86_400_000;
const FORBIDDEN_KEYS = ['rawCode', 'ipAddress', 'deviceId', 'cardNumber', 'amount', 'priceValue'];

/** 一名转化样本:资格定分母,曝光定活动,转化定结果。 */
export interface MembershipConversionSubject {
  subjectId: string;
  userId: string;
  actorUserId?: string | null;
  idempotencyKey?: string | null;
  /** 资格时刻与证据;缺一无资格。 */
  eligibleAt?: string | null;
  eligibilityEvidenceRef?: string | null;
  fromTier: MembershipTier;
  /** 是否在试用中(定转化类)。 */
  inTrial?: boolean;
  group: 'treatment' | 'holdout';
  /** 活动曝光时刻与证据;对照组不许有。 */
  exposedAt?: string | null;
  exposureEvidenceRef?: string | null;
  /** 转化时刻/目标档/同意/支付证据引用,四齐才算付费转化。 */
  convertedAt?: string | null;
  toTier?: MembershipTier | null;
  consentEvidenceRef?: string | null;
  paymentEvidenceRef?: string | null;
  /** 续费/升降级标记:出现即不冒充首次转化。 */
  eventKind?: 'first-conversion' | 'renewal' | 'upgrade' | 'downgrade' | null;
}

export interface MembershipConversionConfig {
  enabled?: boolean;
  /** 归因窗天数;未注入活动转化恒 null。 */
  attributionWindowDays?: number | null;
  /** 活动窗是否已结束;未结束 immature。 */
  campaignEnded?: boolean;
  /** 评估时刻(判成熟);必填注入,不取系统钟。 */
  evaluatedAt: string;
  minSample?: number | null;
  minConversionRate?: number | null;
}

export interface MembershipConversionReport {
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  enabled: boolean;
  status: 'immature' | 'insufficient-sample' | 'window-unconfigured' | 'judged';
  denominator: number;
  conversions: number | null;
  conversionRate: number | null;
  byKind: Record<ConversionKind, number>;
  organicConversions: number;
  censored: number;
  holdoutDenominator: number;
  holdoutConversions: number;
  holdoutRate: number | null;
  incrementalRate: number | null;
  violations: string[];
  passed: boolean;
  fingerprint: string;
}

function parseTime(v: string | null | undefined, label: string, violations: string[]): number | null {
  if (v == null || v === '') return null;
  const t = Date.parse(v);
  if (Number.isNaN(t)) { violations.push(`bad-time:${label}`); return null; }
  return t;
}

function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

export function evaluateMembershipConversion(
  subjects: MembershipConversionSubject[],
  config: MembershipConversionConfig,
  declared?: { denominator?: number; conversions?: number; fingerprint?: string } | null,
): MembershipConversionReport {
  const violations: string[] = [];
  const enabled = config.enabled === true;
  const evaluatedAt = parseTime(config.evaluatedAt, 'evaluatedAt', violations);
  if (evaluatedAt == null) throw new Error('evaluatedAt required');
  if (config.attributionWindowDays != null && !(config.attributionWindowDays > 0)) throw new Error('attributionWindowDays must be > 0');
  if (config.minSample != null && !(config.minSample >= 0)) throw new Error('minSample must be >= 0');
  if (config.minConversionRate != null && (config.minConversionRate < 0 || config.minConversionRate > 1)) throw new Error('minConversionRate out of range');
  if (!Array.isArray(subjects) || subjects.length === 0) violations.push('empty-batch');

  const seenSubject = new Set<string>(); const seenUser = new Set<string>(); const seenIdem = new Set<string>();
  let denominator = 0, conversions = 0, organic = 0, censored = 0;
  let holdoutDenominator = 0, holdoutConversions = 0;
  const byKind: Record<ConversionKind, number> = { 'free-to-paid': 0, 'trial-to-paid': 0 };
  const windowMs = config.attributionWindowDays == null ? null : config.attributionWindowDays * DAY_MS;

  for (const s of subjects ?? []) {
    for (const k of FORBIDDEN_KEYS) if (k in (s as unknown as Record<string, unknown>)) violations.push(`forbidden-field:${s.subjectId}:${k}`);
    if (seenSubject.has(s.subjectId)) violations.push(`duplicate-subject:${s.subjectId}`); seenSubject.add(s.subjectId);
    if (seenUser.has(s.userId)) violations.push(`duplicate-user:${s.userId}`); seenUser.add(s.userId);
    if (s.idempotencyKey) { if (seenIdem.has(s.idempotencyKey)) violations.push(`duplicate-idempotency:${s.idempotencyKey}`); seenIdem.add(s.idempotencyKey); }
    if (s.actorUserId != null && s.actorUserId !== s.userId) violations.push(`actor-mismatch:${s.subjectId}`);
    if (!MEMBERSHIP_TIERS.includes(s.fromTier)) { violations.push(`bad-from-tier:${s.subjectId}`); continue; }
    if (s.toTier != null && !MEMBERSHIP_TIERS.includes(s.toTier)) violations.push(`bad-to-tier:${s.subjectId}`);
    const eligibleAt = parseTime(s.eligibleAt, s.subjectId, violations);
    const exposedAt = parseTime(s.exposedAt, s.subjectId, violations);
    const convertedAt = parseTime(s.convertedAt, s.subjectId, violations);
    const qualified = eligibleAt != null && !!s.eligibilityEvidenceRef;
    if (!qualified) { violations.push(`ineligible:${s.subjectId}`); continue; }
    if (TIER_RANK[s.fromTier] > 0 && !s.inTrial) { violations.push(`already-paid:${s.subjectId}`); continue; }
    if (s.eventKind && s.eventKind !== 'first-conversion') { violations.push(`not-first-conversion:${s.subjectId}:${s.eventKind}`); continue; }
    if (s.group === 'holdout' && exposedAt != null) violations.push(`holdout-exposed:${s.subjectId}`);
    if (exposedAt != null && eligibleAt != null && exposedAt < eligibleAt) violations.push(`exposure-before-eligible:${s.subjectId}`);
    if (exposedAt != null && !s.exposureEvidenceRef) violations.push(`exposure-no-evidence:${s.subjectId}`);

    // 转化三齐核验(与分母独立,坏转化逐件点名不计数)
    let validConversion = false;
    if (convertedAt != null) {
      if (!s.toTier || TIER_RANK[s.toTier] <= TIER_RANK[s.fromTier] || s.toTier === 'free') violations.push(`conversion-tier-invalid:${s.subjectId}`);
      else if (!s.consentEvidenceRef) violations.push(`conversion-no-consent:${s.subjectId}`);
      else if (!s.paymentEvidenceRef) violations.push(`conversion-no-payment-evidence:${s.subjectId}`);
      else validConversion = true;
      if (exposedAt != null && convertedAt < exposedAt) { violations.push(`conversion-before-exposure:${s.subjectId}`); validConversion = false; }
    }

    if (s.group === 'holdout') {
      // 对照:资格后归因窗走完才成熟;无窗配置按资格起算不可判,单列 censored
      if (windowMs == null || eligibleAt == null || evaluatedAt < eligibleAt + windowMs) { censored++; continue; }
      holdoutDenominator++;
      if (validConversion && convertedAt != null && eligibleAt != null && convertedAt <= eligibleAt + windowMs) holdoutConversions++;
      continue;
    }
    if (exposedAt == null) { if (validConversion) { organic++; violations.push(`conversion-no-exposure:${s.subjectId}`); } continue; }
    if (windowMs == null) { censored++; continue; }
    if (evaluatedAt < exposedAt + windowMs && !(validConversion && convertedAt != null && convertedAt <= exposedAt + windowMs)) { censored++; continue; }
    denominator++;
    if (validConversion && convertedAt != null) {
      if (convertedAt <= exposedAt + windowMs) { conversions++; byKind[s.inTrial ? 'trial-to-paid' : 'free-to-paid']++; }
      else organic++;
    }
  }

  const immature = config.campaignEnded !== true;
  const windowUnconfigured = windowMs == null;
  const rate = denominator > 0 && !immature && !windowUnconfigured ? conversions / denominator : null;
  const holdoutRate = holdoutDenominator > 0 && !immature && !windowUnconfigured ? holdoutConversions / holdoutDenominator : null;
  const incrementalRate = rate != null && holdoutRate != null ? rate - holdoutRate : null;
  const status: MembershipConversionReport['status'] = immature ? 'immature'
    : windowUnconfigured ? 'window-unconfigured'
    : config.minSample != null && denominator < config.minSample ? 'insufficient-sample' : 'judged';

  const fingerprint = fnv1a(JSON.stringify([denominator, windowUnconfigured ? null : conversions, byKind, organic, censored, holdoutDenominator, holdoutConversions]));
  if (declared?.denominator != null && declared.denominator !== denominator) violations.push('declared-denominator-mismatch');
  if (declared?.conversions != null && !windowUnconfigured && declared.conversions !== conversions) violations.push('declared-conversions-mismatch');
  if (declared?.fingerprint != null && declared.fingerprint !== fingerprint) violations.push('declared-fingerprint-mismatch');

  const passed = enabled && status === 'judged' && violations.length === 0
    && config.minSample != null && denominator >= config.minSample
    && config.minConversionRate != null && rate != null && rate >= config.minConversionRate;

  return {
    delivered: false, accepted: false, price: null, chainClosed: false, enabled, status,
    denominator, conversions: windowUnconfigured ? null : conversions,
    conversionRate: rate, byKind, organicConversions: organic, censored,
    holdoutDenominator, holdoutConversions, holdoutRate, incrementalRate,
    violations, passed, fingerprint,
  };
}

export function assertMembershipConversionUsable(report: MembershipConversionReport): void {
  if (!report.enabled) throw new Error('membership-conversion disabled (default off)');
  if (!report.passed) throw new Error(`membership-conversion not passed: ${report.status} violations=${report.violations.length}`);
}

/** 批量比较:同归因窗才可比,同用户跨报告重复点名。 */
export function compareMembershipConversionReports(
  a: { attributionWindowDays?: number | null; userIds: string[] },
  b: { attributionWindowDays?: number | null; userIds: string[] },
): { comparable: boolean; violations: string[] } {
  const violations: string[] = [];
  if (a.attributionWindowDays == null || b.attributionWindowDays == null || a.attributionWindowDays !== b.attributionWindowDays) violations.push('incomparable:attribution-window');
  const inA = new Set(a.userIds);
  for (const u of b.userIds) if (inA.has(u)) violations.push(`cross-report-duplicate-user:${u}`);
  return { comparable: violations.length === 0, violations };
}
