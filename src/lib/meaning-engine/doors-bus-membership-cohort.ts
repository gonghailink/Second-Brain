// 意义引擎总线会员队列片 · 新功能(liudi-new-s6w111-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员队列 cohort 口径模型,不真收费、不真开通、不真追踪用户、
//   不碰 D1、不部署。队列判定备齐≠已真留存≠已收费≠已送达,
//   金额不出现不计算,price=null。队列只回答「同一入队窗的一批
//   用户,第 N 期还剩多少活跃/付费/续费,队列与队列能不能比」,
//   不直接产生任何权益。
// - 与漏斗/旅程/触点片分工:漏斗管一个队列逐阶段到达与转化,
//   旅程管单个用户跨阶段序列,触点管单个触点成立与否;本片管
//   队列本身成立与否与逐期留存矩阵——队列窗划错、用户重复入队、
//   期未走完就报留存,后面所有数字都不可信。
// - 入队窗三类登记不自创:day/week/month,窗长天数配置注入
//   (week=7、month 按配置 28..31,未配置不判定);成员入队时刻
//   必须落在 [窗起,窗起+窗长) 内,窗外入队逐件点名——把下月
//   用户塞进本月队列凑留存恒挡。队列窗起不得在未来。
// - 同一用户只入一个队列(first-seen):批量判定时同用户出现在
//   两个队列逐件点名防双计;同队列内重复同样点名。用户 AI 与
//   用户同一权限同一开关,不另开 AI 队列,actorUserId 须等于
//   成员用户。
// - 留存三定义分开不混报:active(有活动证据)/paid(付费档在
//   期)/renewed(期内续费证据);逐期逐定义计数,分母恒为队列
//   规模,率分母零恒 null。付费留存成员须付费档+同意证据,
//   免费档冒充付费留存恒挡;续费留存须续费证据,无证据不计。
// - 期完整性(censoring):第 N 期须整期走完(窗起+(N+1)*期长
//   <= now)才许报该期留存;未走完的期明标 censored、计数与率
//   恒 null 不垫——半期的留存不冒充整期结论。期长天数配置
//   注入,未配置不下结论(fail-closed)。
// - 逐期活动账:成员逐期记录 period 从 0 起连续不跳期,活动
//   时刻必须落在该期内、不得在未来、不得早于入队;同成员同期
//   重复逐件点名;原文码/IP/设备号不进账,只存证据引用。
// - 队列间可比性:批量比较须同窗类、同窗长、同留存定义集,
//   不一致逐队列点名 incomparable,不拿日队列比月队列。
// - 样本与成熟门:最小队列样本与最少完整期数配置注入,未配置
//   不下结论;样本不足判 insufficient-sample,完整期不足判
//   immature,率照报但 passed 恒 false。
// - 留存门槛配置注入:末完整期 active 留存率下限未注入恒 null
//   不垫判定;注入后未达逐件点名,不四舍五入凑过线。
// - 声明规模/逐期留存数/指纹重算全等,空批恒不通过。指纹
//   FNV-1a 轻哈希,不冒充签名。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 入队窗三类登记:窗外不自创。 */
export const COHORT_WINDOW_KINDS = ['day', 'week', 'month'] as const;
export type CohortWindowKind = (typeof COHORT_WINDOW_KINDS)[number];

/** 留存三定义登记:分开不混报。 */
export const COHORT_RETENTION_KINDS = ['active', 'paid', 'renewed'] as const;
export type CohortRetentionKind = (typeof COHORT_RETENTION_KINDS)[number];

/** 成员某一期的留存记录:只记定义/档位/证据引用,不记原文标识不记金额。 */
export interface CohortPeriodRecord {
  /** 期号,从 0 起连续。 */
  period: number;
  kinds: CohortRetentionKind[];
  /** 该期活动时刻;必须落在该期内。 */
  observedAt: string;
  tier?: MembershipTier | null;
  evidenceRef?: string | null;
  consentEvidenceRef?: string | null;
  renewalEvidenceRef?: string | null;
}

