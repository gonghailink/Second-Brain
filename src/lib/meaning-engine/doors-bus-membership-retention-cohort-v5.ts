// 意义引擎总线会员留存队列五版片 · 新功能(liudi-new-s6w159-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员留存队列 retention-cohort 五版口径模型,不真收费、不真开通、
//   不真追踪用户、不碰 D1、不部署。金额不出现不计算,price=null。
// - 与留存队列四版分工:四版管客群段四对齐、替代留存分账、
//   风险分布、构成/活跃/挽回/回流二次流失/深度活跃、条件留存、
//   分位/Wilson;五版补深度留存分账(deepRetained 为 retained
//   子集,报了 engaged 时不超 engaged,只在册/只活跃的浅留存
//   不冒充深度留存),未报恒 null 不猜,覆盖率如实报,深度占比
//   按已报完整期 retained 加权,下限未注入不垫判定。
//   曲线判定备齐≠已真留存≠已收费≠已送达,不产生任何权益、
//   不触发扣款或挽留动作。
// - 四对齐才可比:档位 tier、窗类 windowKind、渠道 channel 与
//   客群段 segment 都相同才进合并与排名;异段逐件点名
//   incomparable-segment、其余异口径 incomparable 排除,合并混
//   口径点名 mixed-cohorts。标签只作标签不带价格,数值不写死。
// - 替代留存分账:每期可报 downgradedRetained/pausedRetained,
//   报了须两件齐且和不超 retained,不齐/超界逐期点名;没报恒
//   null 不猜。替代占比=(累计降级+累计暂停)/已报完整期 retained
//   合计,覆盖率如实报,上限未注入不垫判定;降级/暂停在册永不
//   冒充原档留存、永不冲抵毛流失。
// - 风险分布:风险率中位数(偶数取中间两数均值)、波动=总体标准
//   差、零风险最长连串(只数完整期相邻风险)、流失集中度=逐期
//   流失量平方和/总流失量平方;无有效风险/总流失零恒 null 不垫。
//   波动/集中度上限未注入不垫判定,注入超限点名不判 invalid。
// - 挽回分账:每期可报 winbackAttempted/winbackSucceeded 两件,
//   报了须齐且成功不超尝试;成功率只按已报完整期算、覆盖率
//   (已报期/完整期)如实报,下限未注入不垫判定。挽回成功不
//   冲抵毛流失。回流二次流失 returnedChurnedAgain 逐期登记,
//   累计不超累计回流(构成已报期),超了逐期点名;二次占比
//   上限未注入不垫。深度活跃 engaged 不超 retained、报了
//   active 时不超 active,深度占比下限未注入不垫。
// - 风险加速度:逐期流失风险=max(0,上期retained-本期)/上期,
//   上期零恒 null,回升期风险恒 0 如实报;加速度=末两完整期
//   风险差,不足两期恒 null。首末条件存活=末完整期 retained/
//   首完整期 retained,首期零恒 null。
// - 逐期登记 retained(该期仍在册),分母恒为队列规模 size,
//   率=retained/size;retained 超界逐期点名,声明率与重算对版。
//   complete 须构成前缀,censored 后报 complete 恒挡,censored
//   期率恒 null 不垫,半期的曲线不冒充整期结论。留存可回升
//   (用户回来)不算错,回升期逐件点名 rebound 如实报。
// - 构成 分账:每期可报 continuous(从未离开)/returned(离开后
//   回来)两分,报了必须两件齐且和=retained,不齐/对不上逐期
//   点名;没报该期构成恒 null 不猜。回流占比只按已报完整期
//   算,已报覆盖率(已报 retained/完整期 retained 合计)如实报,
//   覆盖不足不冒充全量构成。回流占比上限配置注入,未注入恒
//   null 不垫判定,超限点名——回流撑起来的留存不冒充连续留存。
// - 活跃分账:每期可报 active/dormant/unknownActivity 三分,
//   报了必须三件齐且和=retained;在册≠活跃,活跃占比与覆盖率
//   同构成口径只按已报完整期算。活跃占比下限配置注入,未注入
//   不垫判定,跌破点名——沉睡在册不冒充真留存。
// - 条件留存:相邻完整期 retained 本期/上期,上期零恒 null;
//   大于 1 即回升期点名不截断。条件留存下限配置注入,未注入
//   不判定,跌破逐期点名。最弱条件期并列取最早并点名并列数。
// - 分位年龄:率首达 <=75%/50%/25% 的完整期年龄,未达恒 null
//   明标 censored(观察窗内未跌破≠永不跌破),不外推。首期率
//   单列;截尾平均留存期数=完整期率之和(只算观察窗内,不冒充
//   全生命周期),无完整期恒 null。趋势=末完整期率-首完整期率,
//   任一端 null 恒 null,不拿单期冒充趋势。
// - 置信区间:末完整期率 Wilson 区间,z 配置注入,未注入恒
//   null 不垫;z 须正数。区间只报不确定性,不改判定。
// - 合并按年龄加权:同档同窗同渠道同段完整队列 retained 合计/size 合计,
//   合并条件留存只按两期都完整的配对队列 retained 合计相除,
//   不简单平均;该年龄无参与队列合并率恒 null,参与数/分母/
//   retained 如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整
//   且四对齐的队列,排除逐件点名;率高等靠前并列同名次,极差
//   =max-min,参与不足两个恒 null;每名次附与合并率之差,合并
//   率 null 时差恒 null。
// - 样本与成熟门:最小规模与最少完整期配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed
//   恒 false。末期率下限配置注入,未注入不垫判定,跌破点名,
//   不四舍五入凑过线。
// - 声明合并率/指纹重算全等,空批恒不通过。指纹 FNV-1a 轻
//   哈希明标,不冒充签名。原文标识/金额恒挡不进账。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const RETENTION_COHORT_V5_WINDOW_KINDS = ['day', 'week', 'month'] as const;
export type RetentionCohortV5WindowKind = (typeof RETENTION_COHORT_V5_WINDOW_KINDS)[number];

