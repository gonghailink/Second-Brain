// 意义引擎总线会员参与队列二版片 · 新功能(liudi-new-s6w146-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员参与队列 engagement-cohort 口径模型,不真收费、不真开通、
//   不真追踪用户、不碰 D1、不部署。金额不出现不计算,price=null。
// - 与参与/留存队列/再激活队列片分工:参与片管单个观察窗内有没有
//   真用、用多深;留存队列管检查点还剩多少;再激活队列管沉睡者
//   回来曲线;本片管多队列逐期参与曲线本身——按队列年龄对齐比较
//   逐期参与率、深参与占比、首次参与累计、何时过半、哪期最强。
//   曲线判定备齐≠已真参与≠已收费≠已送达,不产生任何权益。
// - 队列身份双对齐:档位 tier 与窗类(day/week/month)都相同才可比,
//   异档/异窗逐件点名 incomparable 排除,合并混口径 mixed-cohorts
//   点名不冒充同口径结论;档位只作标签不带价格。
// - 逐期分账不混报:eligible(在册且暴露达标)/engaged(主动或深)/
//   deepEngaged(深参与)/passiveOnly(只有被动曝光)/firstEngaged
//   (本期首次参与)。deep<=engaged<=eligible<=size,
//   engaged+passiveOnly<=eligible(被动不冒充参与、与参与不重叠),
//   firstEngaged<=engaged 且累计首次<=size,超界逐期点名。
// - 率分开报:参与率=engaged/eligible,深参与占比=deep/engaged,
//   深参与率=deep/eligible,被动占比=passiveOnly/eligible;分母零
//   恒 null 不垫。累计首次参与率=累计 firstEngaged/size 单调,
//   声明逐期参与率/累计率重算对版。
// - censored 前缀:逐期 period 从 0 连续,complete 构成前缀,未走完
//   期率恒 null,其后报 complete 恒挡;首期参与率单列,过半年龄
//   (累计首次率>=0.5 首达完整期)未过半 censored 恒 null 不外推,
//   最强参与期(参与率最高)并列取最早并点名并列数,趋势=末-首
//   完整期参与率如实报不凑方向。
// - 合并按年龄加权:engaged/eligible 合计、deep/engaged 合计,
//   不拿各队列率简单平均(小队列权重不放大);该年龄无完整队列
//   合并率恒 null,参与队列数与分母如实报。同年龄比较参与率高
//   靠前、并列同名次、极差对版,未完整/异档/异窗排除点名。
// - 样本/成熟门配置注入,未配置不下结论;末完整期参与率下限与
//   深参与占比下限配置注入,未注入恒 null 不垫判定,跌破点名。
// - 声明合并参与率/指纹重算全等,空批恒不通过。指纹 FNV-1a 轻
//   哈希,不冒充签名。原文标识/金额恒挡。
// - 二版补五件:四对齐(档位+窗类+渠道+客群段)才可比,异渠道/异段
//   incomparable 排除点名、缺渠道/段 invalid;替代参与分账
//   downgradedEngaged/pausedEngaged 逐期可报,报了两件齐且和不超
//   engaged,不齐/超界逐期点名,没报恒 null 不猜,覆盖率如实报,
//   降级/暂停参与永不冒充原档参与、永不冲抵毛曲线;风险分布:
//   参与率中位数、波动(总体标准差)、零参与最长连串(只数完整期)、
//   参与集中度=逐期参与量平方和/累计参与平方,无有效数据恒 null;
//   新门槛(替代占比/波动/集中度上限)未注入不垫判定,注入超限
//   逐件点名且不判 invalid。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const ENGAGEMENT_COHORT_V2_WINDOW_KINDS = ['day', 'week', 'month'] as const;
export type EngagementCohortV2WindowKind = (typeof ENGAGEMENT_COHORT_V2_WINDOW_KINDS)[number];

