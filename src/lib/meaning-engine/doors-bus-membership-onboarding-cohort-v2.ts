// 意义引擎总线会员入驻队列二版片 · 新功能(liudi-new-s6w148-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员入驻队列 onboarding-cohort 口径模型,不真收费、不真开通、
//   不真建仓、不真触达/入驻任何会员、不真追踪用户、不碰 D1、不
//   部署。金额不出现不计算,price=null;档位只作标签,档位价/数值
//   不写死,灵活配置在会员系统。用户 AI 与用户同一用户同一开关,
//   不另设口径。注册自动建免费仓、付费自动升级付费仓是定版方向,
//   本片只记队列数,不真建仓,真建仓等掌舵人点头。
// - 与入驻入口/激活队列/漏斗片分工:入口片管单个新用户六步
//   (registered→consent→tier-selected→warehouse-provisioned→
//   first-source→activated)齐没齐、卡在哪步;激活队列管逐期首次
//   激活曲线;本片管新会员多队列逐期首次入驻完成曲线本身——按队
//   列年龄对齐比较逐期入驻率、累计入驻率、首期入驻率、何时累计
//   过半、哪期入驻最强,并单列及时/超窗与入驻前流失分账。判定
//   备齐≠已真入驻≠已真开通≠已收费≠已送达,不产生权益、不触发
//   扣款;入驻后再沉睡/流失不冲抵本片毛曲线,已入驻者不重复进首
//   次入驻分子,老会员回来不进本片分母。
// - 队列身份三对齐:档位(tier)、计费窗类(month/quarter/year)与
//   注册渠道(channel)都相同才可比,异档/异窗/异渠道恒判
//   incomparable 点名排除,不拿老队列第 8 期比新队列第 1 期。合
//   并混口径照报但点名 mixed-cohorts,不冒充同口径合并结论
//   (passed 恒 false)。
// - 逐期登记在险、入驻与入驻前流失:每期 eligible=期初尚未首次
//   入驻且未流失人数,onboarded=本期首次入驻完成人数(六步走完),
//   dropped=本期入驻前流失(入口窗结束未走完/同意撤回/删号)人
//   数;恒 0<=onboarded+dropped<=eligible<=size;首期 eligible 不
//   得超队列规模,其后 eligible 不得超上期 eligible-onboarded-
//   dropped(已入驻/已流失者不再在险,凭空变多逐期点名)。当前未
//   入驻=size-累计入驻-累计入驻前流失逐期对账。逐期入驻率=
//   onboarded/eligible,eligible 为零恒 null 不垫;逐期入驻前流
//   失率=dropped/eligible,分母为零恒 null。声明逐期率/累计率与
//   重算对版。
// - 及时/超窗分账:每期 onboarded 须拆 timelyOnboarded(入口完成
//   窗内走完)+lateOnboarded(超窗走完),两件齐且和=onboarded,
//   不齐/对不上逐期点名;超窗完成不冲抵及时率,及时累计率单列
//   露出。完成窗长短由会员系统灵活配置,本片只收拆分数不写死窗。
// - 累计入驻率=累计首次入驻人数/size,逐期单调不减,累计入驻+
//   累计流失超规模逐期点名;censored 期逐期率/累计率/流失率恒
//   null,不拿半期冒充整期。完整期前缀:period 从 0 连续不跳期;
//   complete 必须构成前缀,一旦某期未走完(censored),其后不得再
//   报 complete。
// - 首期入驻率=第 0 期入驻率单列;过半年龄=首个完整期累计入驻
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推;最强
//   入驻期=完整期入驻率最大者,并列取最早并点名并列期数,无完
//   整期恒 null。末完整期累计入驻/累计及时/累计超窗/累计入驻前
//   流失/当前未入驻如实报,流失与超窗只分账露出不冲抵毛累计。
// - 合并曲线按年龄加权:同年龄完整队列 onboarded 合计/eligible
//   合计得合并逐期率,合并累计率=合并累计入驻人数/参与队列规模
//   合计,合并及时率=timely 合计/eligible 合计,合并流失率=
//   dropped 合计/eligible 合计,不拿各队列率简单平均冒充;该年
//   龄无完整队列或分母为零合并率恒 null,参与数如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整
//   且与首队列同档同窗同渠道的队列,未完整/异档/异窗/异渠道逐
//   件点名排除;累计入驻率高者名次靠前,并列同名次;极差=max-
//   min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不
//   下结论;样本不足 insufficient-sample,完整期不足 immature,
//   曲线照报但 passed 恒 false。末完整期累计入驻率下限配置注入,
//   未注入恒 null 不垫判定,跌破点名,不四舍五入凑过线。
// - 声明合并累计率/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。原文码/IP/设备号/金额不进账。
// - 二版补五件:四对齐(档位+窗类+渠道+客群段)才可比,异段
//   incomparable-segment 排除点名、缺段 invalid;替代入驻分账
//   downgradedOnboarded/pausedOnboarded 逐期可报,报了两件齐且
//   和不超 onboarded,不齐/超界逐期点名,没报恒 null 不猜,覆盖
//   率如实报,降级/暂停入驻永不冒充原档入驻、永不冲抵毛曲线;
//   风险分布:入驻率中位数、波动(总体标准差)、零入驻最长连串
//   (只数完整期)、入驻集中度=逐期入驻量平方和/累计入驻平方,
//   无有效数据恒 null;新门槛(替代占比/波动/集中度上限)未注入
//   不垫判定,注入超限逐件点名且不判 invalid。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const ONBOARDING_COHORT_V2_WINDOW_KINDS = ['month', 'quarter', 'year'] as const;
export type OnboardingCohortV2WindowKind = (typeof ONBOARDING_COHORT_V2_WINDOW_KINDS)[number];

