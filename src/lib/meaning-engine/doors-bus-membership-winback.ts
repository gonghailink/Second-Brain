// 意义引擎总线会员召回片 · 新功能(liudi-new-s6w114-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员召回口径模型,不真收费、不真开通、不真触达用户、不碰 D1、
//   不部署。召回判定备齐≠已真召回≠已收费≠已送达,金额不出现
//   不计算,price=null。优惠只记引用不记金额,付费回归须付费档+
//   同意+转化证据三齐,免费回来不冒充付费召回。
// - 与流失/留存/旅程/触点/归因片分工:流失管谁走了为什么走,
//   留存管检查点还剩多少,旅程管单个用户序列,触点管单个触点
//   成立,归因管一次转化分权重;本片管召回活动本身——谁有资格被
//   召回、触达合不合规、回来算不算召回成功、增量是不是活动
//   带来的。没流失的人不进召回分母,自然回来不冒充活动功劳。
// - 资格先行:样本须有流失时刻+流失证据+流失前档位;流失后
//   冷却天数(配置注入)未满不许触达;同意撤回/退订/投诉抑制/
//   已删号四类抑制须证据,被抑制者触达逐件点名恒挡。同意证据
//   缺失不许触达,同意时刻须在触达之前。
// - 触达账:渠道五类登记,逐次触达须时刻+渠道+活动引用+证据;
//   单人触达次数上限与两次触达最小间隔配置注入,未注入不判定
//   合规;超上限/间隔太短逐件点名。原文码/IP/设备号不进账。
// - 回归分开数:paid-return(付费档+同意+转化证据)/free-return
//   (只回免费)/no-return 三类;回归时刻须在末次触达之后、归因
//   窗(配置注入)之内才算活动召回,窗外/无触达回归单列 organic
//   不冲抵活动分母也不算活动成功。归因窗未配置活动召回恒 null。
// - 对照组增量:holdout 样本不许被触达(触达逐件点名),对照组
//   回归率与触达组回归率分开报,增量=触达组-对照组;无对照组
//   或任一组分母为零增量恒 null,不拿总回归冒充增量疗效。
// - 分母只算有资格且已触达者(触达组)与有资格未触达对照者
//   (对照组);未成熟(归因窗未走完)单列 censored 不进分母,
//   活动窗未结束判 immature 率恒 null。最小样本与付费召回率
//   下限配置注入,未注入恒 null 不垫判定,不四舍五入凑过线。
// - 用户 AI 与用户同一权限同一开关,不另开 AI 召回账,
//   actorUserId 须等于样本用户。样本/用户/幂等重复逐件点名。
// - 声明分母/付费召回/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。批量比较须同归因窗、同渠道集,不一致
//   逐件点名 incomparable;同用户跨报告重复逐件点名。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 召回渠道五类登记:渠道外逐件点名。 */
export const WINBACK_CHANNELS = ['email', 'push', 'in-app', 'sms', 'operator'] as const;
export type WinbackChannel = (typeof WINBACK_CHANNELS)[number];

/** 抑制四类登记:被抑制者不许触达。 */
export const WINBACK_SUPPRESSIONS = [
  'consent-withdrawn', 'unsubscribed', 'complaint', 'deleted-account',
] as const;
export type WinbackSuppression = (typeof WINBACK_SUPPRESSIONS)[number];

/** 回归三类:付费/免费分开,没回来不冒充。 */
export const WINBACK_OUTCOMES = ['paid-return', 'free-return', 'no-return'] as const;
export type WinbackOutcome = (typeof WINBACK_OUTCOMES)[number];

/** 一次召回触达:只记渠道/时刻/活动引用/证据,不记原文标识不记金额。 */
export interface WinbackTouch {
  channel: WinbackChannel;
  touchedAt: string;
  campaignRef?: string | null;
  evidenceRef?: string | null;
  /** 优惠引用(只记引用不记金额)。 */
  offerRef?: string | null;
}

