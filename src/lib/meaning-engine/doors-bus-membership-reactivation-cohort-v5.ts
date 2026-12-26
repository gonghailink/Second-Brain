// 意义引擎总线会员再激活队列五版片 · 新功能(liudi-new-s6w161-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员再激活队列 reactivation-cohort 口径模型,不真收费、不真
//   开通、不真触达/再激活任何会员、不真追踪用户、不碰 D1、不
//   部署。金额不出现不计算,price=null;档位只作标签,档位价/数值
//   不写死,灵活配置在会员系统。用户 AI 与用户同一用户同一开关,
//   不另设口径。
// - 与再激活/恢复队列/召回/流失队列片分工:再激活片管单个沉睡
//   会员资格、触发与持续活跃;恢复队列管已暂停会员逐期首次恢复;
//   召回管触达活动本身;流失队列管累计真走;本片管沉睡会员多
//   队列逐期首次再激活曲线本身——按队列年龄对齐比较逐期再激活
//   率、累计再激活率、首期率、何时累计过半、哪期再激活最强,并
//   单列复沉睡与自发回来分账。判定备齐≠已真再激活≠已收费≠已
//   送达,不产生权益、不触发扣款;复沉睡不冲抵本片毛曲线,已再
//   激活者复沉睡后再回来不重复进首次再激活分子;自发回来不算
//   活动功劳,单列不混报。
// - 队列身份三对齐:档位(tier)、计费窗类(month/quarter/year)与
//   沉睡时长带(dormancyBand 标签)都相同才可比,异档/异窗/异沉睡
//   带恒判 incomparable 点名排除,不拿浅沉睡队列比深沉睡队列、
//   不拿老队列第 8 期比新队列第 1 期。合并混口径照报但点名
//   mixed-cohorts,不冒充同口径合并结论(passed 恒 false)。
// - 逐期登记在睡、再激活、复沉睡与自发回来:每期 eligible=期初
//   仍沉睡且尚未首次再激活人数,reactivated=本期首次有意义动作
//   再激活人数(只打开/只登录不算,口径同再激活片),redormant=
//   本期再激活后复沉睡人数,selfReturned=本期再激活中自发回来
//   人数(须为 reactivated 子集);恒 0<=reactivated<=eligible<=
//   size,0<=selfReturned<=reactivated;首期 eligible 不得超队列
//   规模,其后 eligible 不得超上期 eligible-reactivated(已再激
//   活者不再在睡在险,删号/抑制只会让在险更少,凭空变多逐期点
//   名)。复沉睡不得超期初已再激活未复睡人数+本期新再激活,当
//   前仍沉睡=size-累计再激活逐期对账。逐期再激活率=
//   reactivated/eligible,eligible 为零恒 null 不垫;逐期复沉睡
//   率=redormant/(期初已再激活未复睡+本期再激活),分母为零恒
//   null;自发占比=selfReturned/reactivated,reactivated 为零恒
//   null,活动再激活=reactivated-selfReturned 如实报。声明逐期
//   率/累计率与重算对版。
// - 累计再激活率=累计首次再激活人数/size,逐期单调不减,累计超
//   规模逐期点名;censored 期逐期率/累计率/复沉睡率/自发占比恒
//   null,不拿半期冒充整期。完整期前缀:period 从 0 连续不跳期;
//   complete 必须构成前缀,一旦某期未走完(censored),其后不得
//   再报 complete。
// - 首期再激活率=第 0 期再激活率单列;过半年龄=首个完整期累计
//   再激活率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推;
//   最强再激活期=完整期再激活率最大者,并列取最早并点名并列期
//   数,无完整期恒 null。末完整期累计再激活/累计复沉睡/累计自发
//   回来/当前仍沉睡如实报,复沉睡与自发只分账露出不冲抵毛累计。
// - 合并曲线按年龄加权:同年龄完整队列 reactivated 合计/eligible
//   合计得合并逐期率,合并累计率=合并累计再激活人数/参与队列规
//   模合计,合并复沉睡率=redormant 合计/(期初已再激活未复睡合
//   计+reactivated 合计),合并自发占比=selfReturned 合计/
//   reactivated 合计,不拿各队列率简单平均冒充;该年龄无完整队
//   列或分母为零合并率恒 null,参与数如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整
//   且与首队列同档同窗同沉睡带的队列,未完整/异档/异窗/异沉睡
//   带逐件点名排除;累计再激活率高者名次靠前,并列同名次;极差
//   =max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不
//   下结论;样本不足 insufficient-sample,完整期不足 immature,
//   曲线照报但 passed 恒 false。末完整期累计再激活率下限配置注
//   入,未注入恒 null 不垫判定,跌破点名,不四舍五入凑过线。
// - 声明合并累计率/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。原文码/IP/设备号/金额不进账。
// - 三版补:客群段五对齐、替代再激活(降级/暂停回来)分账、复沉睡
//   风险分布(中位/波动/零再激活连串/集中度/净活跃占比)、新门槛;
//   未报恒 null 不猜,门槛未注入不垫判定,替代回来不冒充原档再激活。
// - 四版补:深度再激活分账(deepReactivated 为 reactivated 子集,
//   只打开/只登录的浅回来不冒充深度回来,未报恒 null 不猜,覆盖率
//   如实报,合并深度占比按已报完整期加权);深度占比下限门槛注入
//   才判定,未注入不垫;深度分账不冲抵毛曲线、不冒充持续活跃。
// - 五版补:入会时长带 tenureBand 六对齐(异时长带 incomparable-
//   tenure-band 排除、合并混口径点名,缺时长带判 invalid);待再激活
//   存量 pendingReturn 分账(已预约/已承诺待生效,仍沉睡不算已再激
//   活也不算已挽回,恒不超期末仍沉睡,未报恒 null 不猜,末期占比
//   上限注入才判定);再激活率分布补充(四分位距 IQR 线性插值、累计
//   风险=完整期再激活率之和、再激活率斜率最小二乘,有效率不足恒
//   null,IQR/斜率绝对值上限注入才判定,超限点名不判 invalid)。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const REACTIVATION_COHORT_V5_WINDOW_KINDS = ['month', 'quarter', 'year'] as const;
export type ReactivationCohortV5WindowKind = (typeof REACTIVATION_COHORT_V5_WINDOW_KINDS)[number];