export interface OnboardingCohortV2Period {
  period: number;
  /** 期初尚未首次入驻且未流失人数。 */
  eligible: number;
  /** 本期首次入驻完成人数。 */
  onboarded: number;
  /** 本期及时入驻(入口窗内走完),与 lateOnboarded 和须等于 onboarded。 */
  timelyOnboarded: number;
  /** 本期超窗入驻,只分账不冲抵及时率。 */
  lateOnboarded: number;
  /** 本期入驻前流失人数,只分账不冲抵毛曲线。 */
  dropped: number;
  complete: boolean;
  declaredRate?: number | null;
  declaredCumulativeRate?: number | null;
  downgradedOnboarded?: number | null;
  pausedOnboarded?: number | null;
}

export interface OnboardingCohortV2 {
  cohortId: string;
  /** 档位标签,只作标签不带价格。 */
  tier: string;
  windowKind: OnboardingCohortV2WindowKind;
  /** 注册渠道标签,只作对齐标签。 */
  channel: string;
  /** 客群段标签,只作对齐标签。 */
  segment: string;
  windowStartAt: string;
  size: number;
  periods: OnboardingCohortV2Period[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  amount?: number | null;
}

export interface OnboardingCohortV2Config {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  compareAge?: number | null;
  minLastCumulativeOnboardingRate?: number | null;
  maxSubstituteShare?: number | null;
  maxVolatility?: number | null;
  maxConcentration?: number | null;
}

export type OnboardingCohortV2State = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface OnboardingCohortV2Verdict {
  cohortId: string;
  state: OnboardingCohortV2State;
  size: number;
  completePeriods: number;
  onboardingRates: (number | null)[];
  cumulativeRates: (number | null)[];
  timelyCumulativeRates: (number | null)[];
  dropRates: (number | null)[];
  firstPeriodOnboardingRate: number | null;
  cumulativeOnboarded: number | null;
  cumulativeTimely: number | null;
  cumulativeLate: number | null;
  cumulativeDropped: number | null;
  stillNotOnboarded: number | null;
  halfOnboardingAge: number | null;
  halfOnboardingCensored: boolean;
  peakOnboardingAge: number | null;
  peakOnboardingRate: number | null;
  peakOnboardingTies: number;
  lastCompleteCumulativeRate: number | null;
  substituteShares: (number | null)[];
  substituteCoverage: number | null;
  medianRate: number | null;
  volatility: number | null;
  zeroStreak: number | null;
  concentration: number | null;
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledOnboardingV2Age {
  age: number;
  cohorts: number;
  eligible: number;
  onboarded: number;
  timelyOnboarded: number;
  lateOnboarded: number;
  dropped: number;
  onboardingRate: number | null;
  cumulativeRate: number | null;
  timelyRate: number | null;
  dropRate: number | null;
  substituteShare: number | null;
}

export interface OnboardingCohortV2Summary {
  cohorts: number;
  judged: number;
  pooled: PooledOnboardingV2Age[];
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

function checkConfig(cfg: OnboardingCohortV2Config): void {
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
    [cfg.maxSubstituteShare, 'maxSubstituteShare'],
    [cfg.maxVolatility, 'maxVolatility'],
    [cfg.maxConcentration, 'maxConcentration'],
  ] as const) {
    if (v != null && (!Number.isFinite(v) || v < 0 || v > 1)) throw new Error(`bad config ${name}`);
  }
  if (
    cfg.minLastCumulativeOnboardingRate != null &&
    (!Number.isFinite(cfg.minLastCumulativeOnboardingRate) ||
      cfg.minLastCumulativeOnboardingRate < 0 || cfg.minLastCumulativeOnboardingRate > 1)
  ) {
    throw new Error('bad config minLastCumulativeOnboardingRate');
  }
}

const isCount = (v: number) => Number.isInteger(v) && v >= 0;

export function judgeOnboardingCohortV2(
  cohort: OnboardingCohortV2,
  cfg: OnboardingCohortV2Config,
  nowIso: string,
): OnboardingCohortV2Verdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.tier) problems.push('missing-tier');
  if (!cohort.channel) problems.push('missing-channel');
  if (!cohort.segment) problems.push('missing-segment');
  if (!ONBOARDING_COHORT_V2_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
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
  let cumulativeDroppedAll = 0;
  periods.forEach((p, i) => {
    if (p.period !== i) problems.push(`period-gap:${p.period}`);
    const eligibleOk = isCount(p.eligible);
    const onboardedOk = isCount(p.onboarded);
    const timelyOk = isCount(p.timelyOnboarded);
    const lateOk = isCount(p.lateOnboarded);
    const droppedOk = isCount(p.dropped);
    if (!eligibleOk) problems.push(`eligible-out-of-range:${p.period}`);
    if (!onboardedOk) problems.push(`onboarded-out-of-range:${p.period}`);
    if (!timelyOk) problems.push(`timely-out-of-range:${p.period}`);
    if (!lateOk) problems.push(`late-out-of-range:${p.period}`);
    if (!droppedOk) problems.push(`dropped-out-of-range:${p.period}`);
    const subD = p.downgradedOnboarded; const subP = p.pausedOnboarded;
    if ((subD == null) !== (subP == null)) problems.push(`substitute-incomplete:${p.period}`);
    else if (subD != null && subP != null) {
      if (!isCount(subD) || !isCount(subP)) {
        problems.push(`substitute-out-of-range:${p.period}`);
      } else if (onboardedOk && subD + subP > p.onboarded) {
        problems.push(`substitute-over-onboarded:${p.period}`);
      }
    }
    if (onboardedOk && timelyOk && lateOk && p.timelyOnboarded + p.lateOnboarded !== p.onboarded) {
      problems.push(`timely-late-mismatch:${p.period}`);
    }
    if (eligibleOk && onboardedOk && droppedOk && p.onboarded + p.dropped > p.eligible) {
      problems.push(`exits-over-eligible:${p.period}`);
    }
    if (eligibleOk && sizeOk && p.eligible > cohort.size) {
      problems.push(`eligible-over-size:${p.period}`);
    }
    if (i > 0 && eligibleOk) {
      const prev = periods[i - 1];
      if (
        isCount(prev.eligible) && isCount(prev.onboarded) && isCount(prev.dropped) &&
        p.eligible > prev.eligible - prev.onboarded - prev.dropped
      ) {
        problems.push(`eligible-exceeds-prior-at-risk:${p.period}`);
      }
    }
    if (onboardedOk) cumulative += p.onboarded;
    if (droppedOk) cumulativeDroppedAll += p.dropped;
    if (sizeOk && cumulative + cumulativeDroppedAll > cohort.size) {
      problems.push(`cumulative-exits-over-size:${p.period}`);
    }
    if (p.declaredRate != null) {
      const actual = eligibleOk && onboardedOk && p.eligible > 0 ? p.onboarded / p.eligible : null;
      if (actual == null || Math.abs(actual - p.declaredRate) > 1e-9) {
        problems.push(`declared-rate-mismatch:${p.period}`);
      }
    }
    if (p.declaredCumulativeRate != null) {
      const actual = sizeOk && onboardedOk ? cumulative / cohort.size : null;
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

  const onboardingRates: (number | null)[] = [];
  const cumulativeRates: (number | null)[] = [];
  const timelyCumulativeRates: (number | null)[] = [];
  const dropRates: (number | null)[] = [];
  let running = 0;
  let runningTimely = 0;
  let runningLate = 0;
  let runningDropped = 0;
  periods.forEach((p, i) => {
    const valid =
      isCount(p.eligible) && isCount(p.onboarded) && isCount(p.timelyOnboarded) &&
      isCount(p.lateOnboarded) && isCount(p.dropped) &&
      p.timelyOnboarded + p.lateOnboarded === p.onboarded &&
      p.onboarded + p.dropped <= p.eligible;
    const inComplete = i < completePeriods && valid;
    if (inComplete) {
      running += p.onboarded; runningTimely += p.timelyOnboarded;
      runningLate += p.lateOnboarded; runningDropped += p.dropped;
    }
    onboardingRates.push(inComplete && p.eligible > 0 ? p.onboarded / p.eligible : null);
    cumulativeRates.push(inComplete && sizeOk ? running / cohort.size : null);
    timelyCumulativeRates.push(inComplete && sizeOk ? runningTimely / cohort.size : null);
    dropRates.push(inComplete && p.eligible > 0 ? p.dropped / p.eligible : null);
  });

  let halfOnboardingAge: number | null = null;
  for (let i = 0; i < completePeriods; i++) {
    if (cumulativeRates[i] != null && cumulativeRates[i]! >= 0.5) { halfOnboardingAge = i; break; }
  }
  const halfOnboardingCensored = halfOnboardingAge == null && completePeriods > 0;

  let peakOnboardingAge: number | null = null;
  let peakOnboardingRate: number | null = null;
  let peakOnboardingTies = 0;
  onboardingRates.forEach((r, i) => {
    if (r == null) return;
    if (peakOnboardingRate == null || r > peakOnboardingRate) {
      peakOnboardingRate = r; peakOnboardingAge = i; peakOnboardingTies = 1;
    } else if (r === peakOnboardingRate) peakOnboardingTies++;
  });

  const firstPeriodOnboardingRate = completePeriods > 0 ? onboardingRates[0] : null;
  const cumulativeOnboarded = completePeriods > 0 ? running : null;
  const cumulativeTimely = completePeriods > 0 ? runningTimely : null;
  const cumulativeLate = completePeriods > 0 ? runningLate : null;
  const cumulativeDropped = completePeriods > 0 ? runningDropped : null;
  const stillNotOnboarded =
    completePeriods > 0 && sizeOk ? cohort.size - running - runningDropped : null;
  const lastCompleteCumulativeRate =
    completePeriods > 0 ? cumulativeRates[completePeriods - 1] : null;

  if (
    cfg.minLastCumulativeOnboardingRate != null && lastCompleteCumulativeRate != null &&
    lastCompleteCumulativeRate < cfg.minLastCumulativeOnboardingRate
  ) {
    problems.push('last-cumulative-under-limit');
  }

  const substituteShares = periods.map((p, i) =>
    i < completePeriods && p.downgradedOnboarded != null && p.pausedOnboarded != null &&
    isCount(p.downgradedOnboarded) && isCount(p.pausedOnboarded) &&
    p.downgradedOnboarded + p.pausedOnboarded <= p.onboarded && p.onboarded > 0
      ? (p.downgradedOnboarded + p.pausedOnboarded) / p.onboarded : null);
  const reportedSub = periods.filter((p, i) =>
    i < completePeriods && p.downgradedOnboarded != null && p.pausedOnboarded != null).length;
  const substituteCoverage = completePeriods > 0 ? reportedSub / completePeriods : null;
  const validRates = onboardingRates.filter((r): r is number => r != null);
  let medianRate: number | null = null;
  let volatility: number | null = null;
  if (validRates.length) {
    const sorted = [...validRates].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    medianRate = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    const mean = validRates.reduce((a, r) => a + r, 0) / validRates.length;
    volatility = Math.sqrt(validRates.reduce((a, r) => a + (r - mean) ** 2, 0) / validRates.length);
  }
  let zeroStreak: number | null = null;
  if (completePeriods > 0) {
    zeroStreak = 0; let run = 0;
    for (let i = 0; i < completePeriods; i++) {
      run = periods[i].onboarded === 0 ? run + 1 : 0;
      zeroStreak = Math.max(zeroStreak, run);
    }
  }
  const onboardedSeq = periods.slice(0, completePeriods).map((p) => p.onboarded);
  const onboardedTotal = onboardedSeq.reduce((a, b) => a + b, 0);
  const concentration = onboardedTotal > 0
    ? onboardedSeq.reduce((a, b) => a + b * b, 0) / (onboardedTotal * onboardedTotal) : null;
  const lastSubstitute = [...substituteShares].reverse().find((r) => r != null) ?? null;
  if (cfg.maxSubstituteShare != null && lastSubstitute != null && lastSubstitute > cfg.maxSubstituteShare) {
    problems.push('substitute-share-above-ceiling');
  }
  if (cfg.maxVolatility != null && volatility != null && volatility > cfg.maxVolatility) {
    problems.push('volatility-above-ceiling');
  }
  if (cfg.maxConcentration != null && concentration != null && concentration > cfg.maxConcentration) {
    problems.push('concentration-above-ceiling');
  }

  const softProblems = ['last-cumulative-under-limit', 'substitute-share-above-ceiling',
    'volatility-above-ceiling', 'concentration-above-ceiling'];
  let state: OnboardingCohortV2State = 'judged';
  if (problems.some((p) => !softProblems.includes(p))) {
    state = 'invalid';
  } else if (cfg.minCohortSize == null || cfg.minCompletePeriods == null) {
    state = 'invalid';
    problems.push('gate-not-configured');
  } else if (cohort.size < cfg.minCohortSize) state = 'insufficient-sample';
  else if (completePeriods < cfg.minCompletePeriods) state = 'immature';

  const passed = cfg.enabled && state === 'judged' && problems.length === 0;
  return {
    cohortId: cohort.cohortId, state, size: cohort.size, completePeriods,
    onboardingRates, cumulativeRates, timelyCumulativeRates, dropRates,
    firstPeriodOnboardingRate,
    cumulativeOnboarded, cumulativeTimely, cumulativeLate, cumulativeDropped,
    stillNotOnboarded,
    halfOnboardingAge, halfOnboardingCensored,
    peakOnboardingAge, peakOnboardingRate, peakOnboardingTies,
    lastCompleteCumulativeRate, substituteShares, substituteCoverage,
    medianRate, volatility, zeroStreak, concentration, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeOnboardingCohortsV2(
  cohorts: OnboardingCohortV2[],
  cfg: OnboardingCohortV2Config,
  nowIso: string,
  declared?: { pooledCumulativeRates?: Record<number, number> | null; fingerprint?: string | null },
): OnboardingCohortV2Summary {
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
    if (cohorts.some(
      (c) => c.tier !== first.tier || c.windowKind !== first.windowKind || c.channel !== first.channel || c.segment !== first.segment,
    )) {
      problems.push('mixed-cohorts');
    }
  }
  const verdicts = cohorts.map((c) => judgeOnboardingCohortV2(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledOnboardingV2Age[] = [];
  for (let age = 0; age < maxAge; age++) {
    let eligible = 0; let onboarded = 0; let timely = 0; let late = 0; let dropped = 0; let n = 0;
    let cumulativeOnboarded = 0; let cumulativeSize = 0;
    let subNum = 0; let subDen = 0;
    cohorts.forEach((c, i) => {
      if (verdicts[i].state === 'invalid' || age >= verdicts[i].completePeriods) return;
      const p = c.periods.find((x) => x.period === age);
      if (!p?.complete) return;
      eligible += p.eligible;
      onboarded += p.onboarded;
      timely += p.timelyOnboarded;
      late += p.lateOnboarded;
      dropped += p.dropped;
      n++;
      cumulativeSize += c.size;
      if (p.downgradedOnboarded != null && p.pausedOnboarded != null) {
        subNum += p.downgradedOnboarded + p.pausedOnboarded; subDen += p.onboarded;
      }
      for (const q of c.periods) {
        if (q.period <= age && q.period < verdicts[i].completePeriods) {
          cumulativeOnboarded += q.onboarded;
        }
      }
    });
    pooled.push({
      age, cohorts: n, eligible, onboarded,
      timelyOnboarded: timely, lateOnboarded: late, dropped,
      onboardingRate: eligible > 0 ? onboarded / eligible : null,
      cumulativeRate: cumulativeSize > 0 ? cumulativeOnboarded / cumulativeSize : null,
      timelyRate: eligible > 0 ? timely / eligible : null,
      dropRate: eligible > 0 ? dropped / eligible : null,
      substituteShare: subDen > 0 ? subNum / subDen : null,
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
  const ranking: OnboardingCohortV2Summary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null && cohorts.length) {
    const base = cohorts[0];
    const entries: { cohortId: string; cumulativeRate: number }[] = [];
    cohorts.forEach((c, i) => {
      if (c.tier !== base.tier) { excludedFromCompare.push(`${c.cohortId}:incomparable-tier`); return; }
      if (c.windowKind !== base.windowKind) { excludedFromCompare.push(`${c.cohortId}:incomparable-window`); return; }
      if (c.channel !== base.channel) { excludedFromCompare.push(`${c.cohortId}:incomparable-channel`); return; }
      if (c.segment !== base.segment) { excludedFromCompare.push(`${c.cohortId}:incomparable-segment`); return; }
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
    cohorts.map((c) => [c.cohortId, c.tier, c.windowKind, c.channel, c.segment, c.size,
      c.periods.map((p) => [p.period, p.eligible, p.onboarded, p.timelyOnboarded,
        p.lateOnboarded, p.dropped, p.complete, p.downgradedOnboarded ?? null, p.pausedOnboarded ?? null])]),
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

export function assertOnboardingCohortV2Usable(
  verdict: OnboardingCohortV2Verdict,
  cfg: OnboardingCohortV2Config,
): void {
  if (!cfg.enabled) throw new Error('onboarding-cohort-v2 disabled');
  if (!verdict.passed) throw new Error(`onboarding-cohort-v2 not passed: ${verdict.state}`);
}
