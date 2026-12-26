// 意义引擎总线会员退费队列二版片 · 新功能(liudi-new-s6w152-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员退费队列 refund-cohort 口径模型,不真收费、不真退费、不真
//   追踪用户、不碰 D1、不部署。金额不出现不计算,price=null;档位
//   只作标签,档位价/数值不写死,灵活配置在会员系统。用户 AI 与
//   用户同一用户同一开关,不另设口径。
// - 与付费/转化/试用队列片分工:付费队列管已付费存续与流失/退费
//   退出,转化队列管首次付费,试用队列管试用转化;本片只管已首次
//   付费会员多队列逐期首次退费曲线本身——按队列年龄对齐比较逐期
//   退费率、累计退费率、首期退费率、何时累计退费过半(中位退费
//   年龄)、哪期退费最强,并单列全额/部分退费与未退费流失分账。
//   判定备齐≠已真退费≠已送达,不产生权益、不触发退款;退费后
//   回购/召回不冲抵本片毛曲线,已退费/已流失者不重复进在险,
//   升级/降级不冒充退费,老会员不进本片分母。
// - 队列身份三对齐:起始档位(tier)、计费窗类(month/quarter/year)
//   与渠道(channel)都相同才可比,异档/异窗/异渠道恒判
//   incomparable 点名排除,不拿老队列第 8 期比新队列第 1 期。合
//   并混口径照报但点名 mixed-cohorts,不冒充同口径合并结论
//   (passed 恒 false)。
// - 逐期登记在险、退费与未退费流失:每期 eligible=期初仍付费且
//   未退费人数,refunded=本期首次退费人数,churnedWithoutRefund=
//   本期未退费流失人数;恒 0<=refunded+churnedWithoutRefund<=
//   eligible<=size;首期 eligible 不得超队列规模,其后 eligible
//   不得超上期 eligible-refunded-churnedWithoutRefund(已退出者不
//   再在险,凭空变多逐期点名)。当前仍付费未退费=size-累计退费-
//   累计未退费流失逐期对账。逐期退费率=refunded/eligible,未退费
//   流失率=churnedWithoutRefund/eligible,eligible 为零恒 null 不
//   垫。声明逐期退费率/累计退费率与重算对版。
// - 退费分账:fullRefunded+partialRefunded 须等于 refunded,不齐
//   逐期点名;全额累计退费率单列露出。部分退费不冒充全额退费,
//   未退费流失不藏进退费,退费不冒充主动流失。
// - 累计退费率=累计退费/size,逐期单调不减,累计退出超规模逐期
//   点名;censored 期逐期率/累计率恒 null,不拿半期冒充整期。完
//   整期前缀:period 从 0 连续不跳期;complete 必须构成前缀,一旦
//   某期未走完(censored),其后不得再报 complete。
// - 首期退费率=第 0 期退费率单列;中位退费年龄=首个完整期累计
//   退费率 >=0.5 的年龄,从未过半恒 null 明标 censored 不外推;
//   最强退费期=完整期退费率最大者,并列取最早并点名并列期数,无
//   完整期恒 null。末完整期累计退费/累计未退费流失/当前仍付费
//   未退费如实报。
// - 合并曲线按年龄加权:同年龄完整队列 refunded 合计/eligible 合
//   计得合并退费率,fullRefunded 合计/eligible 合计得合并全额退
//   费率,合并累计退费率=合并累计退费/参与规模合计,不拿各队列
//   率简单平均冒充;该年龄无完整队列或分母为零合并率恒 null,参
//   与数如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   与首队列同档同窗同渠道的队列,未完整/异档/异窗/异渠道逐件
//   点名排除;累计退费率低者名次靠前,并列同名次;极差=max-min,
//   参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不
//   下结论;样本不足 insufficient-sample,完整期不足 immature,曲线
//   照报但 passed 恒 false。末完整期累计退费率上限配置注入,未注
//   入恒 null 不垫判定,超限点名,不四舍五入凑过线。
// - 声明合并累计退费率/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。原文码/IP/设备号/金额不进账。
// - 二版补五件:四对齐(档位+窗类+渠道+客群段)才可比,异段
//   incomparable-segment 排除点名、缺段 invalid;替代退费分账
//   downgradedRetained/pausedRetained(退费请求改降级/暂停留存)
//   逐期可报,报了两件齐且和不超当期期末仍付费未退费,不齐/超
//   界逐期点名,没报恒 null 不猜,覆盖率如实报,降级/暂停留存永
//   不冒充全额/部分退费、永不冲抵毛退费曲线;风险分布:退费率
//   中位数、波动(总体标准差)、零退费最长连串(只数完整期)、
//   退费集中度=逐期退费量平方和/累计退费平方,无有效数据恒
//   null;新门槛(替代占比/波动/集中度上限)未注入不垫判定,注入
//   超限逐件点名且不判 invalid。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const REFUND_COHORT_V2_WINDOW_KINDS = ['month', 'quarter', 'year'] as const;
export type RefundCohortV2WindowKind = (typeof REFUND_COHORT_V2_WINDOW_KINDS)[number];