export interface ReactivationCohortV5Period {
  period: number;
  /** 期初仍沉睡且尚未首次再激活人数。 */
  eligible: number;
  /** 本期首次有意义动作再激活人数。 */
  reactivated: number;
  /** 本期再激活后复沉睡人数,只分账不冲抵毛曲线。 */
  redormant: number;
  /** 本期再激活中自发回来人数,须为 reactivated 子集,不算活动功劳。 */
  selfReturned: number;
  /** 本期再激活中持续活跃人数,须为 reactivated 子集;未报恒 null 不猜。 */
  sustained?: number | null;
  /** 挽回尝试/成功,两件齐才算成功率;成功不超尝试,不冲抵毛曲线。 */
  winbackAttempted?: number | null;
  winbackSucceeded?: number | null;
  /** 替代再激活:降级/暂停回来,两件齐且和不超 reactivated;未报恒 null。 */
  downgradedBack?: number | null;
  pausedBack?: number | null;
  /** 深度再激活人数,须为 reactivated 子集;未报恒 null 不猜。 */
  deepReactivated?: number | null;
  /** 待再激活存量:已预约/已承诺待生效,仍沉睡;未报恒 null 不猜。 */
  pendingReturn?: number | null;
  complete: boolean;
  declaredRate?: number | null;
  declaredCumulativeRate?: number | null;
}

