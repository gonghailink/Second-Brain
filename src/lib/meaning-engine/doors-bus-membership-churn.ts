// 意义引擎总线会员流失片 · 新功能(liudi-new-s6w113-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员流失口径模型,不真收费、不真开通、不真追踪用户、不碰 D1、
//   不部署。流失判定备齐≠已真流失≠已收费≠已送达,金额不出现
//   不计算,price=null。流失只回答「周期内在险样本里多少人真走了、
//   为什么走」,不直接产生任何权益、不触发任何扣款或挽留动作。
// - 与留存/队列/漏斗/旅程/降级片分工:留存管检查点还剩多少,
//   队列管入队窗逐期矩阵,漏斗管逐阶段到达,旅程管单个用户序列,
//   降级管档位下调作业;本片管流失定义本身——降级不冒充流失、
//   暂停不冒充流失、宽限内恢复不算流失、召回不冲抵毛流失。
// - 流失四类登记不自创,分开不混报:voluntary(主动取消,须取消
//   证据)/involuntary(扣款失败类,须失败证据,宽限天数配置注入,
//   宽限内恢复不算流失)/expired(付费到期未续,须到期证据,免费
//   档无到期流失)/dormant(沉睡,末次活跃+沉睡窗配置注入走完且
//   无后续活跃)。计入哪几类由配置登记,报告与配置不对版恒挡。
// - 成因登记逐类对版:voluntary 成因六类、involuntary 成因三类、
//   expired/dormant 成因固定登记;成因与类错配逐件点名。未知成因
//   单列计数不冒充已知,占比超配置上限恒挡。
// - 分母只算在险样本:周期开始时已是会员、或周期内加入且暴露
//   天数达配置下限者进分母;暴露不足单列 censored 不进分母;
//   周期未走完(周期末在未来)判 immature 率恒 null。分母为零率
//   恒 null,不垫数。周期开始前已流失者不进本期分母也不计本期
//   流失,逐件点名防跨期双计。
// - 流失时刻须落在周期窗内[始,末),窗外逐件点名;同用户本期
//   只计首次流失,重复流失事件逐件点名不双计。流失后召回须重新
//   同意证据且在召回窗(配置注入)内:毛流失、召回、净流失三数
//   分开报,召回不冒充从未流失,未配置召回窗净流失恒 null。
// - 降级/暂停单列不计流失:exitType=downgrade/pause 者计入
//   downgradedNotChurned/pausedNotChurned;自报流失却只有降级/
//   暂停证据恒挡。排除四类(测试/内部/已删号/同意撤回)须证据,
//   无证据排除不采信仍进分母;被排除样本不得再有流失事件。
// - 分段按周期始档位报流失率,分段分母和须等于总分母,分母零
//   率恒 null;逐类/逐成因计数和须等于毛流失。流失率上限与最小
//   在险样本配置注入,未注入恒 null 不垫判定,不四舍五入凑过线。
// - 用户 AI 与用户同一权限同一开关,不另开 AI 流失账,
//   actorUserId 须等于样本用户。原文码/IP/设备号不进账,只存
//   证据引用。样本/用户/幂等重复逐件点名防双计。
// - 声明分母/毛流失/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。批量比较须同周期长、同计入类集,不一致
//   逐件点名 incomparable;同用户跨报告重复逐件点名。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 流失四类登记:分开不混报。 */
export const CHURN_KINDS = ['voluntary', 'involuntary', 'expired', 'dormant'] as const;
export type ChurnKind = (typeof CHURN_KINDS)[number];

/** 逐类成因登记:成因与类错配逐件点名。 */
export const CHURN_REASONS: Record<ChurnKind, readonly string[]> = {
  voluntary: ['price', 'no-longer-needed', 'switched-provider', 'quality', 'privacy', 'unknown'],
  involuntary: ['payment-failure', 'payment-method-expired', 'unknown'],
  expired: ['term-ended-no-renew', 'unknown'],
  dormant: ['inactivity-window-elapsed', 'unknown'],
};

/** 退出形态:只有 churn 计流失,降级/暂停单列。 */
export const CHURN_EXIT_TYPES = ['churn', 'downgrade', 'pause', 'none'] as const;
export type ChurnExitType = (typeof CHURN_EXIT_TYPES)[number];