export interface EngagementCohortV2Period {
  period: number;
  eligible: number;
  engaged: number;
  deepEngaged: number;
  passiveOnly: number;
  firstEngaged: number;
  complete: boolean;
  /** 声明参与率;注入时重算对版。 */
  declaredEngagementRate?: number | null;
  /** 声明累计首次参与率;注入时重算对版。 */
  declaredCumulativeFirstRate?: number | null;
  downgradedEngaged?: number | null;
  pausedEngaged?: number | null;
}

export interface EngagementCohortV2 {
  cohortId: string;
  tier: string;
  windowKind: EngagementCohortV2WindowKind;
  channel: string;
  segment: string;
  windowStartAt: string;
  size: number;
  periods: EngagementCohortV2Period[];
  rawUserId?: string | null;
  rawAmount?: number | null;
}

export interface EngagementCohortV2Config {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  compareAge?: number | null;
  minLastEngagementRate?: number | null;
  minLastDeepShare?: number | null;
  maxSubstituteShare?: number | null;
  maxVolatility?: number | null;
  maxConcentration?: number | null;
}

export type EngagementCohortV2State = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface EngagementCohortV2Verdict {
  cohortId: string;
  state: EngagementCohortV2State;
  size: number;
  completePeriods: number;
  engagementRates: (number | null)[];
  deepShares: (number | null)[];
  deepRates: (number | null)[];
  passiveShares: (number | null)[];
  cumulativeFirstRates: (number | null)[];
  firstPeriodRate: number | null;
  lastCompleteRate: number | null;
  lastDeepShare: number | null;
  trend: number | null;
  halfAge: number | null;
  halfCensored: boolean;
  peakPeriod: number | null;
  peakTies: number;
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

export interface EngagementV2PooledAge {
  age: number;
  cohorts: number;
  eligible: number;
  engaged: number;
  deepEngaged: number;
  engagementRate: number | null;
  deepShare: number | null;
  substituteShare: number | null;
}

export interface EngagementCohortV2Summary {
  cohorts: number;
  judged: number;
  pooled: EngagementV2PooledAge[];
  compareAge: number | null;
  ranking: { cohortId: string; rate: number; rank: number }[];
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

function checkConfig(cfg: EngagementCohortV2Config): void {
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
    [cfg.minLastEngagementRate, 'minLastEngagementRate'],
    [cfg.minLastDeepShare, 'minLastDeepShare'],
    [cfg.maxSubstituteShare, 'maxSubstituteShare'],
    [cfg.maxVolatility, 'maxVolatility'],
    [cfg.maxConcentration, 'maxConcentration'],
  ] as const) {
    if (v != null && (!Number.isFinite(v) || v < 0 || v > 1)) throw new Error(`bad config ${name}`);
  }
}

const FLOOR_PROBLEMS = ['last-engagement-below-floor', 'last-deep-share-below-floor',
  'substitute-share-above-ceiling', 'volatility-above-ceiling', 'concentration-above-ceiling'];