/** 一名召回样本:流失事实定资格,分组定分母,回归定结果。 */
export interface MembershipWinbackSubject {
  subjectId: string;
  userId: string;
  actorUserId?: string | null;
  /** 流失时刻与证据;缺一无资格。 */
  churnedAt?: string | null;
  churnEvidenceRef?: string | null;
  tierBeforeChurn: MembershipTier;
  /** 分组:触达组/对照组。 */
  group: 'treatment' | 'holdout';
  suppression?: WinbackSuppression | null;
  suppressionEvidenceRef?: string | null;
  /** 触达同意证据与时刻;须早于首次触达。 */
  consentEvidenceRef?: string | null;
  consentAt?: string | null;
  touches: WinbackTouch[];
  outcome: WinbackOutcome;
  returnedAt?: string | null;
  returnTier?: MembershipTier | null;
  returnConsentEvidenceRef?: string | null;
  conversionEvidenceRef?: string | null;
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  idempotencyKey?: string | null;
}

/** 一份召回报告:活动窗与渠道集须与配置对版才可比。 */
export interface MembershipWinbackReport {
  reportId: string;
  campaignStartAt: string;
  campaignEndAt: string;
  channels: WinbackChannel[];
  subjects: MembershipWinbackSubject[];
  declaredTreatment?: number | null;
  declaredPaidWinback?: number | null;
  declaredFingerprint?: string | null;
}

export interface WinbackConfig {
  enabled: boolean;
  channels: WinbackChannel[];
  /** 流失后冷却天数;未配置不判定资格时点。 */
  cooldownDays?: number | null;
  /** 归因窗天数;未配置活动召回恒 null。 */
  attributionWindowDays?: number | null;
  /** 单人触达次数上限;未配置不判定合规。 */
  maxTouchesPerSubject?: number | null;
  /** 两次触达最小间隔天数;未配置不判定合规。 */
  minTouchGapDays?: number | null;
  /** 最小触达组样本;未配置不下结论。 */
  minTreatment?: number | null;
  /** 付费召回率下限(0..1);未注入恒 null 不垫判定。 */
  minPaidWinbackRate?: number | null;
}