export interface ReactivationCohortV5 {
  cohortId: string;
  /** 档位标签,只作标签不带价格。 */
  tier: string;
  windowKind: ReactivationCohortV5WindowKind;
  /** 沉睡时长带标签,如 '30-89d',只作标签不写死数值口径。 */
  dormancyBand: string;
  /** 渠道标签,四对齐之一,只作标签。 */
  channel: string;
  /** 客群段标签,五对齐之一,只作标签。 */
  segment: string;
  /** 入会时长带标签,六对齐之一,只作标签。 */
  tenureBand: string;
  windowStartAt: string;
  size: number;
  periods: ReactivationCohortV5Period[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  amount?: number | null;
}

export interface ReactivationCohortV5Config {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  compareAge?: number | null;
  minLastCumulativeReactivationRate?: number | null;
  maxSelfReturnShare?: number | null;
  minSustainedRate?: number | null;
  minWinbackSuccessRate?: number | null;
  maxSubstituteShare?: number | null;
  maxRedormantVolatility?: number | null;
  maxReactivationConcentration?: number | null;
  minNetActiveShare?: number | null;
  minDeepShare?: number | null;
  maxPendingReturnShare?: number | null;
  maxReactivationRateIqr?: number | null;
  maxReactivationRateSlopeAbs?: number | null;
}

export type ReactivationCohortV5State = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface ReactivationCohortV5Verdict {
  cohortId: string;
  state: ReactivationCohortV5State;
  size: number;
  completePeriods: number;
  reactivationRates: (number | null)[];
  cumulativeRates: (number | null)[];
  redormantRates: (number | null)[];
  selfReturnShares: (number | null)[];
  firstPeriodReactivationRate: number | null;
  cumulativeReactivated: number | null;
  cumulativeRedormant: number | null;
  cumulativeSelfReturned: number | null;
  cumulativeCampaignReactivated: number | null;
  stillDormant: number | null;
  halfReactivationAge: number | null;
  halfReactivationCensored: boolean;
  peakReactivationAge: number | null;
  peakReactivationRate: number | null;
  peakReactivationTies: number;
  lastCompleteCumulativeRate: number | null;
  sustainedRates: (number | null)[];
  sustainedCoverage: number | null;
  cumulativeSustained: number | null;
  winbackSuccessRate: number | null;
  winbackCoverage: number | null;
  redormantAcceleration: number | null;
  truncatedMeanCumulative: number | null;
  substituteShare: number | null;
  substituteCoverage: number | null;
  redormantRateMedian: number | null;
  redormantVolatility: number | null;
  longestZeroReactivationStreak: number | null;
  reactivationConcentration: number | null;
  netActiveShare: number | null;
  deepShare: number | null;
  deepCoverage: number | null;
  cumulativeDeep: number | null;
  pendingReturnLast: number | null;
  pendingReturnShare: number | null;
  pendingReturnCoverage: number | null;
  reactivationRateIqr: number | null;
  cumulativeReactivationHazard: number | null;
  reactivationRateSlope: number | null;
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledReactivationAgeV5 {
  age: number;
  cohorts: number;
  eligible: number;
  reactivated: number;
  redormant: number;
  selfReturned: number;
  reactivationRate: number | null;
  cumulativeRate: number | null;
  redormantRate: number | null;
  selfReturnShare: number | null;
}

export interface ReactivationCohortV5Summary {
  cohorts: number;
  judged: number;
  pooled: PooledReactivationAgeV5[];
  compareAge: number | null;
  ranking: { cohortId: string; cumulativeRate: number; rank: number }[];
  excludedFromCompare: string[];
  spread: number | null;
  problems: string[];
  fingerprint: string;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function checkConfig(cfg: ReactivationCohortV5Config): void {
  for (const [v, name] of [
    [cfg.minCohortSize, 'minCohortSize'],
    [cfg.minCompletePeriods, 'minCompletePeriods'],
  ] as const) {
    if (v != null && (!Number.isInteger(v) || v <= 0)) throw new Error(`bad config ${name}`);
  }
  if (cfg.compareAge != null && (!Number.isInteger(cfg.compareAge) || cfg.compareAge < 0)) {
    throw new Error('bad config compareAge');
  }
  for (const [v, name] of [
    [cfg.maxSelfReturnShare, 'maxSelfReturnShare'],
    [cfg.minSustainedRate, 'minSustainedRate'],
    [cfg.minWinbackSuccessRate, 'minWinbackSuccessRate'],
    [cfg.maxSubstituteShare, 'maxSubstituteShare'],
    [cfg.maxRedormantVolatility, 'maxRedormantVolatility'],
    [cfg.maxReactivationConcentration, 'maxReactivationConcentration'],
    [cfg.minNetActiveShare, 'minNetActiveShare'],
    [cfg.minDeepShare, 'minDeepShare'],
    [cfg.maxPendingReturnShare, 'maxPendingReturnShare'],
    [cfg.maxReactivationRateIqr, 'maxReactivationRateIqr'],
    [cfg.maxReactivationRateSlopeAbs, 'maxReactivationRateSlopeAbs'],
  ] as const) {
    if (v != null && (!Number.isFinite(v) || v < 0 || v > 1)) throw new Error(`bad config ${name}`);
  }
  if (
    cfg.minLastCumulativeReactivationRate != null &&
    (!Number.isFinite(cfg.minLastCumulativeReactivationRate) ||
      cfg.minLastCumulativeReactivationRate < 0 || cfg.minLastCumulativeReactivationRate > 1)
  ) {
    throw new Error('bad config minLastCumulativeReactivationRate');
  }
}

export function judgeReactivationCohortV5(
  cohort: ReactivationCohortV5,
  cfg: ReactivationCohortV5Config,
  nowIso: string,
): ReactivationCohortV5Verdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.tier) problems.push('missing-tier');
  if (!REACTIVATION_COHORT_V5_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
  if (!cohort.dormancyBand) problems.push('missing-dormancy-band');
  if (!cohort.channel) problems.push('missing-channel');
  if (!cohort.segment) problems.push('missing-segment');
  if (!cohort.tenureBand) problems.push('missing-tenure-band');
  const start = Date.parse(cohort.windowStartAt);
  if (!Number.isFinite(start)) problems.push('bad-window-start');
  else if (start > now) problems.push('window-start-in-future');
  if (cohort.rawCode || cohort.rawIp || cohort.rawDeviceId) problems.push('raw-identifier-forbidden');
  if (cohort.amount != null) problems.push('amount-forbidden');
  const sizeOk = Number.isInteger(cohort.size) && cohort.size > 0;
  if (!sizeOk) problems.push('bad-size');
  if (!Array.isArray(cohort.periods) || cohort.periods.length === 0) problems.push('no-periods');

  const periods = [...(cohort.periods ?? [])].sort((a, b) => a.period - b.period);
  let seenCensored = false;
  let cumulative = 0;
  let cumulativeRedormantAll = 0;
  periods.forEach((p, i) => {
    if (p.period !== i) problems.push(`period-gap:${p.period}`);
    const eligibleOk = Number.isInteger(p.eligible) && p.eligible >= 0;
    const reactivatedOk = Number.isInteger(p.reactivated) && p.reactivated >= 0;
    const redormantOk = Number.isInteger(p.redormant) && p.redormant >= 0;
    const selfOk = Number.isInteger(p.selfReturned) && p.selfReturned >= 0;
    if (!eligibleOk) problems.push(`eligible-out-of-range:${p.period}`);
    if (!reactivatedOk) problems.push(`reactivated-out-of-range:${p.period}`);
    if (!redormantOk) problems.push(`redormant-out-of-range:${p.period}`);
    if (!selfOk) problems.push(`self-returned-out-of-range:${p.period}`);
    if (eligibleOk && reactivatedOk && p.reactivated > p.eligible) {
      problems.push(`reactivated-over-eligible:${p.period}`);
    }
    if (reactivatedOk && selfOk && p.selfReturned > p.reactivated) {
      problems.push(`self-returned-over-reactivated:${p.period}`);
    }
    if (p.sustained != null) {
      if (!Number.isInteger(p.sustained) || p.sustained < 0) problems.push(`sustained-out-of-range:${p.period}`);
      else if (reactivatedOk && p.sustained > p.reactivated) problems.push(`sustained-over-reactivated:${p.period}`);
    }
    const wbA = p.winbackAttempted; const wbS = p.winbackSucceeded;
    if ((wbA == null) !== (wbS == null)) problems.push(`winback-incomplete:${p.period}`);
    if (wbA != null && wbS != null) {
      if (!Number.isInteger(wbA) || wbA < 0 || !Number.isInteger(wbS) || wbS < 0) problems.push(`winback-out-of-range:${p.period}`);
      else if (wbS > wbA) problems.push(`winback-succeeded-over-attempted:${p.period}`);
    }
    const subD = p.downgradedBack; const subP = p.pausedBack;
    if ((subD == null) !== (subP == null)) problems.push(`substitute-incomplete:${p.period}`);
    if (subD != null && subP != null) {
      if (!Number.isInteger(subD) || subD < 0 || !Number.isInteger(subP) || subP < 0) problems.push(`substitute-out-of-range:${p.period}`);
      else if (reactivatedOk && subD + subP > p.reactivated) problems.push(`substitute-over-reactivated:${p.period}`);
    }
    if (p.deepReactivated != null) {
      if (!Number.isInteger(p.deepReactivated) || p.deepReactivated < 0) problems.push(`deep-out-of-range:${p.period}`);
      else if (reactivatedOk && p.deepReactivated > p.reactivated) problems.push(`deep-over-reactivated:${p.period}`);
    }
    if (p.pendingReturn != null) {
      if (!Number.isInteger(p.pendingReturn) || p.pendingReturn < 0) problems.push(`pending-return-out-of-range:${p.period}`);
      else if (sizeOk && reactivatedOk && p.pendingReturn > cohort.size - (cumulative + p.reactivated)) {
        problems.push(`pending-return-over-still-dormant:${p.period}`);
      }
    }
    if (eligibleOk && sizeOk && p.eligible > cohort.size) {
      problems.push(`eligible-over-size:${p.period}`);
    }
    if (i > 0 && eligibleOk) {
      const prev = periods[i - 1];
      if (
        Number.isInteger(prev.eligible) && Number.isInteger(prev.reactivated) &&
        p.eligible > prev.eligible - prev.reactivated
      ) {
        problems.push(`eligible-exceeds-prior-at-risk:${p.period}`);
      }
    }
    const reactivatedBefore = cumulative;
    if (reactivatedOk) cumulative += p.reactivated;
    if (redormantOk) {
      if (p.redormant > reactivatedBefore - cumulativeRedormantAll + (reactivatedOk ? p.reactivated : 0)) {
        problems.push(`redormant-over-currently-active:${p.period}`);
      }
      cumulativeRedormantAll += p.redormant;
    }
    if (sizeOk && cumulative > cohort.size) problems.push(`cumulative-over-size:${p.period}`);
    if (p.declaredRate != null) {
      const actual = eligibleOk && reactivatedOk && p.eligible > 0 ? p.reactivated / p.eligible : null;
      if (actual == null || Math.abs(actual - p.declaredRate) > 1e-9) {
        problems.push(`declared-rate-mismatch:${p.period}`);
      }
    }
    if (p.declaredCumulativeRate != null) {
      const actual = sizeOk && reactivatedOk ? cumulative / cohort.size : null;
      if (actual == null || Math.abs(actual - p.declaredCumulativeRate) > 1e-9) {
        problems.push(`declared-cumulative-mismatch:${p.period}`);
      }
    }
    if (!p.complete) seenCensored = true;
    else if (seenCensored) problems.push(`complete-after-censored:${p.period}`);
  });

  let completePeriods = 0;
  for (const p of periods) {
    if (p.period === completePeriods && p.complete) completePeriods++;
    else break;
  }

  const reactivationRates: (number | null)[] = [];
  const cumulativeRates: (number | null)[] = [];
  const redormantRates: (number | null)[] = [];
  const selfReturnShares: (number | null)[] = [];
  let running = 0;
  let runningRedormant = 0;
  let runningSelf = 0;
  periods.forEach((p, i) => {
    const valid =
      Number.isInteger(p.eligible) && p.eligible >= 0 &&
      Number.isInteger(p.reactivated) && p.reactivated >= 0 && p.reactivated <= p.eligible &&
      Number.isInteger(p.redormant) && p.redormant >= 0 &&
      Number.isInteger(p.selfReturned) && p.selfReturned >= 0 && p.selfReturned <= p.reactivated;
    const inComplete = i < completePeriods && valid;
    const reactivatedBefore = running;
    const redormantBefore = runningRedormant;
    if (inComplete) { running += p.reactivated; runningRedormant += p.redormant; runningSelf += p.selfReturned; }
    reactivationRates.push(inComplete && p.eligible > 0 ? p.reactivated / p.eligible : null);
    cumulativeRates.push(inComplete && sizeOk ? running / cohort.size : null);
    const redormantDenom = reactivatedBefore - redormantBefore + (inComplete ? p.reactivated : 0);
    redormantRates.push(inComplete && redormantDenom > 0 ? p.redormant / redormantDenom : null);
    selfReturnShares.push(inComplete && p.reactivated > 0 ? p.selfReturned / p.reactivated : null);
  });

  let halfReactivationAge: number | null = null;
  for (let i = 0; i < completePeriods; i++) {
    if (cumulativeRates[i] != null && cumulativeRates[i]! >= 0.5) { halfReactivationAge = i; break; }
  }
  const halfReactivationCensored = halfReactivationAge == null && completePeriods > 0;

  let peakReactivationAge: number | null = null;
  let peakReactivationRate: number | null = null;
  let peakReactivationTies = 0;
  reactivationRates.forEach((r, i) => {
    if (r == null) return;
    if (peakReactivationRate == null || r > peakReactivationRate) {
      peakReactivationRate = r; peakReactivationAge = i; peakReactivationTies = 1;
    } else if (r === peakReactivationRate) peakReactivationTies++;
  });

  const firstPeriodReactivationRate = completePeriods > 0 ? reactivationRates[0] : null;
  const cumulativeReactivated = completePeriods > 0 ? running : null;
  const cumulativeRedormant = completePeriods > 0 ? runningRedormant : null;
  const cumulativeSelfReturned = completePeriods > 0 ? runningSelf : null;
  const cumulativeCampaignReactivated = completePeriods > 0 ? running - runningSelf : null;
  const stillDormant = completePeriods > 0 && sizeOk ? cohort.size - running : null;
  const lastCompleteCumulativeRate =
    completePeriods > 0 ? cumulativeRates[completePeriods - 1] : null;

  for (const [v, name] of [
    [cfg.maxSelfReturnShare, 'maxSelfReturnShare'],
    [cfg.minSustainedRate, 'minSustainedRate'],
    [cfg.minWinbackSuccessRate, 'minWinbackSuccessRate'],
  ] as const) {
    if (v != null && (!Number.isFinite(v) || v < 0 || v > 1)) throw new Error(`bad config ${name}`);
  }
  const sustainedRates: (number | null)[] = periods.map((p, i) =>
    i < completePeriods && p.sustained != null && p.reactivated > 0 ? p.sustained / p.reactivated : null);
  const sustainedReported = periods.slice(0, completePeriods).filter((p) => p.sustained != null);
  const sustainedCoverage = completePeriods > 0 ? sustainedReported.length / completePeriods : null;
  const cumulativeSustained = sustainedReported.length
    ? sustainedReported.reduce((s, p) => s + (p.sustained ?? 0), 0) : null;
  const winbackReported = periods.slice(0, completePeriods)
    .filter((p) => p.winbackAttempted != null && p.winbackSucceeded != null);
  const wbAttempted = winbackReported.reduce((s, p) => s + (p.winbackAttempted ?? 0), 0);
  const wbSucceeded = winbackReported.reduce((s, p) => s + (p.winbackSucceeded ?? 0), 0);
  const winbackSuccessRate = wbAttempted > 0 ? wbSucceeded / wbAttempted : null;
  const winbackCoverage = completePeriods > 0 ? winbackReported.length / completePeriods : null;
  const rr = redormantRates.filter((r): r is number => r != null);
  const redormantAcceleration = rr.length >= 2 ? rr[rr.length - 1] - rr[rr.length - 2] : null;
  const cumVals = cumulativeRates.filter((r): r is number => r != null);
  const truncatedMeanCumulative = cumVals.length ? cumVals.reduce((s, r) => s + r, 0) / cumVals.length : null;
  const subReported = periods.slice(0, completePeriods).filter((p) => p.downgradedBack != null && p.pausedBack != null);
  const subTotal = subReported.reduce((sum, p) => sum + (p.downgradedBack ?? 0) + (p.pausedBack ?? 0), 0);
  const subReactivated = subReported.reduce((sum, p) => sum + p.reactivated, 0);
  const substituteShare = subReactivated > 0 ? subTotal / subReactivated : null;
  const substituteCoverage = completePeriods > 0 ? subReported.length / completePeriods : null;
  const deepReported = periods.slice(0, completePeriods).filter((p) => p.deepReactivated != null);
  const cumulativeDeep = deepReported.length > 0 ? deepReported.reduce((sum, p) => sum + (p.deepReactivated ?? 0), 0) : null;
  const deepReactivatedTotal = deepReported.reduce((sum, p) => sum + p.reactivated, 0);
  const deepShare = cumulativeDeep != null && deepReactivatedTotal > 0 ? cumulativeDeep / deepReactivatedTotal : null;
  const deepCoverage = completePeriods > 0 ? deepReported.length / completePeriods : null;
  const sortedRr = [...rr].sort((a, b) => a - b);
  const redormantRateMedian = sortedRr.length
    ? (sortedRr.length % 2 ? sortedRr[(sortedRr.length - 1) / 2]
      : (sortedRr[sortedRr.length / 2 - 1] + sortedRr[sortedRr.length / 2]) / 2) : null;
  const redormantVolatility = rr.length
    ? Math.sqrt(rr.reduce((sum, r) => sum + (r - rr.reduce((a, b) => a + b, 0) / rr.length) ** 2, 0) / rr.length) : null;
  let longestZeroReactivationStreak: number | null = completePeriods > 0 ? 0 : null;
  let streak = 0;
  for (let i = 0; i < completePeriods; i++) {
    streak = periods[i].reactivated === 0 ? streak + 1 : 0;
    if (longestZeroReactivationStreak != null) longestZeroReactivationStreak = Math.max(longestZeroReactivationStreak, streak);
  }
  const reactivationConcentration = running > 0
    ? periods.slice(0, completePeriods).reduce((sum, p) => sum + p.reactivated ** 2, 0) / running ** 2 : null;
  const netActiveShare = running > 0 ? (running - runningRedormant) / running : null;
  const pendingReported = periods.slice(0, completePeriods).filter((p) => p.pendingReturn != null);
  const pendingReturnLast = pendingReported.length ? (pendingReported[pendingReported.length - 1].pendingReturn ?? null) : null;
  const pendingReturnShare = pendingReturnLast != null && stillDormant != null && stillDormant > 0
    ? pendingReturnLast / stillDormant : null;
  const pendingReturnCoverage = completePeriods > 0 ? pendingReported.length / completePeriods : null;
  const rateVals = reactivationRates.filter((r): r is number => r != null);
  const quantile = (sorted: number[], q: number): number => {
    const pos = (sorted.length - 1) * q;
    const lo = Math.floor(pos); const hi = Math.ceil(pos);
    return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  };
  const sortedRates = [...rateVals].sort((a, b) => a - b);
  const reactivationRateIqr = sortedRates.length >= 2 ? quantile(sortedRates, 0.75) - quantile(sortedRates, 0.25) : null;
  const cumulativeReactivationHazard = rateVals.length ? rateVals.reduce((sum, r) => sum + r, 0) : null;
  let reactivationRateSlope: number | null = null;
  if (rateVals.length >= 2) {
    const xs = reactivationRates.map((r, i) => (r == null ? null : i)).filter((x): x is number => x != null);
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = rateVals.reduce((a, b) => a + b, 0) / rateVals.length;
    const denom = xs.reduce((sum, x) => sum + (x - mx) ** 2, 0);
    reactivationRateSlope = denom > 0
      ? xs.reduce((sum, x, i) => sum + (x - mx) * (rateVals[i] - my), 0) / denom : null;
  }
  if (cfg.maxPendingReturnShare != null && pendingReturnShare != null && pendingReturnShare > cfg.maxPendingReturnShare) problems.push('pending-return-share-over-limit');
  if (cfg.maxReactivationRateIqr != null && reactivationRateIqr != null && reactivationRateIqr > cfg.maxReactivationRateIqr) problems.push('reactivation-rate-iqr-over-limit');
  if (cfg.maxReactivationRateSlopeAbs != null && reactivationRateSlope != null && Math.abs(reactivationRateSlope) > cfg.maxReactivationRateSlopeAbs) problems.push('reactivation-rate-slope-over-limit');
  if (cfg.maxSubstituteShare != null && substituteShare != null && substituteShare > cfg.maxSubstituteShare) problems.push('substitute-share-over-limit');
  if (cfg.minDeepShare != null && deepShare != null && deepShare < cfg.minDeepShare) problems.push('deep-share-under-limit');
  if (cfg.maxRedormantVolatility != null && redormantVolatility != null && redormantVolatility > cfg.maxRedormantVolatility) problems.push('redormant-volatility-over-limit');
  if (cfg.maxReactivationConcentration != null && reactivationConcentration != null && reactivationConcentration > cfg.maxReactivationConcentration) problems.push('reactivation-concentration-over-limit');
  if (cfg.minNetActiveShare != null && netActiveShare != null && netActiveShare < cfg.minNetActiveShare) problems.push('net-active-share-under-limit');
  const lastSelfShare = [...selfReturnShares].reverse().find((r) => r != null) ?? null;
  if (cfg.maxSelfReturnShare != null && lastSelfShare != null && lastSelfShare > cfg.maxSelfReturnShare) {
    problems.push('self-return-share-over-limit');
  }
  const lastSustainedRate = [...sustainedRates].reverse().find((r) => r != null) ?? null;
  if (cfg.minSustainedRate != null && lastSustainedRate != null && lastSustainedRate < cfg.minSustainedRate) {
    problems.push('sustained-rate-under-limit');
  }
  if (cfg.minWinbackSuccessRate != null && winbackSuccessRate != null && winbackSuccessRate < cfg.minWinbackSuccessRate) {
    problems.push('winback-success-under-limit');
  }
  if (
    cfg.minLastCumulativeReactivationRate != null && lastCompleteCumulativeRate != null &&
    lastCompleteCumulativeRate < cfg.minLastCumulativeReactivationRate
  ) {
    problems.push('last-cumulative-under-limit');
  }

  let state: ReactivationCohortV5State = 'judged';
  if (problems.some((p) => !['last-cumulative-under-limit','self-return-share-over-limit','sustained-rate-under-limit','winback-success-under-limit','substitute-share-over-limit','redormant-volatility-over-limit','reactivation-concentration-over-limit','net-active-share-under-limit','deep-share-under-limit','pending-return-share-over-limit','reactivation-rate-iqr-over-limit','reactivation-rate-slope-over-limit'].includes(p))) {
    state = 'invalid';
  } else if (cfg.minCohortSize == null || cfg.minCompletePeriods == null) {
    state = 'invalid';
    problems.push('gate-not-configured');
  } else if (cohort.size < cfg.minCohortSize) state = 'insufficient-sample';
  else if (completePeriods < cfg.minCompletePeriods) state = 'immature';

  const passed = cfg.enabled && state === 'judged' && problems.length === 0;
  return {
    cohortId: cohort.cohortId, state, size: cohort.size, completePeriods,
    reactivationRates, cumulativeRates, redormantRates, selfReturnShares,
    firstPeriodReactivationRate,
    cumulativeReactivated, cumulativeRedormant, cumulativeSelfReturned,
    cumulativeCampaignReactivated, stillDormant,
    halfReactivationAge, halfReactivationCensored,
    peakReactivationAge, peakReactivationRate, peakReactivationTies,
    lastCompleteCumulativeRate, sustainedRates, sustainedCoverage, cumulativeSustained,
    winbackSuccessRate, winbackCoverage, redormantAcceleration, truncatedMeanCumulative,
    substituteShare, substituteCoverage, deepShare, deepCoverage, cumulativeDeep,
    pendingReturnLast, pendingReturnShare, pendingReturnCoverage,
    reactivationRateIqr, cumulativeReactivationHazard, reactivationRateSlope, redormantRateMedian, redormantVolatility,
    longestZeroReactivationStreak, reactivationConcentration, netActiveShare, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeReactivationCohortsV5(
  cohorts: ReactivationCohortV5[],
  cfg: ReactivationCohortV5Config,
  nowIso: string,
  declared?: { pooledCumulativeRates?: Record<number, number> | null; fingerprint?: string | null },
): ReactivationCohortV5Summary {
  checkConfig(cfg);
  const problems: string[] = [];
  if (!cohorts.length) problems.push('empty-batch');
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (seen.has(c.cohortId)) problems.push(`duplicate-cohort:${c.cohortId}`);
    seen.add(c.cohortId);
  }
  if (cohorts.length > 1) {
    const first = cohorts[0];
    if (cohorts.some((c) =>
      c.tier !== first.tier || c.windowKind !== first.windowKind ||
      c.dormancyBand !== first.dormancyBand || c.channel !== first.channel || c.segment !== first.segment || c.tenureBand !== first.tenureBand)) {
      problems.push('mixed-cohorts');
    }
  }
  const verdicts = cohorts.map((c) => judgeReactivationCohortV5(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledReactivationAgeV5[] = [];
  for (let age = 0; age < maxAge; age++) {
    let eligible = 0; let reactivated = 0; let redormant = 0; let selfReturned = 0; let n = 0;
    let cumulativeReactivated = 0; let cumulativeSize = 0; let redormantDenom = 0;
    cohorts.forEach((c, i) => {
      if (verdicts[i].state === 'invalid' || age >= verdicts[i].completePeriods) return;
      const p = c.periods.find((x) => x.period === age);
      if (!p?.complete) return;
      eligible += p.eligible;
      reactivated += p.reactivated;
      redormant += p.redormant;
      selfReturned += p.selfReturned;
      n++;
      cumulativeSize += c.size;
      let reactivatedBefore = 0; let redormantBefore = 0;
      for (const q of c.periods) {
        if (q.period < age && q.period < verdicts[i].completePeriods) {
          reactivatedBefore += q.reactivated; redormantBefore += q.redormant;
        }
        if (q.period <= age && q.period < verdicts[i].completePeriods) cumulativeReactivated += q.reactivated;
      }
      redormantDenom += reactivatedBefore - redormantBefore + p.reactivated;
    });
    pooled.push({
      age, cohorts: n, eligible, reactivated, redormant, selfReturned,
      reactivationRate: eligible > 0 ? reactivated / eligible : null,
      cumulativeRate: cumulativeSize > 0 ? cumulativeReactivated / cumulativeSize : null,
      redormantRate: redormantDenom > 0 ? redormant / redormantDenom : null,
      selfReturnShare: reactivated > 0 ? selfReturned / reactivated : null,
    });
  }
  if (declared?.pooledCumulativeRates) {
    for (const [age, rate] of Object.entries(declared.pooledCumulativeRates)) {
      const actual = pooled[Number(age)]?.cumulativeRate;
      if (actual == null || Math.abs(actual - rate) > 1e-9) {
        problems.push(`declared-pooled-mismatch:${age}`);
      }
    }
  }

  const compareAge = cfg.compareAge ?? null;
  const ranking: ReactivationCohortV5Summary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null && cohorts.length) {
    const base = cohorts[0];
    const entries: { cohortId: string; cumulativeRate: number }[] = [];
    cohorts.forEach((c, i) => {
      if (c.tier !== base.tier) { excludedFromCompare.push(`${c.cohortId}:incomparable-tier`); return; }
      if (c.windowKind !== base.windowKind) { excludedFromCompare.push(`${c.cohortId}:incomparable-window`); return; }
      if (c.dormancyBand !== base.dormancyBand) { excludedFromCompare.push(`${c.cohortId}:incomparable-dormancy-band`); return; }
      if (c.channel !== base.channel) { excludedFromCompare.push(`${c.cohortId}:incomparable-channel`); return; }
      if (c.segment !== base.segment) { excludedFromCompare.push(`${c.cohortId}:incomparable-segment`); return; }
      if (c.tenureBand !== base.tenureBand) { excludedFromCompare.push(`${c.cohortId}:incomparable-tenure-band`); return; }
      const rate = verdicts[i].cumulativeRates[compareAge];
      if (rate == null || compareAge >= verdicts[i].completePeriods) {
        excludedFromCompare.push(`${c.cohortId}:age-not-complete`); return;
      }
      entries.push({ cohortId: c.cohortId, cumulativeRate: rate });
    });
    entries.sort((a, b) => b.cumulativeRate - a.cumulativeRate || a.cohortId.localeCompare(b.cohortId));
    entries.forEach((e, i) => {
      const rank = i > 0 && entries[i - 1].cumulativeRate === e.cumulativeRate
        ? ranking[i - 1].rank : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      spread = entries[0].cumulativeRate - entries[entries.length - 1].cumulativeRate;
    }
  }

  const fingerprint = fnv1a(JSON.stringify(
    cohorts.map((c) => [c.cohortId, c.tier, c.windowKind, c.dormancyBand, c.channel, c.segment, c.tenureBand, c.size,
      c.periods.map((p) => [p.period, p.eligible, p.reactivated, p.redormant, p.selfReturned, p.sustained ?? null, p.winbackAttempted ?? null, p.winbackSucceeded ?? null, p.downgradedBack ?? null, p.pausedBack ?? null, p.deepReactivated ?? null, p.pendingReturn ?? null, p.complete])]),
  ));
  if (declared?.fingerprint != null && declared.fingerprint !== fingerprint) {
    problems.push('declared-fingerprint-mismatch');
  }
  const judged = verdicts.filter((v) => v.state === 'judged').length;
  const passed = cfg.enabled && cohorts.length > 0 && problems.length === 0 && judged === cohorts.length;
  return {
    cohorts: cohorts.length, judged, pooled, compareAge, ranking,
    excludedFromCompare, spread, problems, fingerprint,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertReactivationCohortV5Usable(
  verdict: ReactivationCohortV5Verdict,
  cfg: ReactivationCohortV5Config,
): void {
  if (!cfg.enabled) throw new Error('reactivation-cohort-v5 disabled');
  if (!verdict.passed) throw new Error(`reactivation-cohort-v5 not passed: ${verdict.state}`);
}