/** 排除成因四类登记:无证据排除不采信。 */
export const CHURN_EXCLUSION_REASONS = [
  'test-account', 'internal-account', 'deleted-account', 'consent-withdrawn',
] as const;
export type ChurnExclusionReason = (typeof CHURN_EXCLUSION_REASONS)[number];

/** 一次流失事件:只记类/成因/时刻/证据引用,不记原文标识不记金额。 */
export interface ChurnEvent {
  kind: ChurnKind;
  reason: string;
  churnedAt: string;
  evidenceRef?: string | null;
  /** involuntary:失败发生时刻,宽限从此起算。 */
  failureAt?: string | null;
  /** involuntary:宽限内恢复时刻;有则不算流失。 */
  recoveredAt?: string | null;
  /** dormant:末次活跃时刻与证据。 */
  lastActiveAt?: string | null;
  lastActiveEvidenceRef?: string | null;
}

/** 一名流失样本:周期始状态定在险,退出形态定计不计流失。 */
export interface MembershipChurnSubject {
  subjectId: string;
  userId: string;
  /** 行为人用户;用户 AI 与用户同一权限,须等于 userId。 */
  actorUserId?: string | null;
  /** 成为会员时刻。 */
  memberSinceAt: string;
  /** 周期始档位(周期内加入者为加入时档位)。 */
  tierAtPeriodStart: MembershipTier;
  exitType: ChurnExitType;
  churnEvents: ChurnEvent[];
  /** 流失后召回:时刻+重新同意证据。 */
  reactivatedAt?: string | null;
  reactivationConsentEvidenceRef?: string | null;
  exclusionReason?: ChurnExclusionReason | null;
  exclusionEvidenceRef?: string | null;
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  idempotencyKey?: string | null;
}

/** 一份流失报告:周期窗与计入类集须与配置对版才可比。 */
export interface MembershipChurnReport {
  reportId: string;
  periodStartAt: string;
  periodEndAt: string;
  countedKinds: ChurnKind[];
  subjects: MembershipChurnSubject[];
  declaredAtRisk?: number | null;
  declaredGrossChurned?: number | null;
  declaredFingerprint?: string | null;
}

export interface ChurnConfig {
  enabled: boolean;
  /** 计入流失的类集(非空子集);报告须对版。 */
  countedKinds: ChurnKind[];
  /** 周期内加入者最小暴露天数;未配置不下结论。 */
  minExposureDays?: number | null;
  /** involuntary 宽限天数;计入 involuntary 时必填且 >0。 */
  involuntaryGraceDays?: number | null;
  /** dormant 沉睡窗天数;计入 dormant 时必填且 >0。 */
  dormantWindowDays?: number | null;
  /** 召回窗天数;未配置净流失恒 null。 */
  winbackWindowDays?: number | null;
  /** 最小在险样本;未配置不下结论。 */
  minAtRisk?: number | null;
  /** 毛流失率上限(0..1);未注入恒 null 不垫判定。 */
  maxGrossChurnRate?: number | null;
  /** 未知成因占比上限(0..1);未注入恒 null 不垫判定。 */
  maxUnknownReasonShare?: number | null;
}