export type WinbackState = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface WinbackVerdict {
  reportId: string;
  state: WinbackState;
  blockers: string[];
  subjects: number;
  ineligible: number;
  suppressed: number;
  /** 触达组分母(有资格已触达且归因窗走完)。 */
  treatment: number;
  /** 对照组分母(有资格未触达且归因窗走完)。 */
  holdout: number;
  censored: number;
  /** 活动付费召回;归因窗未配置恒 null。 */
  paidWinback: number | null;
  freeWinback: number | null;
  /** 自然回归(窗外/无触达),不算活动成功。 */
  organicReturns: number;
  paidWinbackRate: number | null;
  holdoutPaidRate: number | null;
  /** 增量=触达组付费率-对照组付费率;无对照恒 null。 */
  incrementalPaidRate: number | null;
  touchesByChannel: Record<WinbackChannel, number>;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface WinbackSummary {
  reports: number;
  totalTreatment: number;
  totalPaidWinback: number;
  paidWinbackRate: number | null;
  immatureReports: string[];
  insufficientReports: string[];
  invalidReports: string[];
  incomparableReports: string[];
  fingerprint: string;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 86_400_000;

function parseTime(s: string | null | undefined): number | null {
  if (!s) return null;
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
}

function rate(num: number, den: number): number | null {
  return den === 0 ? null : num / den;
}

function validChannels(ch: WinbackChannel[] | null | undefined): ch is WinbackChannel[] {
  return Array.isArray(ch) && ch.length > 0
    && ch.every((c) => WINBACK_CHANNELS.includes(c))
    && new Set(ch).size === ch.length;
}

function fingerprintOf(parts: string[]): string {
  let h = 0x811c9dc5;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function judgeMembershipWinback(
  report: MembershipWinbackReport,
  nowIso: string,
  config: WinbackConfig,
): WinbackVerdict {
  const blockers: string[] = [];
  const now = parseTime(nowIso);
  if (now === null) throw new Error('invalid now');
  if (!report.reportId) blockers.push('report-id-missing');
  if (report.subjects.length === 0) blockers.push('empty-report');
  if (!validChannels(config.channels)) blockers.push('config-channels-invalid');
  if (!validChannels(report.channels)) blockers.push('report-channels-invalid');
  else if (validChannels(config.channels)
    && [...report.channels].sort().join() !== [...config.channels].sort().join()) {
    blockers.push('channels-mismatch-config');
  }
  for (const [name, v] of [
    ['cooldownDays', config.cooldownDays],
    ['attributionWindowDays', config.attributionWindowDays],
    ['maxTouchesPerSubject', config.maxTouchesPerSubject],
    ['minTouchGapDays', config.minTouchGapDays],
    ['minTreatment', config.minTreatment],
  ] as const) {
    if (v != null && (!Number.isFinite(v) || v < 0)) blockers.push(`config-${name}-invalid`);
  }
  if (config.minPaidWinbackRate != null
    && (config.minPaidWinbackRate < 0 || config.minPaidWinbackRate > 1)) {
    blockers.push('config-minPaidWinbackRate-invalid');
  }

  const start = parseTime(report.campaignStartAt);
  const end = parseTime(report.campaignEndAt);
  if (start === null || end === null) blockers.push('campaign-window-invalid');
  else if (end <= start) blockers.push('campaign-end-not-after-start');
  const windowComplete = start !== null && end !== null && end > start && end <= now;

  const seenSubjects = new Set<string>();
  const seenUsers = new Set<string>();
  const seenIdem = new Set<string>();
  let ineligible = 0;
  let suppressed = 0;
  let treatment = 0;
  let holdout = 0;
  let censored = 0;
  let paidWinback = 0;
  let freeWinback = 0;
  let organicReturns = 0;
  let holdoutPaid = 0;
  const touchesByChannel = Object.fromEntries(
    WINBACK_CHANNELS.map((c) => [c, 0]),
  ) as Record<WinbackChannel, number>;

  for (const s of report.subjects) {
    const tag = s.subjectId || '(no-id)';
    if (!s.subjectId) blockers.push('subject-id-missing');
    else if (seenSubjects.has(s.subjectId)) blockers.push(`duplicate-subject:${tag}`);
    seenSubjects.add(s.subjectId);
    if (!s.userId) blockers.push(`user-id-missing:${tag}`);
    else if (seenUsers.has(s.userId)) blockers.push(`duplicate-user:${tag}`);
    seenUsers.add(s.userId);
    if (s.idempotencyKey) {
      if (seenIdem.has(s.idempotencyKey)) blockers.push(`duplicate-idempotency:${tag}`);
      seenIdem.add(s.idempotencyKey);
    }
    if (s.actorUserId != null && s.actorUserId !== s.userId) {
      blockers.push(`actor-not-user:${tag}`);
    }
    if (s.rawCode || s.rawIp || s.rawDeviceId) blockers.push(`raw-identifier:${tag}`);
    if (!MEMBERSHIP_TIERS.includes(s.tierBeforeChurn)) {
      blockers.push(`tier-before-churn-invalid:${tag}`);
    }
    if (s.group !== 'treatment' && s.group !== 'holdout') {
      blockers.push(`group-invalid:${tag}`);
      continue;
    }
    if (!WINBACK_OUTCOMES.includes(s.outcome)) {
      blockers.push(`outcome-invalid:${tag}`);
      continue;
    }

    const churnedAt = parseTime(s.churnedAt);
    const eligible = churnedAt !== null && !!s.churnEvidenceRef;
    if (!eligible) {
      ineligible += 1;
      if (s.touches.length > 0) blockers.push(`touch-without-churn:${tag}`);
      continue;
    }
    if (s.suppression != null) {
      if (!WINBACK_SUPPRESSIONS.includes(s.suppression)) {
        blockers.push(`suppression-invalid:${tag}`);
      } else if (!s.suppressionEvidenceRef) {
        blockers.push(`suppression-without-evidence:${tag}`);
      } else {
        suppressed += 1;
        if (s.touches.length > 0) blockers.push(`touch-suppressed:${tag}`);
        continue;
      }
    }

    // 触达账逐次核验
    const touchTimes: number[] = [];
    for (const t of s.touches) {
      if (!WINBACK_CHANNELS.includes(t.channel)) {
        blockers.push(`touch-channel-invalid:${tag}`);
        continue;
      }
      if (validChannels(config.channels) && !config.channels.includes(t.channel)) {
        blockers.push(`touch-channel-not-registered:${tag}`);
      }
      const at = parseTime(t.touchedAt);
      if (at === null) { blockers.push(`touch-time-invalid:${tag}`); continue; }
      if (at > now) blockers.push(`touch-in-future:${tag}`);
      if (start !== null && end !== null && (at < start || at >= end)) {
        blockers.push(`touch-outside-campaign:${tag}`);
      }
      if (!t.campaignRef || !t.evidenceRef) blockers.push(`touch-evidence-missing:${tag}`);
      if (config.cooldownDays != null && churnedAt !== null
        && at < churnedAt + config.cooldownDays * DAY_MS) {
        blockers.push(`touch-before-cooldown:${tag}`);
      }
      touchTimes.push(at);
      touchesByChannel[t.channel] += 1;
    }
    touchTimes.sort((a, b) => a - b);
    if (config.maxTouchesPerSubject != null
      && s.touches.length > config.maxTouchesPerSubject) {
      blockers.push(`touch-frequency-exceeded:${tag}`);
    }
    if (config.minTouchGapDays != null) {
      for (let i = 1; i < touchTimes.length; i++) {
        if (touchTimes[i] - touchTimes[i - 1] < config.minTouchGapDays * DAY_MS) {
          blockers.push(`touch-gap-too-short:${tag}`);
          break;
        }
      }
    }
    if (s.group === 'holdout' && s.touches.length > 0) {
      blockers.push(`holdout-touched:${tag}`);
    }
    if (s.touches.length > 0) {
      const consentAt = parseTime(s.consentAt);
      if (!s.consentEvidenceRef || consentAt === null) {
        blockers.push(`touch-without-consent:${tag}`);
      } else if (touchTimes.length > 0 && consentAt > touchTimes[0]) {
        blockers.push(`consent-after-touch:${tag}`);
      }
    }

    // 回归核验:付费三齐,免费不冒充
    const returnedAt = parseTime(s.returnedAt);
    let paidReturn = false;
    let freeReturn = false;
    if (s.outcome === 'paid-return') {
      if (returnedAt === null) blockers.push(`paid-return-time-missing:${tag}`);
      if (!s.returnTier || s.returnTier === 'free'
        || !MEMBERSHIP_TIERS.includes(s.returnTier)) {
        blockers.push(`paid-return-free-tier:${tag}`);
      }
      if (!s.returnConsentEvidenceRef) blockers.push(`paid-return-consent-missing:${tag}`);
      if (!s.conversionEvidenceRef) blockers.push(`paid-return-conversion-missing:${tag}`);
      paidReturn = returnedAt !== null && !!s.returnTier && s.returnTier !== 'free'
        && !!s.returnConsentEvidenceRef && !!s.conversionEvidenceRef;
    } else if (s.outcome === 'free-return') {
      if (returnedAt === null) blockers.push(`free-return-time-missing:${tag}`);
      freeReturn = returnedAt !== null;
    } else if (returnedAt !== null) {
      blockers.push(`no-return-with-return-time:${tag}`);
    }
    if (returnedAt !== null && churnedAt !== null && returnedAt <= churnedAt) {
      blockers.push(`return-before-churn:${tag}`);
    }

    // 分母与归因:归因窗未走完 censored
    const lastTouch = touchTimes.length > 0 ? touchTimes[touchTimes.length - 1] : null;
    const anchor = s.group === 'treatment' ? lastTouch : (start ?? churnedAt);
    if (config.attributionWindowDays != null && anchor !== null
      && anchor + config.attributionWindowDays * DAY_MS > now
      && s.outcome === 'no-return') {
      censored += 1;
      continue;
    }
    if (s.group === 'treatment') {
      if (s.touches.length === 0) {
        // 有资格未触达不进触达组分母;回归算自然
        if (paidReturn || freeReturn) organicReturns += 1;
        continue;
      }
      treatment += 1;
      if (paidReturn || freeReturn) {
        const inWindow = config.attributionWindowDays != null && lastTouch !== null
          && returnedAt !== null && returnedAt > lastTouch
          && returnedAt <= lastTouch + config.attributionWindowDays * DAY_MS;
        if (inWindow) {
          if (paidReturn) paidWinback += 1; else freeWinback += 1;
        } else {
          organicReturns += 1;
        }
      }
    } else {
      holdout += 1;
      if (paidReturn) holdoutPaid += 1;
    }
  }

  const paidRate = rate(paidWinback, treatment);
  const holdoutRate = rate(holdoutPaid, holdout);
  const incremental = paidRate !== null && holdoutRate !== null
    ? paidRate - holdoutRate : null;

  if (report.declaredTreatment != null && report.declaredTreatment !== treatment) {
    blockers.push('declared-treatment-mismatch');
  }
  if (report.declaredPaidWinback != null
    && config.attributionWindowDays != null
    && report.declaredPaidWinback !== paidWinback) {
    blockers.push('declared-paid-winback-mismatch');
  }
  const fingerprint = fingerprintOf([
    report.reportId, String(treatment), String(holdout),
    String(paidWinback), String(freeWinback), String(organicReturns),
  ]);
  if (report.declaredFingerprint != null && report.declaredFingerprint !== fingerprint) {
    blockers.push('declared-fingerprint-mismatch');
  }

  let state: WinbackState = 'judged';
  if (blockers.length > 0) state = 'invalid';
  else if (!windowComplete) state = 'immature';
  else if (config.minTreatment != null && treatment < config.minTreatment) {
    state = 'insufficient-sample';
  }

  const passed = config.enabled && state === 'judged'
    && config.attributionWindowDays != null
    && config.cooldownDays != null
    && config.maxTouchesPerSubject != null
    && config.minTouchGapDays != null
    && config.minTreatment != null
    && config.minPaidWinbackRate != null
    && paidRate !== null && paidRate >= config.minPaidWinbackRate;

  return {
    reportId: report.reportId,
    state,
    blockers,
    subjects: report.subjects.length,
    ineligible,
    suppressed,
    treatment,
    holdout,
    censored,
    paidWinback: config.attributionWindowDays == null ? null : paidWinback,
    freeWinback: config.attributionWindowDays == null ? null : freeWinback,
    organicReturns,
    paidWinbackRate: config.attributionWindowDays == null ? null : paidRate,
    holdoutPaidRate: holdoutRate,
    incrementalPaidRate: config.attributionWindowDays == null ? null : incremental,
    touchesByChannel,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function summarizeMembershipWinback(
  reports: MembershipWinbackReport[],
  nowIso: string,
  config: WinbackConfig,
): WinbackSummary {
  const verdicts = reports.map((r) => judgeMembershipWinback(r, nowIso, config));
  const totalTreatment = verdicts.reduce((a, v) => a + v.treatment, 0);
  const totalPaid = verdicts.reduce((a, v) => a + (v.paidWinback ?? 0), 0);
  const seenUsers = new Map<string, string>();
  const incomparable: string[] = [];
  for (const r of reports) {
    if (validChannels(config.channels)
      && [...r.channels].sort().join() !== [...config.channels].sort().join()) {
      incomparable.push(r.reportId);
    }
    for (const s of r.subjects) {
      const prev = seenUsers.get(s.userId);
      if (prev && prev !== r.reportId) incomparable.push(r.reportId);
      seenUsers.set(s.userId, r.reportId);
    }
  }
  const fingerprint = fingerprintOf(
    verdicts.map((v) => `${v.reportId}:${v.treatment}:${v.paidWinback ?? 'null'}`),
  );
  return {
    reports: reports.length,
    totalTreatment,
    totalPaidWinback: totalPaid,
    paidWinbackRate: config.attributionWindowDays == null
      ? null : rate(totalPaid, totalTreatment),
    immatureReports: verdicts.filter((v) => v.state === 'immature').map((v) => v.reportId),
    insufficientReports: verdicts
      .filter((v) => v.state === 'insufficient-sample').map((v) => v.reportId),
    invalidReports: verdicts.filter((v) => v.state === 'invalid').map((v) => v.reportId),
    incomparableReports: [...new Set(incomparable)],
    fingerprint,
    passed: config.enabled && reports.length > 0
      && verdicts.every((v) => v.passed) && incomparable.length === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertWinbackUsable(verdict: WinbackVerdict): void {
  if (!verdict.passed) {
    throw new Error(`winback not usable: ${verdict.state} ${verdict.blockers.join(',')}`);
  }
}