export interface RetentionCohortV5Period {
  period: number;
  retained: number;
  complete: boolean;
  declaredRate?: number | null;
  continuous?: number | null;
  returned?: number | null;
  active?: number | null;
  dormant?: number | null;
  unknownActivity?: number | null;
  winbackAttempted?: number | null;
  winbackSucceeded?: number | null;
  returnedChurnedAgain?: number | null;
  engaged?: number | null;
  downgradedRetained?: number | null;
  pausedRetained?: number | null;
  deepRetained?: number | null;
}

export interface RetentionCohortV5 {
  cohortId: string;
  tier: string;
  channel: string;
  segment: string;
  windowKind: RetentionCohortV5WindowKind;
  windowStartAt: string;
  size: number;
  periods: RetentionCohortV5Period[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  rawAmount?: number | null;
}

export interface RetentionCohortV5Config {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  minConditionalRetention?: number | null;
  compareAge?: number | null;
  minLastPeriodRate?: number | null;
  maxReturnedShare?: number | null;
  minActiveShare?: number | null;
  minWinbackSuccessRate?: number | null;
  maxReturnedSecondChurnShare?: number | null;
  minEngagedShare?: number | null;
  wilsonZ?: number | null;
  maxSubstituteRetainedShare?: number | null;
  maxHazardVolatility?: number | null;
  maxLossConcentration?: number | null;
  minDeepRetainedShare?: number | null;
}

export type RetentionCohortV5State = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface RetentionCohortV5Verdict {
  cohortId: string;
  state: RetentionCohortV5State;
  size: number;
  completePeriods: number;
  rates: (number | null)[];
  conditional: (number | null)[];
  weakestConditionalAge: number | null;
  weakestConditionalTies: number;
  reboundPeriods: number[];
  firstPeriodRate: number | null;
  lastCompleteRate: number | null;
  trend: number | null;
  ageAtOrBelow75: number | null;
  ageAtOrBelow50: number | null;
  ageAtOrBelow25: number | null;
  quantileCensored: { p75: boolean; p50: boolean; p25: boolean };
  restrictedMeanPeriods: number | null;
  returnedShare: number | null;
  compositionCoverage: number | null;
  activeShare: number | null;
  activityCoverage: number | null;
  winbackSuccessRate: number | null;
  winbackCoverage: number | null;
  returnedSecondChurnShare: number | null;
  engagedShare: number | null;
  engagedCoverage: number | null;
  hazard: (number | null)[];
  hazardAcceleration: number | null;
  survivalFromFirst: number | null;
  substituteRetainedShare: number | null;
  substituteCoverage: number | null;
  hazardMedian: number | null;
  hazardVolatility: number | null;
  longestZeroHazardRun: number | null;
  lossConcentration: number | null;
  deepRetainedShare: number | null;
  deepCoverage: number | null;
  wilson: { low: number; high: number } | null;
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledRetentionV5Age {
  age: number;
  cohorts: number;
  denominator: number;
  retained: number;
  rate: number | null;
  conditional: number | null;
}

export interface RetentionCohortV5Summary {
  cohorts: number;
  judged: number;
  pooled: PooledRetentionV5Age[];
  compareAge: number | null;
  ranking: { cohortId: string; rate: number; rank: number; deltaVsPooled: number | null }[];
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

function checkConfig(cfg: RetentionCohortV5Config): void {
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
    [cfg.minConditionalRetention, 'minConditionalRetention'],
    [cfg.minLastPeriodRate, 'minLastPeriodRate'],
    [cfg.maxReturnedShare, 'maxReturnedShare'],
    [cfg.minActiveShare, 'minActiveShare'],
    [cfg.minWinbackSuccessRate, 'minWinbackSuccessRate'],
    [cfg.maxReturnedSecondChurnShare, 'maxReturnedSecondChurnShare'],
    [cfg.minEngagedShare, 'minEngagedShare'],
    [cfg.maxSubstituteRetainedShare, 'maxSubstituteRetainedShare'],
    [cfg.maxHazardVolatility, 'maxHazardVolatility'],
    [cfg.maxLossConcentration, 'maxLossConcentration'],
    [cfg.minDeepRetainedShare, 'minDeepRetainedShare'],
  ] as const) {
    if (v != null && (!Number.isFinite(v) || v < 0 || v > 1)) throw new Error(`bad config ${name}`);
  }
  if (cfg.wilsonZ != null && (!Number.isFinite(cfg.wilsonZ) || cfg.wilsonZ <= 0)) {
    throw new Error('bad config wilsonZ');
  }
}

const LIMIT_PROBLEMS = [
  'conditional-below-limit',
  'last-period-rate-below-limit',
  'returned-share-over-limit',
  'active-share-below-limit',
  'winback-success-below-limit',
  'returned-second-churn-over-limit',
  'engaged-share-below-limit',
  'substitute-retained-over-limit',
  'hazard-volatility-over-limit',
  'loss-concentration-over-limit',
  'deep-retained-share-below-limit',
];

function isCount(v: unknown): v is number {
  return Number.isInteger(v) && (v as number) >= 0;
}

export function judgeRetentionCohortV5(
  cohort: RetentionCohortV5,
  cfg: RetentionCohortV5Config,
  nowIso: string,
): RetentionCohortV5Verdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.tier) problems.push('missing-tier');
  if (!cohort.channel) problems.push('missing-channel');
  if (!cohort.segment) problems.push('missing-segment');
  if (!RETENTION_COHORT_V5_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
  const start = Date.parse(cohort.windowStartAt);
  if (!Number.isFinite(start)) problems.push('bad-window-start');
  else if (start > now) problems.push('window-start-in-future');
  if (cohort.rawCode || cohort.rawIp || cohort.rawDeviceId) problems.push('raw-identifier-forbidden');
  if (cohort.rawAmount != null) problems.push('raw-amount-forbidden');
  const sizeOk = Number.isInteger(cohort.size) && cohort.size > 0;
  if (!sizeOk) problems.push('bad-size');
  if (!Array.isArray(cohort.periods) || cohort.periods.length === 0) problems.push('no-periods');

  const periods = [...(cohort.periods ?? [])].sort((a, b) => a.period - b.period);
  let seenCensored = false;
  periods.forEach((p, i) => {
    if (p.period !== i) problems.push(`period-gap:${p.period}`);
    if (!isCount(p.retained) || (sizeOk && p.retained > cohort.size)) {
      problems.push(`retained-out-of-range:${p.period}`);
    }
    if (p.complete && seenCensored) problems.push(`complete-after-censored:${p.period}`);
    if (!p.complete) seenCensored = true;
    if (p.declaredRate != null) {
      const rate = sizeOk && isCount(p.retained) ? p.retained / cohort.size : null;
      if (rate == null || Math.abs(p.declaredRate - rate) > 1e-9) {
        problems.push(`declared-rate-mismatch:${p.period}`);
      }
    }
    const comp = [p.continuous, p.returned];
    if (comp.some((v) => v != null)) {
      if (!comp.every(isCount)) problems.push(`composition-incomplete:${p.period}`);
      else if ((p.continuous as number) + (p.returned as number) !== p.retained) {
        problems.push(`composition-mismatch:${p.period}`);
      }
    }
    const act = [p.active, p.dormant, p.unknownActivity];
    if (act.some((v) => v != null)) {
      if (!act.every(isCount)) problems.push(`activity-incomplete:${p.period}`);
      else if (act.reduce((s, v) => s + (v as number), 0) !== p.retained) {
        problems.push(`activity-mismatch:${p.period}`);
      }
    }
    const wb = [p.winbackAttempted, p.winbackSucceeded];
    if (wb.some((v) => v != null)) {
      if (!wb.every(isCount)) problems.push(`winback-incomplete:${p.period}`);
      else if ((p.winbackSucceeded as number) > (p.winbackAttempted as number)) {
        problems.push(`winback-success-exceeds-attempted:${p.period}`);
      }
    }
    if (p.returnedChurnedAgain != null && !isCount(p.returnedChurnedAgain)) {
      problems.push(`returned-second-churn-bad-count:${p.period}`);
    }
    if (p.engaged != null) {
      if (!isCount(p.engaged) || (isCount(p.retained) && p.engaged > p.retained)) {
        problems.push(`engaged-out-of-range:${p.period}`);
      } else if (isCount(p.active) && p.engaged > p.active) {
        problems.push(`engaged-exceeds-active:${p.period}`);
      }
    }
    const sub = [p.downgradedRetained, p.pausedRetained];
    if (sub.some((v) => v != null)) {
      if (!sub.every(isCount)) problems.push(`substitute-incomplete:${p.period}`);
      else if (isCount(p.retained) && (p.downgradedRetained as number) + (p.pausedRetained as number) > p.retained) {
        problems.push(`substitute-exceeds-retained:${p.period}`);
      }
    }
    if (p.deepRetained != null) {
      if (!isCount(p.deepRetained) || (isCount(p.retained) && p.deepRetained > p.retained)) {
        problems.push(`deep-retained-out-of-range:${p.period}`);
      } else if (isCount(p.engaged) && p.deepRetained > p.engaged) {
        problems.push(`deep-retained-exceeds-engaged:${p.period}`);
      }
    }
  });
  // 回流二次流失累计不超累计回流(只按构成已报完整期对账)
  {
    let cumReturned = 0;
    let cumSecond = 0;
    for (const p of periods) {
      if (!p.complete) continue;
      if (isCount(p.returned)) cumReturned += p.returned;
      if (isCount(p.returnedChurnedAgain)) {
        cumSecond += p.returnedChurnedAgain;
        if (isCount(p.returned) && cumSecond > cumReturned) {
          problems.push(`returned-second-churn-exceeds-returned:${p.period}`);
        }
      }
    }
  }

  const complete = periods.filter((p) => p.complete);
  const rates: (number | null)[] = periods.map((p) =>
    p.complete && sizeOk && isCount(p.retained) && p.retained <= cohort.size
      ? p.retained / cohort.size
      : null,
  );
  const completeRates = complete
    .map((p) => rates[p.period])
    .filter((r): r is number => r != null);
  const conditional: (number | null)[] = periods.map((p, i) => {
    if (i === 0 || !p.complete || !periods[i - 1].complete) return null;
    const prev = periods[i - 1].retained;
    if (!isCount(prev) || !isCount(p.retained) || prev === 0) return null;
    return p.retained / prev;
  });
  const reboundPeriods = conditional
    .map((c, i) => (c != null && c > 1 ? i : -1))
    .filter((i) => i >= 0);
  if (cfg.minConditionalRetention != null) {
    conditional.forEach((c, i) => {
      if (c != null && c < cfg.minConditionalRetention!) {
        problems.push(`conditional-below-limit:${i}`);
      }
    });
  }
  let weakestConditionalAge: number | null = null;
  let weakestConditionalTies = 0;
  conditional.forEach((c, i) => {
    if (c == null) return;
    if (weakestConditionalAge == null || c < (conditional[weakestConditionalAge] as number)) {
      weakestConditionalAge = i;
      weakestConditionalTies = 1;
    } else if (c === conditional[weakestConditionalAge]) {
      weakestConditionalTies++;
    }
  });

  const firstPeriodRate = completeRates.length > 0 ? completeRates[0] : null;
  const lastCompleteRate = completeRates.length > 0 ? completeRates[completeRates.length - 1] : null;
  const trend =
    completeRates.length >= 2 ? (lastCompleteRate as number) - (firstPeriodRate as number) : null;
  const ageAtOrBelow = (threshold: number): number | null => {
    for (const p of complete) {
      const r = rates[p.period];
      if (r != null && r <= threshold) return p.period;
    }
    return null;
  };
  const ageAtOrBelow75 = ageAtOrBelow(0.75);
  const ageAtOrBelow50 = ageAtOrBelow(0.5);
  const ageAtOrBelow25 = ageAtOrBelow(0.25);
  const restrictedMeanPeriods =
    completeRates.length > 0 ? completeRates.reduce((s, r) => s + r, 0) : null;

  const completeRetained = complete.reduce((s, p) => s + (isCount(p.retained) ? p.retained : 0), 0);
  const compReported = complete.filter((p) => isCount(p.continuous) && isCount(p.returned));
  const compRetained = compReported.reduce((s, p) => s + p.retained, 0);
  const returnedShare =
    compRetained > 0
      ? compReported.reduce((s, p) => s + (p.returned as number), 0) / compRetained
      : null;
  const compositionCoverage = completeRetained > 0 ? compRetained / completeRetained : null;
  if (cfg.maxReturnedShare != null && returnedShare != null && returnedShare > cfg.maxReturnedShare) {
    problems.push('returned-share-over-limit');
  }
  const actReported = complete.filter(
    (p) => isCount(p.active) && isCount(p.dormant) && isCount(p.unknownActivity),
  );
  const actRetained = actReported.reduce((s, p) => s + p.retained, 0);
  const activeShare =
    actRetained > 0 ? actReported.reduce((s, p) => s + (p.active as number), 0) / actRetained : null;
  const activityCoverage = completeRetained > 0 ? actRetained / completeRetained : null;
  if (cfg.minActiveShare != null && activeShare != null && activeShare < cfg.minActiveShare) {
    problems.push('active-share-below-limit');
  }
  const wbReported = complete.filter(
    (p) => isCount(p.winbackAttempted) && isCount(p.winbackSucceeded),
  );
  const wbAttempted = wbReported.reduce((s, p) => s + (p.winbackAttempted as number), 0);
  const winbackSuccessRate =
    wbAttempted > 0
      ? wbReported.reduce((s, p) => s + (p.winbackSucceeded as number), 0) / wbAttempted
      : null;
  const winbackCoverage = complete.length > 0 ? wbReported.length / complete.length : null;
  if (
    cfg.minWinbackSuccessRate != null &&
    winbackSuccessRate != null &&
    winbackSuccessRate < cfg.minWinbackSuccessRate
  ) {
    problems.push('winback-success-below-limit');
  }
  const cumReturnedReported = compReported.reduce((s, p) => s + (p.returned as number), 0);
  const secondReported = complete.filter((p) => isCount(p.returnedChurnedAgain));
  const returnedSecondChurnShare =
    secondReported.length > 0 && cumReturnedReported > 0
      ? secondReported.reduce((s, p) => s + (p.returnedChurnedAgain as number), 0) /
        cumReturnedReported
      : null;
  if (
    cfg.maxReturnedSecondChurnShare != null &&
    returnedSecondChurnShare != null &&
    returnedSecondChurnShare > cfg.maxReturnedSecondChurnShare
  ) {
    problems.push('returned-second-churn-over-limit');
  }
  const engReported = complete.filter((p) => isCount(p.engaged));
  const engRetained = engReported.reduce((s, p) => s + p.retained, 0);
  const engagedShare =
    engRetained > 0
      ? engReported.reduce((s, p) => s + (p.engaged as number), 0) / engRetained
      : null;
  const engagedCoverage = completeRetained > 0 ? engRetained / completeRetained : null;
  if (cfg.minEngagedShare != null && engagedShare != null && engagedShare < cfg.minEngagedShare) {
    problems.push('engaged-share-below-limit');
  }
  const hazard: (number | null)[] = periods.map((p, i) => {
    if (i === 0 || !p.complete || !periods[i - 1].complete) return null;
    const prev = periods[i - 1].retained;
    if (!isCount(prev) || !isCount(p.retained) || prev === 0) return null;
    return Math.max(0, prev - p.retained) / prev;
  });
  const hazardVals = hazard.filter((h): h is number => h != null);
  const hazardAcceleration =
    hazardVals.length >= 2 ? hazardVals[hazardVals.length - 1] - hazardVals[hazardVals.length - 2] : null;
  const survivalFromFirst =
    complete.length >= 2 && isCount(complete[0].retained) && complete[0].retained > 0
      ? complete[complete.length - 1].retained / complete[0].retained
      : null;
  const subReported = complete.filter(
    (p) => isCount(p.downgradedRetained) && isCount(p.pausedRetained),
  );
  const subRetained = subReported.reduce((s2, p) => s2 + p.retained, 0);
  const substituteRetainedShare =
    subRetained > 0
      ? subReported.reduce(
          (s2, p) => s2 + (p.downgradedRetained as number) + (p.pausedRetained as number),
          0,
        ) / subRetained
      : null;
  const substituteCoverage = completeRetained > 0 ? subRetained / completeRetained : null;
  if (
    cfg.maxSubstituteRetainedShare != null &&
    substituteRetainedShare != null &&
    substituteRetainedShare > cfg.maxSubstituteRetainedShare
  ) {
    problems.push('substitute-retained-over-limit');
  }
  const hazardMedian =
    hazardVals.length > 0
      ? (() => {
          const sorted = [...hazardVals].sort((a, b) => a - b);
          const mid = Math.floor(sorted.length / 2);
          return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
        })()
      : null;
  const hazardVolatility =
    hazardVals.length > 0
      ? Math.sqrt(
          hazardVals.reduce((s2, h) => s2 + (h - hazardVals.reduce((a, b) => a + b, 0) / hazardVals.length) ** 2, 0) /
            hazardVals.length,
        )
      : null;
  if (
    cfg.maxHazardVolatility != null &&
    hazardVolatility != null &&
    hazardVolatility > cfg.maxHazardVolatility
  ) {
    problems.push('hazard-volatility-over-limit');
  }
  let longestZeroHazardRun: number | null = null;
  if (hazardVals.length > 0) {
    let run = 0;
    longestZeroHazardRun = 0;
    for (const h of hazard) {
      if (h === 0) {
        run++;
        longestZeroHazardRun = Math.max(longestZeroHazardRun, run);
      } else if (h != null) run = 0;
    }
  }
  const losses: number[] = [];
  periods.forEach((p, i) => {
    if (i === 0 || !p.complete || !periods[i - 1].complete) return;
    const prev = periods[i - 1].retained;
    if (isCount(prev) && isCount(p.retained)) losses.push(Math.max(0, prev - p.retained));
  });
  const totalLoss = losses.reduce((s2, v) => s2 + v, 0);
  const lossConcentration =
    totalLoss > 0 ? losses.reduce((s2, v) => s2 + v * v, 0) / (totalLoss * totalLoss) : null;
  if (
    cfg.maxLossConcentration != null &&
    lossConcentration != null &&
    lossConcentration > cfg.maxLossConcentration
  ) {
    problems.push('loss-concentration-over-limit');
  }
  const deepReported = complete.filter((p) => isCount(p.deepRetained));
  const deepRetainedBase = deepReported.reduce((s2, p) => s2 + p.retained, 0);
  const deepRetainedShare =
    deepRetainedBase > 0
      ? deepReported.reduce((s2, p) => s2 + (p.deepRetained as number), 0) / deepRetainedBase
      : null;
  const deepCoverage = completeRetained > 0 ? deepRetainedBase / completeRetained : null;
  if (
    cfg.minDeepRetainedShare != null &&
    deepRetainedShare != null &&
    deepRetainedShare < cfg.minDeepRetainedShare
  ) {
    problems.push('deep-retained-share-below-limit');
  }
  if (
    cfg.minLastPeriodRate != null &&
    lastCompleteRate != null &&
    lastCompleteRate < cfg.minLastPeriodRate
  ) {
    problems.push('last-period-rate-below-limit');
  }

  let wilson: { low: number; high: number } | null = null;
  if (cfg.wilsonZ != null && lastCompleteRate != null && sizeOk) {
    const z = cfg.wilsonZ;
    const n = cohort.size;
    const p = lastCompleteRate;
    const denom = 1 + (z * z) / n;
    const center = (p + (z * z) / (2 * n)) / denom;
    const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
    wilson = { low: Math.max(0, center - half), high: Math.min(1, center + half) };
  }

  const structural = problems.filter(
    (p) => !LIMIT_PROBLEMS.some((lp) => p === lp || p.startsWith(`${lp}:`)),
  );
  let state: RetentionCohortV5State = 'judged';
  if (structural.length > 0) state = 'invalid';
  else if (cfg.minCohortSize == null || cfg.minCompletePeriods == null) state = 'immature';
  else if (cohort.size < cfg.minCohortSize) state = 'insufficient-sample';
  else if (complete.length < cfg.minCompletePeriods) state = 'immature';

  return {
    cohortId: cohort.cohortId,
    state,
    size: cohort.size,
    completePeriods: complete.length,
    rates,
    conditional,
    weakestConditionalAge,
    weakestConditionalTies,
    reboundPeriods,
    firstPeriodRate,
    lastCompleteRate,
    trend,
    ageAtOrBelow75,
    ageAtOrBelow50,
    ageAtOrBelow25,
    quantileCensored: {
      p75: ageAtOrBelow75 == null,
      p50: ageAtOrBelow50 == null,
      p25: ageAtOrBelow25 == null,
    },
    restrictedMeanPeriods,
    returnedShare,
    compositionCoverage,
    activeShare,
    activityCoverage,
    winbackSuccessRate,
    winbackCoverage,
    returnedSecondChurnShare,
    engagedShare,
    engagedCoverage,
    hazard,
    hazardAcceleration,
    survivalFromFirst,
    substituteRetainedShare,
    substituteCoverage,
    hazardMedian,
    hazardVolatility,
    longestZeroHazardRun,
    lossConcentration,
    deepRetainedShare,
    deepCoverage,
    wilson,
    problems,
    passed: cfg.enabled && state === 'judged' && problems.length === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function summarizeRetentionCohortsV5(
  cohorts: RetentionCohortV5[],
  cfg: RetentionCohortV5Config,
  nowIso: string,
  declared?: { fingerprint?: string | null; pooledRateAtCompareAge?: number | null },
): RetentionCohortV5Summary {
  checkConfig(cfg);
  const problems: string[] = [];
  if (cohorts.length === 0) problems.push('empty-batch');
  const ids = new Set<string>();
  for (const c of cohorts) {
    if (ids.has(c.cohortId)) problems.push(`duplicate-cohort:${c.cohortId}`);
    ids.add(c.cohortId);
  }
  const verdicts = cohorts.map((c) => judgeRetentionCohortV5(c, cfg, nowIso));
  const ref = cohorts[0];
  const aligned = cohorts.filter((c) => {
    if (!ref) return false;
    if (c.segment !== ref.segment) {
      problems.push(`incomparable-segment:${c.cohortId}`);
      return false;
    }
    if (c.tier !== ref.tier || c.windowKind !== ref.windowKind || c.channel !== ref.channel) {
      problems.push(`incomparable:${c.cohortId}`);
      return false;
    }
    return true;
  });
  if (aligned.length !== cohorts.length && cohorts.length > 0) problems.push('mixed-cohorts');
  const usable = aligned.filter((c) => {
    const v = verdicts[cohorts.indexOf(c)];
    return v.state !== 'invalid';
  });

  const maxAge = usable.reduce(
    (m, c) => Math.max(m, ...c.periods.map((p) => p.period), -1),
    -1,
  );
  const pooled: PooledRetentionV5Age[] = [];
  for (let age = 0; age <= maxAge; age++) {
    const parts = usable.filter((c) =>
      c.periods.some((p) => p.period === age && p.complete),
    );
    const denominator = parts.reduce((s, c) => s + c.size, 0);
    const retained = parts.reduce(
      (s, c) => s + (c.periods.find((p) => p.period === age)?.retained ?? 0),
      0,
    );
    let conditional: number | null = null;
    if (age > 0) {
      const paired = usable.filter(
        (c) =>
          c.periods.some((p) => p.period === age && p.complete) &&
          c.periods.some((p) => p.period === age - 1 && p.complete),
      );
      const prevSum = paired.reduce(
        (s, c) => s + (c.periods.find((p) => p.period === age - 1)?.retained ?? 0),
        0,
      );
      const curSum = paired.reduce(
        (s, c) => s + (c.periods.find((p) => p.period === age)?.retained ?? 0),
        0,
      );
      conditional = prevSum > 0 ? curSum / prevSum : null;
    }
    pooled.push({
      age,
      cohorts: parts.length,
      denominator,
      retained,
      rate: denominator > 0 ? retained / denominator : null,
      conditional,
    });
  }

  const compareAge = cfg.compareAge ?? null;
  const ranking: RetentionCohortV5Summary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null) {
    const pooledRate = pooled.find((p) => p.age === compareAge)?.rate ?? null;
    const rows: { cohortId: string; rate: number }[] = [];
    for (const c of cohorts) {
      const v = verdicts[cohorts.indexOf(c)];
      const rate = v.rates[compareAge];
      if (!aligned.includes(c) || v.state === 'invalid' || rate == null) {
        excludedFromCompare.push(c.cohortId);
      } else {
        rows.push({ cohortId: c.cohortId, rate });
      }
    }
    rows.sort((a, b) => b.rate - a.rate || a.cohortId.localeCompare(b.cohortId));
    let rank = 0;
    rows.forEach((row, i) => {
      if (i === 0 || row.rate !== rows[i - 1].rate) rank = i + 1;
      ranking.push({
        cohortId: row.cohortId,
        rate: row.rate,
        rank,
        deltaVsPooled: pooledRate == null ? null : row.rate - pooledRate,
      });
    });
    if (rows.length >= 2) {
      spread = Math.max(...rows.map((r) => r.rate)) - Math.min(...rows.map((r) => r.rate));
    }
    if (declared?.pooledRateAtCompareAge != null) {
      if (
        pooledRate == null ||
        Math.abs(declared.pooledRateAtCompareAge - pooledRate) > 1e-9
      ) {
        problems.push('declared-pooled-rate-mismatch');
      }
    }
  } else if (declared?.pooledRateAtCompareAge != null) {
    problems.push('declared-pooled-rate-without-compare-age');
  }

  const fingerprint = fnv1a(
    cohorts
      .map(
        (c) =>
          `${c.cohortId}|${c.tier}|${c.channel}|${c.segment}|${c.windowKind}|${c.size}|` +
          [...c.periods]
            .sort((a, b) => a.period - b.period)
            .map((p) => `${p.period}:${p.retained}:${p.complete ? 1 : 0}`)
            .join(','),
      )
      .join(';'),
  );
  if (declared?.fingerprint != null && declared.fingerprint !== fingerprint) {
    problems.push('declared-fingerprint-mismatch');
  }

  const judged = verdicts.filter((v) => v.state === 'judged').length;
  const passed =
    cfg.enabled &&
    cohorts.length > 0 &&
    problems.length === 0 &&
    verdicts.every((v) => v.passed);
  return {
    cohorts: cohorts.length,
    judged,
    pooled,
    compareAge,
    ranking,
    excludedFromCompare,
    spread,
    problems,
    fingerprint,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertRetentionCohortV5Usable(
  verdict: RetentionCohortV5Verdict,
  cfg: RetentionCohortV5Config,
): void {
  if (!cfg.enabled) throw new Error('retention-cohort-v5 disabled');
  if (!verdict.passed) {
    throw new Error(`retention-cohort-v5 not usable: ${verdict.state} ${verdict.problems.join(',')}`);
  }
}