export type ChurnState = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface ChurnVerdict {
  reportId: string;
  state: ChurnState;
  blockers: string[];
  subjects: number;
  excluded: number;
  /** 在险分母(暴露不足者不进)。 */
  atRisk: number;
  /** 暴露不足样本数,单列不进分母。 */
  censored: number;
  grossChurned: number;
  /** 召回数;召回窗未配置恒 null。 */
  reactivated: number | null;
  /** 净流失=毛流失-召回;召回窗未配置恒 null。 */
  netChurned: number | null;
  grossChurnRate: number | null;
  netChurnRate: number | null;
  churnedByKind: Record<ChurnKind, number>;
  churnedByReason: Record<string, number>;
  unknownReasonShare: number | null;
  downgradedNotChurned: number;
  pausedNotChurned: number;
  /** 宽限内恢复未计流失数。 */
  recoveredWithinGrace: number;
  /** 分段(周期始档位)流失;分母零率恒 null。 */
  segmentRates: Record<MembershipTier, { atRisk: number; churned: number; rate: number | null }>;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface ChurnSummary {
  reports: number;
  totalSubjects: number;
  totalAtRisk: number;
  totalGrossChurned: number;
  /** 加权毛流失率(毛流失和/在险和);分母零恒 null。 */
  grossChurnRate: number | null;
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

function validKinds(kinds: ChurnKind[] | null | undefined): kinds is ChurnKind[] {
  return Array.isArray(kinds) && kinds.length > 0
    && kinds.every((k) => CHURN_KINDS.includes(k))
    && new Set(kinds).size === kinds.length;
}

export function judgeMembershipChurn(
  report: MembershipChurnReport,
  nowIso: string,
  config: ChurnConfig,
): ChurnVerdict {
  const blockers: string[] = [];
  const now = parseTime(nowIso);
  if (now === null) throw new Error('invalid now');
  if (!report.reportId) blockers.push('report-id-missing');
  if (report.subjects.length === 0) blockers.push('empty-report');

  const periodStart = parseTime(report.periodStartAt);
  const periodEnd = parseTime(report.periodEndAt);
  if (periodStart === null || periodEnd === null) blockers.push('period-invalid');
  else if (periodEnd <= periodStart) blockers.push('period-end-not-after-start');
  const periodComplete = periodStart !== null && periodEnd !== null
    && periodEnd > periodStart && periodEnd <= now;

  const counted = validKinds(config.countedKinds) ? config.countedKinds : null;
  if (counted === null) blockers.push('counted-kinds-unconfigured-or-invalid');
  else if (!validKinds(report.countedKinds)
    || JSON.stringify([...report.countedKinds].sort()) !== JSON.stringify([...counted].sort())) {
    blockers.push('counted-kinds-mismatch-config');
  }
  const grace = config.involuntaryGraceDays ?? null;
  if (counted?.includes('involuntary')) {
    if (grace === null) blockers.push('involuntary-grace-days-unconfigured');
    else if (!(grace > 0)) blockers.push('involuntary-grace-days-out-of-range');
  }
  const dormantWindow = config.dormantWindowDays ?? null;
  if (counted?.includes('dormant')) {
    if (dormantWindow === null) blockers.push('dormant-window-days-unconfigured');
    else if (!(dormantWindow > 0)) blockers.push('dormant-window-days-out-of-range');
  }
  const winback = config.winbackWindowDays ?? null;
  if (winback === null) blockers.push('winback-window-days-unconfigured');
  else if (!(winback > 0)) blockers.push('winback-window-days-out-of-range');
  const minExposure = config.minExposureDays ?? null;
  if (minExposure === null) blockers.push('min-exposure-days-unconfigured');
  else if (!(minExposure >= 0)) blockers.push('min-exposure-days-out-of-range');

  const seenSubjects = new Set<string>();
  const seenUsers = new Set<string>();
  const seenIdem = new Set<string>();
  let excluded = 0;
  let atRisk = 0;
  let censored = 0;
  let grossChurned = 0;
  let reactivatedCount = 0;
  let downgradedNotChurned = 0;
  let pausedNotChurned = 0;
  let recoveredWithinGrace = 0;
  const churnedByKind = Object.fromEntries(
    CHURN_KINDS.map((k) => [k, 0]),
  ) as Record<ChurnKind, number>;
  const churnedByReason: Record<string, number> = {};
  const segmentRates = Object.fromEntries(MEMBERSHIP_TIERS.map((tier) => [
    tier, { atRisk: 0, churned: 0, rate: null as number | null },
  ])) as ChurnVerdict['segmentRates'];

  for (const s of report.subjects) {
    const tag = s.subjectId || '(no-id)';
    if (!s.subjectId) blockers.push('subject-id-missing');
    else if (seenSubjects.has(s.subjectId)) blockers.push(`duplicate-subject:${tag}`);
    seenSubjects.add(s.subjectId);
    if (!s.userId) blockers.push(`user-missing:${tag}`);
    else if (seenUsers.has(s.userId)) blockers.push(`duplicate-user-in-report:${s.userId}`);
    seenUsers.add(s.userId);
    if (s.actorUserId != null && s.actorUserId !== s.userId) {
      blockers.push(`actor-not-same-user:${tag}`);
    }
    if (s.idempotencyKey) {
      if (seenIdem.has(s.idempotencyKey)) blockers.push(`duplicate-idempotency:${tag}`);
      seenIdem.add(s.idempotencyKey);
    } else blockers.push(`idempotency-missing:${tag}`);
    if (s.rawCode) blockers.push(`raw-code-in-ledger:${tag}`);
    if (s.rawIp) blockers.push(`raw-ip-in-ledger:${tag}`);
    if (s.rawDeviceId) blockers.push(`raw-device-in-ledger:${tag}`);
    if (!MEMBERSHIP_TIERS.includes(s.tierAtPeriodStart)) {
      blockers.push(`tier-at-period-start-unregistered:${tag}`);
    }
    if (!CHURN_EXIT_TYPES.includes(s.exitType)) blockers.push(`exit-type-unregistered:${tag}`);

    const memberSince = parseTime(s.memberSinceAt);
    if (memberSince === null) blockers.push(`member-since-invalid:${tag}`);
    else if (memberSince > now) blockers.push(`member-since-in-future:${tag}`);
    else if (periodEnd !== null && memberSince >= periodEnd) {
      blockers.push(`member-joined-after-period-end:${tag}`);
    }

    let isExcluded = false;
    if (s.exclusionReason != null) {
      if (!CHURN_EXCLUSION_REASONS.includes(s.exclusionReason)) {
        blockers.push(`exclusion-reason-unregistered:${tag}`);
      } else if (!s.exclusionEvidenceRef) {
        blockers.push(`exclusion-evidence-missing:${tag}`);
      } else isExcluded = true;
    }
    if (isExcluded) {
      excluded += 1;
      if (s.churnEvents.length > 0) blockers.push(`excluded-subject-has-churn-events:${tag}`);
      continue;
    }
    if (periodStart === null || periodEnd === null || memberSince === null) continue;

    // 在险判定:周期始已是会员,或周期内加入且暴露达下限。
    const exposureStart = Math.max(memberSince, periodStart);
    const exposureDays = (periodEnd - exposureStart) / DAY_MS;
    const inRisk = memberSince <= periodStart
      || (minExposure !== null && minExposure >= 0 && exposureDays >= minExposure);
    if (!inRisk) { censored += 1; continue; }
    atRisk += 1;
    const seg = MEMBERSHIP_TIERS.includes(s.tierAtPeriodStart)
      ? segmentRates[s.tierAtPeriodStart] : null;
    if (seg) seg.atRisk += 1;

    if (s.exitType === 'downgrade') downgradedNotChurned += 1;
    if (s.exitType === 'pause') pausedNotChurned += 1;
    if (s.exitType !== 'churn' && s.churnEvents.length > 0
      && !s.churnEvents.every((e) => e.kind === 'involuntary' && e.recoveredAt)) {
      blockers.push(`churn-events-without-churn-exit:${tag}`);
    }
    if (s.exitType === 'churn' && s.churnEvents.length === 0) {
      blockers.push(`churn-exit-without-churn-event:${tag}`);
    }

    // 逐事件核验,只计首次成立的计入类流失。
    let countedChurnAt: number | null = null;
    const sorted = [...s.churnEvents].sort(
      (a, b) => (parseTime(a.churnedAt) ?? 0) - (parseTime(b.churnedAt) ?? 0),
    );
    for (const ev of sorted) {
      if (!CHURN_KINDS.includes(ev.kind)) {
        blockers.push(`churn-kind-unregistered:${tag}`);
        continue;
      }
      if (!CHURN_REASONS[ev.kind].includes(ev.reason)) {
        blockers.push(`churn-reason-mismatch-kind:${tag}:${ev.kind}:${ev.reason}`);
      }
      if (!ev.evidenceRef) blockers.push(`churn-evidence-missing:${tag}`);
      const churnedAt = parseTime(ev.churnedAt);
      if (churnedAt === null) { blockers.push(`churned-at-invalid:${tag}`); continue; }
      if (churnedAt > now) blockers.push(`churned-in-future:${tag}`);
      if (churnedAt < memberSince) blockers.push(`churned-before-member-since:${tag}`);
      if (churnedAt < periodStart) blockers.push(`churned-before-period-start:${tag}`);
      if (churnedAt >= periodEnd) blockers.push(`churned-at-or-after-period-end:${tag}`);

      let established = !!ev.evidenceRef && churnedAt >= periodStart && churnedAt < periodEnd;
      if (ev.kind === 'expired' && s.tierAtPeriodStart === 'free') {
        blockers.push(`expired-churn-on-free-tier:${tag}`);
        established = false;
      }
      if (ev.kind === 'involuntary') {
        const failureAt = parseTime(ev.failureAt);
        if (failureAt === null) { blockers.push(`involuntary-failure-at-missing:${tag}`); established = false; }
        else if (grace !== null && grace > 0) {
          if (churnedAt < failureAt + grace * DAY_MS) {
            blockers.push(`involuntary-churned-before-grace-elapsed:${tag}`);
            established = false;
          }
          const recoveredAt = parseTime(ev.recoveredAt);
          if (recoveredAt !== null) {
            if (recoveredAt <= failureAt + grace * DAY_MS) {
              recoveredWithinGrace += 1;
              established = false;
            } else blockers.push(`involuntary-recovered-after-grace-not-reactivation:${tag}`);
          }
        }
      }
      if (ev.kind === 'dormant') {
        const lastActiveAt = parseTime(ev.lastActiveAt);
        if (lastActiveAt === null || !ev.lastActiveEvidenceRef) {
          blockers.push(`dormant-last-active-missing:${tag}`);
          established = false;
        } else if (dormantWindow !== null && dormantWindow > 0
          && churnedAt < lastActiveAt + dormantWindow * DAY_MS) {
          blockers.push(`dormant-churned-before-window-elapsed:${tag}`);
          established = false;
        }
      }
      if (!established || counted === null || !counted.includes(ev.kind)) continue;
      if (s.exitType !== 'churn') continue;
      if (countedChurnAt !== null) {
        blockers.push(`duplicate-churn-event-in-period:${tag}`);
        continue;
      }
      countedChurnAt = churnedAt;
      grossChurned += 1;
      churnedByKind[ev.kind] += 1;
      churnedByReason[ev.reason] = (churnedByReason[ev.reason] ?? 0) + 1;
      if (seg) seg.churned += 1;
    }

    // 召回:须在流失后、召回窗内、带重新同意证据;不冲抵毛流失。
    const reactivatedAt = parseTime(s.reactivatedAt);
    if (s.reactivatedAt != null) {
      if (reactivatedAt === null) blockers.push(`reactivated-at-invalid:${tag}`);
      else if (countedChurnAt === null) blockers.push(`reactivation-without-counted-churn:${tag}`);
      else if (reactivatedAt <= countedChurnAt) blockers.push(`reactivation-not-after-churn:${tag}`);
      else if (!s.reactivationConsentEvidenceRef) {
        blockers.push(`reactivation-consent-missing:${tag}`);
      } else if (winback !== null && winback > 0
        && reactivatedAt > countedChurnAt + winback * DAY_MS) {
        blockers.push(`reactivation-after-winback-window:${tag}`);
      } else if (winback !== null && winback > 0) reactivatedCount += 1;
    }
  }
  for (const tier of MEMBERSHIP_TIERS) {
    const seg = segmentRates[tier];
    seg.rate = rate(seg.churned, seg.atRisk);
  }

  const grossChurnRate = periodComplete ? rate(grossChurned, atRisk) : null;
  const reactivated = winback !== null && winback > 0 ? reactivatedCount : null;
  const netChurned = reactivated === null ? null : grossChurned - reactivated;
  const netChurnRate = periodComplete && netChurned !== null
    ? rate(netChurned, atRisk) : null;
  const unknownReasonShare = rate(churnedByReason.unknown ?? 0, grossChurned);

  const maxRate = config.maxGrossChurnRate ?? null;
  if (maxRate === null) blockers.push('max-gross-churn-rate-unconfigured');
  else if (maxRate < 0 || maxRate > 1) blockers.push('max-gross-churn-rate-out-of-range');
  else if (grossChurnRate === null) blockers.push('gross-churn-rate-undefined');
  else if (grossChurnRate > maxRate) blockers.push('gross-churn-rate-above-max');
  const maxUnknown = config.maxUnknownReasonShare ?? null;
  if (maxUnknown === null) blockers.push('max-unknown-reason-share-unconfigured');
  else if (maxUnknown < 0 || maxUnknown > 1) blockers.push('max-unknown-reason-share-out-of-range');
  else if (unknownReasonShare !== null && unknownReasonShare > maxUnknown) {
    blockers.push('unknown-reason-share-above-max');
  }
  if (report.declaredAtRisk != null && report.declaredAtRisk !== atRisk) {
    blockers.push('declared-at-risk-mismatch');
  }
  if (report.declaredGrossChurned != null && report.declaredGrossChurned !== grossChurned) {
    blockers.push('declared-gross-churned-mismatch');
  }

  const minAtRisk = config.minAtRisk ?? null;
  if (minAtRisk === null) blockers.push('min-at-risk-unconfigured');
  const sampleSufficient = minAtRisk !== null && atRisk >= minAtRisk;

  const unconfigured = (b: string) => b.includes('unconfigured')
    || b === 'gross-churn-rate-undefined';
  const hardBlockers = blockers.filter((b) => !unconfigured(b));
  let state: ChurnState = 'judged';
  if (hardBlockers.length > 0) state = 'invalid';
  else if (!periodComplete) state = 'immature';
  else if (!sampleSufficient) state = 'insufficient-sample';

  const passed = config.enabled && state === 'judged' && blockers.length === 0;
  return {
    reportId: report.reportId,
    state,
    blockers,
    subjects: report.subjects.length,
    excluded,
    atRisk,
    censored,
    grossChurned,
    reactivated,
    netChurned,
    grossChurnRate,
    netChurnRate,
    churnedByKind,
    churnedByReason,
    unknownReasonShare,
    downgradedNotChurned,
    pausedNotChurned,
    recoveredWithinGrace,
    segmentRates,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function fingerprintOf(reports: MembershipChurnReport[]): string {
  const canonical = reports
    .map((r) => [
      r.reportId, r.periodStartAt, r.periodEndAt, [...r.countedKinds].sort().join(','),
      ...r.subjects.map((s) => [
        s.subjectId, s.userId, s.memberSinceAt, s.tierAtPeriodStart, s.exitType,
        s.exclusionReason ?? '',
        ...s.churnEvents.map((e) => `${e.kind}:${e.reason}:${e.churnedAt}`).sort(),
      ].join(':')).sort(),
    ].join('|'))
    .sort()
    .join('\n');
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i += 1) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function summarizeMembershipChurn(
  reports: MembershipChurnReport[],
  nowIso: string,
  config: ChurnConfig,
  declaration?: { declaredTotal?: number | null; declaredFingerprint?: string | null },
): ChurnSummary {
  const verdicts = reports.map((r) => judgeMembershipChurn(r, nowIso, config));
  const totalSubjects = verdicts.reduce((s, v) => s + v.subjects, 0);
  const totalAtRisk = verdicts.reduce((s, v) => s + v.atRisk, 0);
  const totalGrossChurned = verdicts.reduce((s, v) => s + v.grossChurned, 0);

  const userReports = new Map<string, string[]>();
  for (const r of reports) {
    for (const s of r.subjects) {
      const list = userReports.get(s.userId) ?? [];
      list.push(r.reportId);
      userReports.set(s.userId, list);
    }
  }
  const crossDuplicate = [...userReports.values()].some((list) => new Set(list).size > 1);
  const incomparable: string[] = [];
  if (reports.length > 1) {
    const first = reports[0];
    const firstLen = (parseTime(first.periodEndAt) ?? 0) - (parseTime(first.periodStartAt) ?? 0);
    reports.forEach((r) => {
      const len = (parseTime(r.periodEndAt) ?? 0) - (parseTime(r.periodStartAt) ?? 0);
      if (len !== firstLen
        || JSON.stringify([...r.countedKinds].sort())
          !== JSON.stringify([...first.countedKinds].sort())) {
        incomparable.push(r.reportId);
      }
    });
  }

  const fingerprint = fingerprintOf(reports);
  const declarationOk = (declaration?.declaredTotal == null || declaration.declaredTotal === totalSubjects)
    && (declaration?.declaredFingerprint == null || declaration.declaredFingerprint === fingerprint);
  const passed = config.enabled && reports.length > 0 && declarationOk
    && !crossDuplicate && incomparable.length === 0
    && verdicts.every((v) => v.passed);
  return {
    reports: reports.length,
    totalSubjects,
    totalAtRisk,
    totalGrossChurned,
    grossChurnRate: rate(totalGrossChurned, totalAtRisk),
    immatureReports: verdicts.filter((v) => v.state === 'immature').map((v) => v.reportId),
    insufficientReports: verdicts.filter((v) => v.state === 'insufficient-sample').map((v) => v.reportId),
    invalidReports: verdicts.filter((v) => v.state === 'invalid').map((v) => v.reportId),
    incomparableReports: incomparable,
    fingerprint,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertChurnUsable(
  report: MembershipChurnReport,
  nowIso: string,
  config: ChurnConfig,
): ChurnVerdict {
  if (!config.enabled) throw new Error('membership churn disabled');
  const verdict = judgeMembershipChurn(report, nowIso, config);
  if (!verdict.passed) {
    throw new Error(`membership churn not usable: ${verdict.state} ${verdict.blockers.join(',')}`);
  }
  return verdict;
}