export interface RefundCohortV2Period {
  period: number;
  /** 期初仍付费且未退费人数。 */
  eligible: number;
  /** 本期首次退费人数。 */
  refunded: number;
  /** 本期全额退费人数,与部分退费分开报。 */
  fullRefunded: number;
  /** 本期部分退费人数,不冒充全额退费。 */
  partialRefunded: number;
  /** 本期未退费流失人数,与退费分开报不混报。 */
  churnedWithoutRefund: number;
  complete: boolean;
  /** 替代退费分账:期末仍付费未退费中改降级留存者,可报须与 pausedRetained 两件齐。 */
  downgradedRetained?: number | null;
  /** 替代退费分账:期末仍付费未退费中改暂停留存者。 */
  pausedRetained?: number | null;
  declaredRefundRate?: number | null;
  declaredCumulativeRefundRate?: number | null;
}

export interface RefundCohortV2 {
  cohortId: string;
  tier: string;
  windowKind: RefundCohortV2WindowKind;
  channel: string;
  segment: string;
  windowStartAt: string;
  size: number;
  periods: RefundCohortV2Period[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  amount?: number | null;
}

export interface RefundCohortV2Config {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  compareAge?: number | null;
  maxLastCumulativeRefundRate?: number | null;
  maxSubstituteShare?: number | null;
  maxVolatility?: number | null;
  maxConcentration?: number | null;
}

export type RefundCohortV2State = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface RefundCohortV2Verdict {
  cohortId: string;
  state: RefundCohortV2State;
  size: number;
  completePeriods: number;
  refundRates: (number | null)[];
  fullRefundRates: (number | null)[];
  churnWithoutRefundRates: (number | null)[];
  cumulativeRefundRates: (number | null)[];
  firstPeriodRefundRate: number | null;
  cumulativeRefunded: number | null;
  cumulativeFullRefunded: number | null;
  cumulativeChurnedWithoutRefund: number | null;
  stillPaidNoRefund: number | null;
  medianRefundAge: number | null;
  medianRefundCensored: boolean;
  peakRefundAge: number | null;
  peakRefundRate: number | null;
  peakRefundTies: number;
  lastCompleteCumulativeRefundRate: number | null;
  lastCompleteCumulativeFullRefundRate: number | null;
  substituteShares: (number | null)[];
  substituteCoverage: number | null;
  medianRefundRate: number | null;
  volatility: number | null;
  zeroRefundStreak: number;
  refundConcentration: number | null;
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledRefundV2Age {
  age: number;
  cohorts: number;
  eligible: number;
  refunded: number;
  fullRefunded: number;
  churnedWithoutRefund: number;
  refundRate: number | null;
  fullRefundRate: number | null;
  cumulativeRefundRate: number | null;
  substituteShare: number | null;
}

export interface RefundCohortV2Summary {
  cohorts: number;
  judged: number;
  pooled: PooledRefundV2Age[];
  compareAge: number | null;
  ranking: { cohortId: string; cumulativeRefundRate: number; rank: number }[];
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

function checkConfig(cfg: RefundCohortV2Config): void {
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
    cfg.maxLastCumulativeRefundRate != null &&
    (!Number.isFinite(cfg.maxLastCumulativeRefundRate) ||
      cfg.maxLastCumulativeRefundRate < 0 || cfg.maxLastCumulativeRefundRate > 1)
  ) {
    throw new Error('bad config maxLastCumulativeRefundRate');
  }
}

const isCount = (v: number) => Number.isInteger(v) && v >= 0;

export function judgeRefundCohortV2(
  cohort: RefundCohortV2,
  cfg: RefundCohortV2Config,
  nowIso: string,
): RefundCohortV2Verdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.tier) problems.push('missing-tier');
  if (!cohort.channel) problems.push('missing-channel');
  if (!cohort.segment) problems.push('missing-segment');
  if (!REFUND_COHORT_V2_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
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
  let cumExits = 0;
  let cumRefundedAll = 0;
  periods.forEach((p, i) => {
    if (p.period !== i) problems.push(`period-gap:${p.period}`);
    const eligibleOk = isCount(p.eligible);
    const refundedOk = isCount(p.refunded);
    const fullOk = isCount(p.fullRefunded);
    const partialOk = isCount(p.partialRefunded);
    const churnedOk = isCount(p.churnedWithoutRefund);
    if (!eligibleOk) problems.push(`eligible-out-of-range:${p.period}`);
    if (!refundedOk) problems.push(`refunded-out-of-range:${p.period}`);
    if (!fullOk) problems.push(`full-refunded-out-of-range:${p.period}`);
    if (!partialOk) problems.push(`partial-refunded-out-of-range:${p.period}`);
    if (!churnedOk) problems.push(`churned-without-refund-out-of-range:${p.period}`);
    if (refundedOk && fullOk && partialOk && p.fullRefunded + p.partialRefunded !== p.refunded) {
      problems.push(`full-partial-mismatch:${p.period}`);
    }
    if (eligibleOk && refundedOk && churnedOk && p.refunded + p.churnedWithoutRefund > p.eligible) {
      problems.push(`exits-over-eligible:${p.period}`);
    }
    const subD = p.downgradedRetained; const subP = p.pausedRetained;
    if ((subD == null) !== (subP == null)) problems.push(`substitute-incomplete:${p.period}`);
    else if (subD != null && subP != null) {
      if (!isCount(subD) || !isCount(subP)) problems.push(`substitute-out-of-range:${p.period}`);
      else if (eligibleOk && refundedOk && churnedOk &&
        subD + subP > p.eligible - p.refunded - p.churnedWithoutRefund) {
        problems.push(`substitute-over-retained:${p.period}`);
      }
    }
    if (eligibleOk && sizeOk && p.eligible > cohort.size) {
      problems.push(`eligible-over-size:${p.period}`);
    }
    if (i > 0 && eligibleOk) {
      const prev = periods[i - 1];
      if (
        isCount(prev.eligible) && isCount(prev.refunded) && isCount(prev.churnedWithoutRefund) &&
        p.eligible > prev.eligible - prev.refunded - prev.churnedWithoutRefund
      ) {
        problems.push(`eligible-exceeds-prior-at-risk:${p.period}`);
      }
    }
    if (refundedOk) { cumExits += p.refunded; cumRefundedAll += p.refunded; }
    if (churnedOk) cumExits += p.churnedWithoutRefund;
    if (sizeOk && cumExits > cohort.size) {
      problems.push(`cumulative-exits-over-size:${p.period}`);
    }
    if (p.declaredRefundRate != null) {
      const actual = eligibleOk && refundedOk && p.eligible > 0 ? p.refunded / p.eligible : null;
      if (actual == null || Math.abs(actual - p.declaredRefundRate) > 1e-9) {
        problems.push(`declared-refund-mismatch:${p.period}`);
      }
    }
    if (p.declaredCumulativeRefundRate != null) {
      const actual = sizeOk ? cumRefundedAll / cohort.size : null;
      if (actual == null || Math.abs(actual - p.declaredCumulativeRefundRate) > 1e-9) {
        problems.push(`declared-cumulative-refund-mismatch:${p.period}`);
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

  const refundRates: (number | null)[] = [];
  const fullRefundRates: (number | null)[] = [];
  const churnWithoutRefundRates: (number | null)[] = [];
  const cumulativeRefundRates: (number | null)[] = [];
  let runningRefunded = 0;
  let runningFull = 0;
  let runningChurned = 0;
  periods.forEach((p, i) => {
    const valid =
      isCount(p.eligible) && isCount(p.refunded) && isCount(p.fullRefunded) &&
      isCount(p.partialRefunded) && isCount(p.churnedWithoutRefund) &&
      p.fullRefunded + p.partialRefunded === p.refunded &&
      p.refunded + p.churnedWithoutRefund <= p.eligible;
    const inComplete = i < completePeriods && valid;
    if (inComplete) {
      runningRefunded += p.refunded;
      runningFull += p.fullRefunded;
      runningChurned += p.churnedWithoutRefund;
    }
    refundRates.push(inComplete && p.eligible > 0 ? p.refunded / p.eligible : null);
    fullRefundRates.push(inComplete && p.eligible > 0 ? p.fullRefunded / p.eligible : null);
    churnWithoutRefundRates.push(
      inComplete && p.eligible > 0 ? p.churnedWithoutRefund / p.eligible : null,
    );
    cumulativeRefundRates.push(inComplete && sizeOk ? runningRefunded / cohort.size : null);
  });

  let medianRefundAge: number | null = null;
  for (let i = 0; i < completePeriods; i++) {
    if (cumulativeRefundRates[i] != null && cumulativeRefundRates[i]! >= 0.5) {
      medianRefundAge = i; break;
    }
  }
  const medianRefundCensored = medianRefundAge == null && completePeriods > 0;

  let peakRefundAge: number | null = null;
  let peakRefundRate: number | null = null;
  let peakRefundTies = 0;
  refundRates.forEach((r, i) => {
    if (r == null) return;
    if (peakRefundRate == null || r > peakRefundRate) {
      peakRefundRate = r; peakRefundAge = i; peakRefundTies = 1;
    } else if (r === peakRefundRate) peakRefundTies++;
  });

  const firstPeriodRefundRate = completePeriods > 0 ? refundRates[0] : null;
  const cumulativeRefunded = completePeriods > 0 ? runningRefunded : null;
  const cumulativeFullRefunded = completePeriods > 0 ? runningFull : null;
  const cumulativeChurnedWithoutRefund = completePeriods > 0 ? runningChurned : null;
  const stillPaidNoRefund =
    completePeriods > 0 && sizeOk ? cohort.size - runningRefunded - runningChurned : null;
  const lastCompleteCumulativeRefundRate =
    completePeriods > 0 ? cumulativeRefundRates[completePeriods - 1] : null;
  const lastCompleteCumulativeFullRefundRate =
    completePeriods > 0 && sizeOk ? runningFull / cohort.size : null;

  if (
    cfg.maxLastCumulativeRefundRate != null && lastCompleteCumulativeRefundRate != null &&
    lastCompleteCumulativeRefundRate > cfg.maxLastCumulativeRefundRate
  ) {
    problems.push('last-cumulative-refund-over-limit');
  }

  const substituteShares = periods.map((p, i) => {
    const endRetained = p.eligible - p.refunded - p.churnedWithoutRefund;
    return i < completePeriods && p.downgradedRetained != null && p.pausedRetained != null &&
      isCount(p.downgradedRetained) && isCount(p.pausedRetained) &&
      p.downgradedRetained + p.pausedRetained <= endRetained && endRetained > 0
      ? (p.downgradedRetained + p.pausedRetained) / endRetained : null;
  });
  const reportedSub = periods.filter((p, i) =>
    i < completePeriods && p.downgradedRetained != null && p.pausedRetained != null).length;
  const substituteCoverage = completePeriods > 0 ? reportedSub / completePeriods : null;
  const validRefundRates = refundRates.filter((r): r is number => r != null);
  let medianRefundRate: number | null = null;
  let volatility: number | null = null;
  if (validRefundRates.length) {
    const sorted = [...validRefundRates].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    medianRefundRate = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    const mean = validRefundRates.reduce((a, r) => a + r, 0) / validRefundRates.length;
    volatility = Math.sqrt(validRefundRates.reduce((a, r) => a + (r - mean) ** 2, 0) / validRefundRates.length);
  }
  let zeroRefundStreak = 0; let runningZero = 0;
  for (let i = 0; i < completePeriods; i++) {
    if (periods[i].refunded === 0) { runningZero++; zeroRefundStreak = Math.max(zeroRefundStreak, runningZero); }
    else runningZero = 0;
  }
  const refundTotal = periods.slice(0, completePeriods)
    .reduce((a, p) => a + (isCount(p.refunded) ? p.refunded : 0), 0);
  const refundConcentration = refundTotal > 0
    ? periods.slice(0, completePeriods)
        .reduce((a, p) => a + (isCount(p.refunded) ? p.refunded ** 2 : 0), 0) / refundTotal ** 2
    : null;
  const lastSubstitute = [...substituteShares].reverse().find((r) => r != null) ?? null;
  if (cfg.maxSubstituteShare != null && lastSubstitute != null && lastSubstitute > cfg.maxSubstituteShare) {
    problems.push('substitute-share-above-ceiling');
  }
  if (cfg.maxVolatility != null && volatility != null && volatility > cfg.maxVolatility) {
    problems.push('volatility-above-ceiling');
  }
  if (cfg.maxConcentration != null && refundConcentration != null && refundConcentration > cfg.maxConcentration) {
    problems.push('concentration-above-ceiling');
  }
  const softProblems = ['last-cumulative-refund-over-limit', 'substitute-share-above-ceiling',
    'volatility-above-ceiling', 'concentration-above-ceiling'];

  let state: RefundCohortV2State = 'judged';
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
    refundRates, fullRefundRates, churnWithoutRefundRates, cumulativeRefundRates,
    firstPeriodRefundRate, cumulativeRefunded, cumulativeFullRefunded,
    cumulativeChurnedWithoutRefund, stillPaidNoRefund,
    medianRefundAge, medianRefundCensored,
    peakRefundAge, peakRefundRate, peakRefundTies,
    lastCompleteCumulativeRefundRate, lastCompleteCumulativeFullRefundRate,
    substituteShares, substituteCoverage, medianRefundRate, volatility,
    zeroRefundStreak, refundConcentration, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeRefundCohortsV2(
  cohorts: RefundCohortV2[],
  cfg: RefundCohortV2Config,
  nowIso: string,
  declared?: { pooledCumulativeRefundRates?: Record<number, number> | null; fingerprint?: string | null },
): RefundCohortV2Summary {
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
  const verdicts = cohorts.map((c) => judgeRefundCohortV2(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledRefundV2Age[] = [];
  for (let age = 0; age < maxAge; age++) {
    let eligible = 0; let refunded = 0; let fullRefunded = 0;
    let churnedWithoutRefund = 0; let n = 0;
    let cumulativeRefunded = 0; let cumulativeSize = 0;
    let subNum = 0; let subDen = 0;
    cohorts.forEach((c, i) => {
      if (verdicts[i].state === 'invalid' || age >= verdicts[i].completePeriods) return;
      const p = c.periods.find((x) => x.period === age);
      if (!p?.complete) return;
      if (p.downgradedRetained != null && p.pausedRetained != null) {
        subNum += p.downgradedRetained + p.pausedRetained;
        subDen += p.eligible - p.refunded - p.churnedWithoutRefund;
      }
      eligible += p.eligible;
      refunded += p.refunded;
      fullRefunded += p.fullRefunded;
      churnedWithoutRefund += p.churnedWithoutRefund;
      n++;
      cumulativeSize += c.size;
      for (const q of c.periods) {
        if (q.period <= age && q.period < verdicts[i].completePeriods) {
          cumulativeRefunded += q.refunded;
        }
      }
    });
    pooled.push({
      age, cohorts: n, eligible, refunded, fullRefunded, churnedWithoutRefund,
      refundRate: eligible > 0 ? refunded / eligible : null,
      fullRefundRate: eligible > 0 ? fullRefunded / eligible : null,
      cumulativeRefundRate: cumulativeSize > 0 ? cumulativeRefunded / cumulativeSize : null,
      substituteShare: subDen > 0 ? subNum / subDen : null,
    });
  }
  if (declared?.pooledCumulativeRefundRates) {
    for (const [age, rate] of Object.entries(declared.pooledCumulativeRefundRates)) {
      const actual = pooled[Number(age)]?.cumulativeRefundRate;
      if (actual == null || Math.abs(actual - rate) > 1e-9) {
        problems.push(`declared-pooled-mismatch:${age}`);
      }
    }
  }

  const compareAge = cfg.compareAge ?? null;
  const ranking: RefundCohortV2Summary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null && cohorts.length) {
    const base = cohorts[0];
    const entries: { cohortId: string; cumulativeRefundRate: number }[] = [];
    cohorts.forEach((c, i) => {
      if (c.tier !== base.tier) { excludedFromCompare.push(`${c.cohortId}:incomparable-tier`); return; }
      if (c.windowKind !== base.windowKind) { excludedFromCompare.push(`${c.cohortId}:incomparable-window`); return; }
      if (c.channel !== base.channel) { excludedFromCompare.push(`${c.cohortId}:incomparable-channel`); return; }
      if (c.segment !== base.segment) { excludedFromCompare.push(`${c.cohortId}:incomparable-segment`); return; }
      const rate = verdicts[i].cumulativeRefundRates[compareAge];
      if (rate == null || compareAge >= verdicts[i].completePeriods) {
        excludedFromCompare.push(`${c.cohortId}:age-not-complete`); return;
      }
      entries.push({ cohortId: c.cohortId, cumulativeRefundRate: rate });
    });
    entries.sort(
      (a, b) => a.cumulativeRefundRate - b.cumulativeRefundRate ||
        a.cohortId.localeCompare(b.cohortId),
    );
    entries.forEach((e, i) => {
      const rank = i > 0 && entries[i - 1].cumulativeRefundRate === e.cumulativeRefundRate
        ? ranking[i - 1].rank : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      spread = entries[entries.length - 1].cumulativeRefundRate - entries[0].cumulativeRefundRate;
    }
  }

  const fingerprint = fnv1a(JSON.stringify(
    cohorts.map((c) => [c.cohortId, c.tier, c.windowKind, c.channel, c.segment, c.size,
      c.periods.map((p) => [p.period, p.eligible, p.refunded, p.fullRefunded,
        p.partialRefunded, p.churnedWithoutRefund, p.complete,
        p.downgradedRetained ?? null, p.pausedRetained ?? null])]),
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

export function assertRefundCohortV2Usable(
  verdict: RefundCohortV2Verdict,
  cfg: RefundCohortV2Config,
): void {
  if (!cfg.enabled) throw new Error('refund-cohort-v2 disabled');
  if (!verdict.passed) throw new Error(`refund-cohort-v2 not passed: ${verdict.state}`);
}