/** 一名队列成员:入队时刻定队列归属,逐期记录定留存。 */
export interface MembershipCohortMember {
  memberId: string;
  userId: string;
  /** 行为人用户;用户 AI 与用户同一权限,须等于 userId。 */
  actorUserId?: string | null;
  enteredAt: string;
  periods: CohortPeriodRecord[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  idempotencyKey?: string | null;
}

/** 一个队列:同一入队窗的一批用户。 */
export interface MembershipCohort {
  cohortId: string;
  windowKind: CohortWindowKind;
  windowStartAt: string;
  members: MembershipCohortMember[];
  declaredSize?: number | null;
  /** 声明逐期 active 留存数;与重算不一致逐期点名。 */
  declaredActiveByPeriod?: Record<number, number> | null;
  declaredFingerprint?: string | null;
}

export interface CohortConfig {
  enabled: boolean;
  /** 期长天数;未配置不下结论。 */
  periodDays?: number | null;
  /** month 窗长天数(28..31);windowKind=month 时必填。 */
  monthWindowDays?: number | null;
  /** 最小队列样本;未配置不下结论。 */
  minCohortSize?: number | null;
  /** 最少完整期数;未配置不下结论。 */
  minCompletePeriods?: number | null;
  /** 末完整期 active 留存率下限(0..1);未注入恒 null 不垫判定。 */
  minLastPeriodActiveRetention?: number | null;
}

export type CohortState = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface CohortPeriodVerdict {
  period: number;
  /** 整期走完才 complete;未走完 censored,计数与率恒 null。 */
  complete: boolean;
  counts: Record<CohortRetentionKind, number | null>;
  rates: Record<CohortRetentionKind, number | null>;
}

export interface CohortVerdict {
  cohortId: string;
  state: CohortState;
  blockers: string[];
  size: number;
  windowDays: number | null;
  completePeriods: number;
  periods: CohortPeriodVerdict[];
  /** 末完整期 active 留存率;无完整期恒 null。 */
  lastCompleteActiveRate: number | null;
  sampleSufficient: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface CohortSummary {
  cohorts: number;
  totalMembers: number;
  /** 逐期 active 留存率(仅完整期参与,分母为参与队列规模和)。 */
  activeRateByPeriod: Record<number, number | null>;
  immatureCohorts: string[];
  insufficientCohorts: string[];
  invalidCohorts: string[];
  incomparableCohorts: string[];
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

function windowDaysOf(cohort: MembershipCohort, config: CohortConfig, blockers: string[]): number | null {
  if (!COHORT_WINDOW_KINDS.includes(cohort.windowKind)) {
    blockers.push('window-kind-unregistered');
    return null;
  }
  if (cohort.windowKind === 'day') return 1;
  if (cohort.windowKind === 'week') return 7;
  const m = config.monthWindowDays ?? null;
  if (m === null) { blockers.push('month-window-days-unconfigured'); return null; }
  if (!Number.isInteger(m) || m < 28 || m > 31) { blockers.push('month-window-days-out-of-range'); return null; }
  return m;
}

export function judgeMembershipCohort(
  cohort: MembershipCohort,
  nowIso: string,
  config: CohortConfig,
): CohortVerdict {
  const blockers: string[] = [];
  const now = parseTime(nowIso);
  if (now === null) throw new Error('invalid now');
  if (!cohort.cohortId) blockers.push('cohort-id-missing');
  if (cohort.members.length === 0) blockers.push('empty-cohort');
  const windowStart = parseTime(cohort.windowStartAt);
  if (windowStart === null) blockers.push('window-start-invalid');
  else if (windowStart > now) blockers.push('window-start-in-future');
  const windowDays = windowDaysOf(cohort, config, blockers);

  const periodDays = config.periodDays ?? null;
  if (periodDays === null) blockers.push('period-days-unconfigured');
  else if (!(periodDays > 0)) blockers.push('period-days-out-of-range');
  const periodMs = periodDays !== null && periodDays > 0 ? periodDays * DAY_MS : null;

  const seenMembers = new Set<string>();
  const seenUsers = new Set<string>();
  const seenIdem = new Set<string>();
  // period -> kind -> member count
  const counts = new Map<number, Record<CohortRetentionKind, number>>();
  let maxPeriod = -1;

  for (const m of cohort.members) {
    const tag = m.memberId || '(no-id)';
    if (!m.memberId) blockers.push('member-id-missing');
    else if (seenMembers.has(m.memberId)) blockers.push(`duplicate-member:${tag}`);
    seenMembers.add(m.memberId);
    if (!m.userId) blockers.push(`user-missing:${tag}`);
    else if (seenUsers.has(m.userId)) blockers.push(`duplicate-user-in-cohort:${m.userId}`);
    seenUsers.add(m.userId);
    if (m.actorUserId != null && m.actorUserId !== m.userId) {
      blockers.push(`actor-not-same-user:${tag}`);
    }
    if (m.idempotencyKey) {
      if (seenIdem.has(m.idempotencyKey)) blockers.push(`duplicate-idempotency:${tag}`);
      seenIdem.add(m.idempotencyKey);
    } else blockers.push(`idempotency-missing:${tag}`);
    if (m.rawCode) blockers.push(`raw-code-in-ledger:${tag}`);
    if (m.rawIp) blockers.push(`raw-ip-in-ledger:${tag}`);
    if (m.rawDeviceId) blockers.push(`raw-device-in-ledger:${tag}`);

    const entered = parseTime(m.enteredAt);
    if (entered === null) blockers.push(`entered-at-invalid:${tag}`);
    else {
      if (entered > now) blockers.push(`entered-in-future:${tag}`);
      if (windowStart !== null && windowDays !== null) {
        if (entered < windowStart || entered >= windowStart + windowDays * DAY_MS) {
          blockers.push(`entered-outside-window:${tag}`);
        }
      }
    }

    const seenPeriods = new Set<number>();
    const sorted = [...m.periods].sort((a, b) => a.period - b.period);
    sorted.forEach((p, i) => {
      const ptag = `${tag}:p${p.period}`;
      if (!Number.isInteger(p.period) || p.period < 0) { blockers.push(`period-invalid:${ptag}`); return; }
      if (seenPeriods.has(p.period)) blockers.push(`duplicate-period:${ptag}`);
      seenPeriods.add(p.period);
      if (p.period !== i) blockers.push(`period-not-consecutive:${ptag}`);
      if (p.kinds.length === 0) blockers.push(`retention-kinds-empty:${ptag}`);
      for (const k of p.kinds) {
        if (!COHORT_RETENTION_KINDS.includes(k)) blockers.push(`retention-kind-unregistered:${ptag}`);
      }
      if (new Set(p.kinds).size !== p.kinds.length) blockers.push(`retention-kind-duplicate:${ptag}`);
      if (p.tier != null && !MEMBERSHIP_TIERS.includes(p.tier)) blockers.push(`tier-unregistered:${ptag}`);
      if (!p.evidenceRef) blockers.push(`evidence-missing:${ptag}`);
      if (p.kinds.includes('paid')) {
        if (!p.tier || p.tier === 'free') blockers.push(`paid-retention-tier-must-be-paid:${ptag}`);
        if (!p.consentEvidenceRef) blockers.push(`paid-retention-consent-missing:${ptag}`);
      }
      if (p.kinds.includes('renewed') && !p.renewalEvidenceRef) {
        blockers.push(`renewed-retention-evidence-missing:${ptag}`);
      }
      const observed = parseTime(p.observedAt);
      if (observed === null) blockers.push(`observed-at-invalid:${ptag}`);
      else {
        if (observed > now) blockers.push(`observed-in-future:${ptag}`);
        if (entered !== null && observed < entered) blockers.push(`observed-before-entered:${ptag}`);
        if (windowStart !== null && periodMs !== null) {
          const periodStart = windowStart + p.period * periodMs;
          if (observed < periodStart || observed >= periodStart + periodMs) {
            blockers.push(`observed-outside-period:${ptag}`);
          }
        }
      }
      maxPeriod = Math.max(maxPeriod, p.period);
      if (!counts.has(p.period)) counts.set(p.period, { active: 0, paid: 0, renewed: 0 });
      const c = counts.get(p.period)!;
      for (const k of COHORT_RETENTION_KINDS) if (p.kinds.includes(k)) c[k] += 1;
    });
  }

  if (cohort.declaredSize != null && cohort.declaredSize !== cohort.members.length) {
    blockers.push('declared-size-mismatch');
  }

  // 期完整性:整期走完才报数,未走完 censored 恒 null。
  const periods: CohortPeriodVerdict[] = [];
  let completePeriods = 0;
  for (let period = 0; period <= maxPeriod; period += 1) {
    const complete = windowStart !== null && periodMs !== null
      && windowStart + (period + 1) * periodMs <= now;
    if (complete) completePeriods += 1;
    const c = counts.get(period) ?? { active: 0, paid: 0, renewed: 0 };
    const size = cohort.members.length;
    periods.push({
      period,
      complete,
      counts: complete ? { ...c } : { active: null, paid: null, renewed: null },
      rates: complete
        ? { active: rate(c.active, size), paid: rate(c.paid, size), renewed: rate(c.renewed, size) }
        : { active: null, paid: null, renewed: null },
    });
    const declared = cohort.declaredActiveByPeriod?.[period];
    if (declared != null) {
      if (!complete) blockers.push(`declared-censored-period:${period}`);
      else if (declared !== c.active) blockers.push(`declared-active-mismatch:p${period}`);
    }
  }

  const lastComplete = [...periods].reverse().find((p) => p.complete);
  const lastCompleteActiveRate = lastComplete ? lastComplete.rates.active : null;

  const minSize = config.minCohortSize ?? null;
  if (minSize === null) blockers.push('min-cohort-size-unconfigured');
  const sampleSufficient = minSize !== null && cohort.members.length >= minSize;
  const minComplete = config.minCompletePeriods ?? null;
  if (minComplete === null) blockers.push('min-complete-periods-unconfigured');
  const mature = minComplete !== null && completePeriods >= minComplete;

  const threshold = config.minLastPeriodActiveRetention ?? null;
  if (threshold === null) blockers.push('retention-threshold-unconfigured');
  else if (threshold < 0 || threshold > 1) blockers.push('retention-threshold-out-of-range');
  else if (lastCompleteActiveRate === null) blockers.push('retention-rate-undefined');
  else if (lastCompleteActiveRate < threshold) blockers.push('retention-below-threshold');

  const unconfigured = new Set([
    'period-days-unconfigured', 'month-window-days-unconfigured',
    'min-cohort-size-unconfigured', 'min-complete-periods-unconfigured',
    'retention-threshold-unconfigured',
  ]);
  const hardBlockers = blockers.filter((b) => !unconfigured.has(b));
  let state: CohortState = 'judged';
  if (hardBlockers.length > 0) state = 'invalid';
  else if (!sampleSufficient) state = 'insufficient-sample';
  else if (!mature) state = 'immature';

  const passed = config.enabled && state === 'judged' && blockers.length === 0;
  return {
    cohortId: cohort.cohortId,
    state,
    blockers,
    size: cohort.members.length,
    windowDays,
    completePeriods,
    periods,
    lastCompleteActiveRate,
    sampleSufficient,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function fingerprintOf(cohorts: MembershipCohort[]): string {
  const canonical = cohorts
    .map((c) => [
      c.cohortId, c.windowKind, c.windowStartAt,
      ...c.members.map((m) => [
        m.memberId, m.userId,
        ...m.periods.map((p) => `${p.period}:${[...p.kinds].sort().join('+')}`).sort(),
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

export function summarizeMembershipCohorts(
  cohorts: MembershipCohort[],
  nowIso: string,
  config: CohortConfig,
  declaration?: { declaredTotal?: number | null; declaredFingerprint?: string | null },
): CohortSummary {
  const verdicts = cohorts.map((c) => judgeMembershipCohort(c, nowIso, config));
  const totalMembers = verdicts.reduce((s, v) => s + v.size, 0);

  // 同一用户只入一个队列 + 队列间可比性(同窗类同窗长)。
  const userCohorts = new Map<string, string[]>();
  for (const c of cohorts) {
    for (const m of c.members) {
      const list = userCohorts.get(m.userId) ?? [];
      list.push(c.cohortId);
      userCohorts.set(m.userId, list);
    }
  }
  const crossDuplicate = [...userCohorts.values()].some((list) => new Set(list).size > 1);
  const incomparable: string[] = [];
  if (cohorts.length > 1) {
    const first = cohorts[0];
    const firstDays = verdicts[0].windowDays;
    cohorts.forEach((c, i) => {
      if (c.windowKind !== first.windowKind || verdicts[i].windowDays !== firstDays) {
        incomparable.push(c.cohortId);
      }
    });
  }

  // 逐期 active 率:仅完整期参与,分母为参与队列规模和。
  const activeRateByPeriod: Record<number, number | null> = {};
  const maxPeriod = Math.max(-1, ...verdicts.flatMap((v) => v.periods.map((p) => p.period)));
  for (let period = 0; period <= maxPeriod; period += 1) {
    let num = 0;
    let den = 0;
    for (const v of verdicts) {
      const p = v.periods.find((x) => x.period === period);
      if (p && p.complete && p.counts.active !== null) { num += p.counts.active; den += v.size; }
    }
    activeRateByPeriod[period] = rate(num, den);
  }

  const fingerprint = fingerprintOf(cohorts);
  const declarationOk = (declaration?.declaredTotal == null || declaration.declaredTotal === totalMembers)
    && (declaration?.declaredFingerprint == null || declaration.declaredFingerprint === fingerprint);
  const passed = config.enabled && cohorts.length > 0 && declarationOk
    && !crossDuplicate && incomparable.length === 0
    && verdicts.every((v) => v.passed);
  return {
    cohorts: cohorts.length,
    totalMembers,
    activeRateByPeriod,
    immatureCohorts: verdicts.filter((v) => v.state === 'immature').map((v) => v.cohortId),
    insufficientCohorts: verdicts.filter((v) => v.state === 'insufficient-sample').map((v) => v.cohortId),
    invalidCohorts: verdicts.filter((v) => v.state === 'invalid').map((v) => v.cohortId),
    incomparableCohorts: incomparable,
    fingerprint,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertCohortUsable(
  cohort: MembershipCohort,
  nowIso: string,
  config: CohortConfig,
): CohortVerdict {
  if (!config.enabled) throw new Error('membership cohort disabled');
  const verdict = judgeMembershipCohort(cohort, nowIso, config);
  if (!verdict.passed) {
    throw new Error(`membership cohort not usable: ${verdict.state} ${verdict.blockers.join(',')}`);
  }
  return verdict;
}