export function judgeEngagementCohortV2(
  cohort: EngagementCohortV2,
  cfg: EngagementCohortV2Config,
  nowIso: string,
): EngagementCohortV2Verdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.tier) problems.push('missing-tier');
  if (!cohort.channel) problems.push('missing-channel');
  if (!cohort.segment) problems.push('missing-segment');
  if (!ENGAGEMENT_COHORT_V2_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
  const start = Date.parse(cohort.windowStartAt);
  if (!Number.isFinite(start)) problems.push('bad-window-start');
  else if (start > now) problems.push('window-start-in-future');
  if (cohort.rawUserId || cohort.rawAmount != null) problems.push('raw-identifier-or-amount-forbidden');
  const sizeOk = Number.isInteger(cohort.size) && cohort.size > 0;
  if (!sizeOk) problems.push('bad-size');
  if (!Array.isArray(cohort.periods) || cohort.periods.length === 0) problems.push('no-periods');

  const periods = [...(cohort.periods ?? [])].sort((a, b) => a.period - b.period);
  let seenCensored = false;
  let cumulativeFirst = 0;
  const cumulativeFirstByPeriod: number[] = [];
  periods.forEach((p, i) => {
    if (p.period !== i) problems.push(`period-gap:${p.period}`);
    const counts = [p.eligible, p.engaged, p.deepEngaged, p.passiveOnly, p.firstEngaged];
    if (counts.some((n) => !Number.isInteger(n) || n < 0)) {
      problems.push(`count-out-of-range:${p.period}`);
    } else {
      if (sizeOk && p.eligible > cohort.size) problems.push(`eligible-over-size:${p.period}`);
      if (p.engaged > p.eligible) problems.push(`engaged-over-eligible:${p.period}`);
      if (p.deepEngaged > p.engaged) problems.push(`deep-over-engaged:${p.period}`);
      if (p.engaged + p.passiveOnly > p.eligible) problems.push(`passive-overlap:${p.period}`);
      if (p.firstEngaged > p.engaged) problems.push(`first-over-engaged:${p.period}`);
    }
    const subD = p.downgradedEngaged; const subP = p.pausedEngaged;
    if ((subD == null) !== (subP == null)) problems.push(`substitute-incomplete:${p.period}`);
    else if (subD != null && subP != null) {
      if (!Number.isInteger(subD) || subD < 0 || !Number.isInteger(subP) || subP < 0) problems.push(`substitute-out-of-range:${p.period}`);
      else if (subD + subP > p.engaged) problems.push(`substitute-over-engaged:${p.period}`);
    }
    if (p.complete && Number.isInteger(p.firstEngaged) && p.firstEngaged >= 0) {
      cumulativeFirst += p.firstEngaged;
      if (sizeOk && cumulativeFirst > cohort.size) {
        problems.push(`cumulative-first-over-size:${p.period}`);
      }
    }
    cumulativeFirstByPeriod.push(cumulativeFirst);
    if (!p.complete) seenCensored = true;
    else if (seenCensored) problems.push(`complete-after-censored:${p.period}`);
  });

  let completePeriods = 0;
  for (const p of periods) {
    if (p.period === completePeriods && p.complete) completePeriods++;
    else break;
  }
  const badPeriod = (i: number) => problems.some((x) => x.endsWith(`:${i}`));
  const usable = (p: EngagementCohortV2Period, i: number) =>
    p.complete && i < completePeriods && !badPeriod(p.period);
  const rate = (num: number, den: number) => (den > 0 ? num / den : null);
  const engagementRates = periods.map((p, i) => (usable(p, i) ? rate(p.engaged, p.eligible) : null));
  const deepShares = periods.map((p, i) => (usable(p, i) ? rate(p.deepEngaged, p.engaged) : null));
  const deepRates = periods.map((p, i) => (usable(p, i) ? rate(p.deepEngaged, p.eligible) : null));
  const passiveShares = periods.map((p, i) => (usable(p, i) ? rate(p.passiveOnly, p.eligible) : null));
  const cumulativeFirstRates = periods.map((p, i) =>
    usable(p, i) && sizeOk ? cumulativeFirstByPeriod[i] / cohort.size : null,
  );

  periods.forEach((p, i) => {
    if (p.declaredEngagementRate != null) {
      const actual = engagementRates[i];
      if (actual == null || Math.abs(actual - p.declaredEngagementRate) > 1e-9) {
        problems.push(`declared-engagement-mismatch:${p.period}`);
      }
    }
    if (p.declaredCumulativeFirstRate != null) {
      const actual = cumulativeFirstRates[i];
      if (actual == null || Math.abs(actual - p.declaredCumulativeFirstRate) > 1e-9) {
        problems.push(`declared-cumulative-mismatch:${p.period}`);
      }
    }
  });

  const firstPeriodRate = completePeriods > 0 ? engagementRates[0] : null;
  const lastCompleteRate = completePeriods > 0 ? engagementRates[completePeriods - 1] : null;
  const lastDeepShare = completePeriods > 0 ? deepShares[completePeriods - 1] : null;
  const trend =
    firstPeriodRate != null && lastCompleteRate != null && completePeriods >= 2
      ? lastCompleteRate - firstPeriodRate
      : null;
  if (cfg.minLastEngagementRate != null && lastCompleteRate != null
      && lastCompleteRate < cfg.minLastEngagementRate) {
    problems.push('last-engagement-below-floor');
  }
  if (cfg.minLastDeepShare != null && lastDeepShare != null && lastDeepShare < cfg.minLastDeepShare) {
    problems.push('last-deep-share-below-floor');
  }

  let halfAge: number | null = null;
  for (let i = 0; i < completePeriods; i++) {
    if (cumulativeFirstRates[i] != null && cumulativeFirstRates[i]! >= 0.5) { halfAge = i; break; }
  }
  const halfCensored = halfAge == null && completePeriods > 0;

  let peakPeriod: number | null = null;
  let peakTies = 0;
  let peakRate = -1;
  for (let i = 0; i < completePeriods; i++) {
    const r = engagementRates[i];
    if (r == null) continue;
    if (r > peakRate) { peakRate = r; peakPeriod = i; peakTies = 1; }
    else if (r === peakRate) peakTies++;
  }

  const substituteShares = periods.map((p, i) => usable(p, i) && p.downgradedEngaged != null && p.pausedEngaged != null ? rate(p.downgradedEngaged + p.pausedEngaged, p.engaged) : null);
  const reportedSub = periods.filter((p, i) => usable(p, i) && p.downgradedEngaged != null && p.pausedEngaged != null).length;
  const substituteCoverage = completePeriods > 0 ? reportedSub / completePeriods : null;
  const validRates = engagementRates.slice(0, completePeriods).filter((r): r is number => r != null);
  let medianRate: number | null = null; let volatility: number | null = null;
  if (validRates.length) {
    const sorted = [...validRates].sort((a, b) => a - b); const mid = Math.floor(sorted.length / 2);
    medianRate = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    const mean = validRates.reduce((a, b) => a + b, 0) / validRates.length;
    volatility = Math.sqrt(validRates.reduce((a, r) => a + (r - mean) ** 2, 0) / validRates.length);
  }
  let zeroStreak: number | null = null;
  if (completePeriods > 0) { zeroStreak = 0; let run = 0;
    for (let i = 0; i < completePeriods; i++) { run = periods[i].engaged === 0 ? run + 1 : 0; zeroStreak = Math.max(zeroStreak, run); } }
  const engagedSeq = periods.slice(0, completePeriods).map((p) => p.engaged);
  const engagedTotal = engagedSeq.reduce((a, b) => a + b, 0);
  const concentration = engagedTotal > 0 ? engagedSeq.reduce((a, b) => a + b * b, 0) / (engagedTotal * engagedTotal) : null;
  const lastSubstitute = substituteShares.slice(0, completePeriods).filter((r): r is number => r != null).pop() ?? null;
  if (cfg.maxSubstituteShare != null && lastSubstitute != null && lastSubstitute > cfg.maxSubstituteShare) problems.push('substitute-share-above-ceiling');
  if (cfg.maxVolatility != null && volatility != null && volatility > cfg.maxVolatility) problems.push('volatility-above-ceiling');
  if (cfg.maxConcentration != null && concentration != null && concentration > cfg.maxConcentration) problems.push('concentration-above-ceiling');
  let state: EngagementCohortV2State = 'judged';
  if (problems.some((p) => !FLOOR_PROBLEMS.includes(p))) {
    state = 'invalid';
  } else if (cfg.minCohortSize == null || cfg.minCompletePeriods == null) {
    state = 'invalid';
    problems.push('gate-not-configured');
  } else if (cohort.size < cfg.minCohortSize) state = 'insufficient-sample';
  else if (completePeriods < cfg.minCompletePeriods) state = 'immature';

  const passed = cfg.enabled && state === 'judged' && problems.length === 0;
  return {
    cohortId: cohort.cohortId, state, size: cohort.size, completePeriods,
    engagementRates, deepShares, deepRates, passiveShares, cumulativeFirstRates,
    firstPeriodRate, lastCompleteRate, lastDeepShare, trend,
    halfAge, halfCensored, peakPeriod, peakTies, substituteShares, substituteCoverage,
    medianRate, volatility, zeroStreak, concentration, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeEngagementCohortsV2(
  cohorts: EngagementCohortV2[],
  cfg: EngagementCohortV2Config,
  nowIso: string,
  declared?: { pooledRates?: Record<number, number> | null; fingerprint?: string | null },
): EngagementCohortV2Summary {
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
    if (cohorts.some((c) => c.tier !== first.tier || c.windowKind !== first.windowKind || c.channel !== first.channel || c.segment !== first.segment)) {
      problems.push('mixed-cohorts');
    }
  }
  const verdicts = cohorts.map((c) => judgeEngagementCohortV2(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: EngagementV2PooledAge[] = [];
  for (let age = 0; age < maxAge; age++) {
    let eligible = 0; let engaged = 0; let deepEngaged = 0; let n = 0; let subNum = 0; let subDen = 0;
    cohorts.forEach((c, i) => {
      const p = c.periods.find((x) => x.period === age);
      if (p?.complete && verdicts[i].state !== 'invalid' && age < verdicts[i].completePeriods) {
        eligible += p.eligible; engaged += p.engaged; deepEngaged += p.deepEngaged; n++;
        if (p.downgradedEngaged != null && p.pausedEngaged != null) { subNum += p.downgradedEngaged + p.pausedEngaged; subDen += p.engaged; }
      }
    });
    pooled.push({
      age, cohorts: n, eligible, engaged, deepEngaged,
      engagementRate: eligible > 0 ? engaged / eligible : null,
      deepShare: engaged > 0 ? deepEngaged / engaged : null,
      substituteShare: subDen > 0 ? subNum / subDen : null,
    });
  }
  if (declared?.pooledRates) {
    for (const [age, r] of Object.entries(declared.pooledRates)) {
      const actual = pooled[Number(age)]?.engagementRate;
      if (actual == null || Math.abs(actual - r) > 1e-9) {
        problems.push(`declared-pooled-mismatch:${age}`);
      }
    }
  }

  const compareAge = cfg.compareAge ?? null;
  const ranking: EngagementCohortV2Summary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null && cohorts.length) {
    const base = cohorts[0];
    const entries: { cohortId: string; rate: number }[] = [];
    cohorts.forEach((c, i) => {
      if (c.tier !== base.tier) { excludedFromCompare.push(`${c.cohortId}:incomparable-tier`); return; }
      if (c.windowKind !== base.windowKind) {
        excludedFromCompare.push(`${c.cohortId}:incomparable-window`); return;
      }
      if (c.channel !== base.channel) { excludedFromCompare.push(`${c.cohortId}:incomparable-channel`); return; }
      if (c.segment !== base.segment) { excludedFromCompare.push(`${c.cohortId}:incomparable-segment`); return; }
      const r = verdicts[i].engagementRates[compareAge];
      if (r == null || compareAge >= verdicts[i].completePeriods) {
        excludedFromCompare.push(`${c.cohortId}:age-not-complete`); return;
      }
      entries.push({ cohortId: c.cohortId, rate: r });
    });
    entries.sort((a, b) => b.rate - a.rate || a.cohortId.localeCompare(b.cohortId));
    entries.forEach((e, i) => {
      const rank = i > 0 && entries[i - 1].rate === e.rate ? ranking[i - 1].rank : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) spread = entries[0].rate - entries[entries.length - 1].rate;
  }

  const fingerprint = fnv1a(JSON.stringify(
    cohorts.map((c) => [
      c.cohortId, c.tier, c.windowKind, c.channel, c.segment, c.size,
      c.periods.map((p) => [p.period, p.eligible, p.engaged, p.deepEngaged, p.passiveOnly, p.firstEngaged, p.complete, p.downgradedEngaged ?? null, p.pausedEngaged ?? null]),
    ]),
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

export function assertEngagementCohortV2Usable(
  verdict: EngagementCohortV2Verdict,
  cfg: EngagementCohortV2Config,
): void {
  if (!cfg.enabled) throw new Error('engagement-cohort-v2 disabled');
  if (!verdict.passed) throw new Error(`engagement-cohort-v2 not passed: ${verdict.state}`);
}
