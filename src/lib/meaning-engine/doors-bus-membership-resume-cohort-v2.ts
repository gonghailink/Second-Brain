// 意义引擎总线会员恢复队列二版片 · 新功能(liudi-new-s6w156-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员恢复队列二版 resume-cohort-v2 口径模型,不真收费、不真开通、
//   不真暂停/恢复/联系任何会员、不碰 D1、不部署。金额不出现不计算,
//   price=null;档位/渠道/客群段只作标签,数值不写死灵活配置。
// - 与一版分工:一版管双对齐(档位+窗类)、逐期首次恢复曲线、再暂停
//   分账、过半/最强;二版补五件——四对齐、替代恢复分账、风险分布、
//   新门槛、合并替代占比。再暂停/续费不冲抵毛曲线,已恢复者
//   再暂停后再恢复不重复进首次恢复分子。判定备齐≠已真恢复≠已收费
//   ≠已送达≠闭环≠验收,不产生权益、不触发扣款。
// - 四对齐才可比:档位 tier+窗类 windowKind+渠道 channel+客群段
//   segment 都相同才进合并与排名,异渠道/异段 incomparable-channel/
//   incomparable-segment 排除点名、合并混口径 mixed-cohorts 点名,
//   缺渠道/缺段 invalid。标签只作标签不带价格。
// - 替代恢复分账:scheduledResumed(预约恢复到期生效)/winbackResumed
//   (召回恢复)逐期可报,报了必须两件齐且和不超当期 resumed,不齐/
//   超界逐期点名;没报恒 null 不猜,覆盖率如实报,合并替代占比按
//   已报完整期加权。预约/召回恢复永不冒充自愿恢复、永不冲抵毛
//   曲线,再暂停分账照一版只露出不冲抵。
// - 风险分布:恢复率中位数(偶数取中间两数均值)、波动=总体标准差、
//   零恢复最长连串(只数完整期)、恢复集中度=逐期恢复量平方和/
//   累计恢复平方;无有效数据/累计恢复零恒 null 不垫。
// - 新门槛(替代占比/波动/集中度上限)未注入不垫判定,注入超限逐件
//   点名且不判 invalid;逐期在停/再暂停链、censored 前缀、合并按年龄
//   加权、样本/成熟门、声明指纹对版、空批不通过、原文标识/金额
//   恒挡照一版口径。用户 AI 与用户同一用户同一开关,不另设口径。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const RESUME_COHORT_V2_WINDOW_KINDS = ['month', 'quarter', 'year'] as const;
export type ResumeCohortV2WindowKind = (typeof RESUME_COHORT_V2_WINDOW_KINDS)[number];

export interface ResumeCohortV2Period {
  period: number;
  /** 期初仍在停且尚未首次恢复人数。 */
  eligible: number;
  /** 本期首次恢复人数。 */
  resumed: number;
  /** 本期恢复后再暂停人数,只分账不冲抵毛曲线。 */
  repaused: number;
  complete: boolean;
  declaredRate?: number | null;
  declaredCumulativeRate?: number | null;
  /** 可选预约恢复件数,须与 winbackResumed 同报且和不超 resumed。 */
  scheduledResumed?: number | null;
  /** 可选召回恢复件数,须与 scheduledResumed 同报且和不超 resumed。 */
  winbackResumed?: number | null;
}

export interface ResumeCohortV2 {
  cohortId: string;
  /** 档位标签,只作标签不带价格。 */
  tier: string;
  /** 渠道标签,只作标签。 */
  channel: string;
  /** 客群段标签,只作标签。 */
  segment: string;
  windowKind: ResumeCohortV2WindowKind;
  windowStartAt: string;
  size: number;
  periods: ResumeCohortV2Period[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  amount?: number | null;
}

export interface ResumeCohortV2Config {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  compareAge?: number | null;
  minLastCumulativeResumeRate?: number | null;
  maxAlternativeShare?: number | null;
  maxVolatility?: number | null;
  maxConcentration?: number | null;
}

export type ResumeCohortV2State = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface ResumeCohortV2Verdict {
  cohortId: string;
  state: ResumeCohortV2State;
  size: number;
  completePeriods: number;
  resumeRates: (number | null)[];
  cumulativeRates: (number | null)[];
  repauseRates: (number | null)[];
  firstPeriodResumeRate: number | null;
  cumulativeResumed: number | null;
  cumulativeRepaused: number | null;
  stillPaused: number | null;
  halfResumeAge: number | null;
  halfResumeCensored: boolean;
  peakResumeAge: number | null;
  peakResumeRate: number | null;
  peakResumeTies: number;
  lastCompleteCumulativeRate: number | null;
  alternativeShares: (number | null)[];
  alternativeShare: number | null;
  alternativeCoverage: number | null;
  medianRate: number | null;
  volatility: number | null;
  zeroStreak: number;
  concentration: number | null;
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledResumeV2Age {
  age: number;
  cohorts: number;
  eligible: number;
  resumed: number;
  repaused: number;
  resumeRate: number | null;
  cumulativeRate: number | null;
  repauseRate: number | null;
  alternativeShare: number | null;
}

export interface ResumeCohortV2Summary {
  cohorts: number;
  judged: number;
  pooled: PooledResumeV2Age[];
  compareAge: number | null;
  ranking: { cohortId: string; cumulativeRate: number; rank: number }[];
  excludedFromCompare: string[];
  spread: number | null;
  pooledAlternativeShare: number | null;
  pooledAlternativeCoverage: number | null;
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

function checkConfig(cfg: ResumeCohortV2Config): void {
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
    [cfg.maxAlternativeShare, 'maxAlternativeShare'],
    [cfg.maxVolatility, 'maxVolatility'],
    [cfg.maxConcentration, 'maxConcentration'],
  ] as const) {
    if (v != null && (!Number.isFinite(v) || v < 0 || v > 1)) throw new Error(`bad config ${name}`);
  }
  if (
    cfg.minLastCumulativeResumeRate != null &&
    (!Number.isFinite(cfg.minLastCumulativeResumeRate) ||
      cfg.minLastCumulativeResumeRate < 0 || cfg.minLastCumulativeResumeRate > 1)
  ) {
    throw new Error('bad config minLastCumulativeResumeRate');
  }
}

export function judgeResumeCohortV2(
  cohort: ResumeCohortV2,
  cfg: ResumeCohortV2Config,
  nowIso: string,
): ResumeCohortV2Verdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.tier) problems.push('missing-tier');
  if (!cohort.channel) problems.push('missing-channel');
  if (!cohort.segment) problems.push('missing-segment');
  if (!RESUME_COHORT_V2_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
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
  let cumulativeRepausedAll = 0;
  periods.forEach((p, i) => {
    if (p.period !== i) problems.push(`period-gap:${p.period}`);
    const eligibleOk = Number.isInteger(p.eligible) && p.eligible >= 0;
    const resumedOk = Number.isInteger(p.resumed) && p.resumed >= 0;
    const repausedOk = Number.isInteger(p.repaused) && p.repaused >= 0;
    if (!eligibleOk) problems.push(`eligible-out-of-range:${p.period}`);
    if (!resumedOk) problems.push(`resumed-out-of-range:${p.period}`);
    if (!repausedOk) problems.push(`repaused-out-of-range:${p.period}`);
    if (eligibleOk && resumedOk && p.resumed > p.eligible) {
      problems.push(`resumed-over-eligible:${p.period}`);
    }
    if (eligibleOk && sizeOk && p.eligible > cohort.size) {
      problems.push(`eligible-over-size:${p.period}`);
    }
    if (i > 0 && eligibleOk) {
      const prev = periods[i - 1];
      if (
        Number.isInteger(prev.eligible) && Number.isInteger(prev.resumed) &&
        p.eligible > prev.eligible - prev.resumed
      ) {
        problems.push(`eligible-exceeds-prior-at-risk:${p.period}`);
      }
    }
    const resumedBefore = cumulative;
    if (resumedOk) cumulative += p.resumed;
    if (repausedOk) {
      if (p.repaused > resumedBefore - cumulativeRepausedAll + (resumedOk ? p.resumed : 0)) {
        problems.push(`repaused-over-currently-resumed:${p.period}`);
      }
      cumulativeRepausedAll += p.repaused;
    }
    if (sizeOk && cumulative > cohort.size) problems.push(`cumulative-over-size:${p.period}`);
    const altA = p.scheduledResumed; const altB = p.winbackResumed;
    if ((altA == null) !== (altB == null)) problems.push(`alternative-incomplete:${p.period}`);
    if (altA != null && altB != null) {
      if (!Number.isInteger(altA) || altA < 0 || !Number.isInteger(altB) || altB < 0) {
        problems.push(`alternative-out-of-range:${p.period}`);
      } else if (resumedOk && altA + altB > p.resumed) {
        problems.push(`alternative-over-resumed:${p.period}`);
      }
    }
    if (p.declaredRate != null) {
      const actual = eligibleOk && resumedOk && p.eligible > 0 ? p.resumed / p.eligible : null;
      if (actual == null || Math.abs(actual - p.declaredRate) > 1e-9) {
        problems.push(`declared-rate-mismatch:${p.period}`);
      }
    }
    if (p.declaredCumulativeRate != null) {
      const actual = sizeOk && resumedOk ? cumulative / cohort.size : null;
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

  const resumeRates: (number | null)[] = [];
  const cumulativeRates: (number | null)[] = [];
  const repauseRates: (number | null)[] = [];
  let running = 0;
  let runningRepaused = 0;
  periods.forEach((p, i) => {
    const valid =
      Number.isInteger(p.eligible) && p.eligible >= 0 &&
      Number.isInteger(p.resumed) && p.resumed >= 0 && p.resumed <= p.eligible &&
      Number.isInteger(p.repaused) && p.repaused >= 0;
    const inComplete = i < completePeriods && valid;
    const resumedBefore = running;
    if (inComplete) { running += p.resumed; runningRepaused += p.repaused; }
    resumeRates.push(inComplete && p.eligible > 0 ? p.resumed / p.eligible : null);
    cumulativeRates.push(inComplete && sizeOk ? running / cohort.size : null);
    const repauseDenom = resumedBefore - (runningRepaused - (inComplete ? p.repaused : 0)) + (inComplete ? p.resumed : 0);
    repauseRates.push(inComplete && repauseDenom > 0 ? p.repaused / repauseDenom : null);
  });

  let halfResumeAge: number | null = null;
  for (let i = 0; i < completePeriods; i++) {
    if (cumulativeRates[i] != null && cumulativeRates[i]! >= 0.5) { halfResumeAge = i; break; }
  }
  const halfResumeCensored = halfResumeAge == null && completePeriods > 0;

  let peakResumeAge: number | null = null;
  let peakResumeRate: number | null = null;
  let peakResumeTies = 0;
  resumeRates.forEach((r, i) => {
    if (r == null) return;
    if (peakResumeRate == null || r > peakResumeRate) {
      peakResumeRate = r; peakResumeAge = i; peakResumeTies = 1;
    } else if (r === peakResumeRate) peakResumeTies++;
  });

  const firstPeriodResumeRate = completePeriods > 0 ? resumeRates[0] : null;
  const cumulativeResumed = completePeriods > 0 ? running : null;
  const cumulativeRepaused = completePeriods > 0 ? runningRepaused : null;
  const stillPaused = completePeriods > 0 && sizeOk ? cohort.size - running : null;
  const lastCompleteCumulativeRate =
    completePeriods > 0 ? cumulativeRates[completePeriods - 1] : null;

  const alternativeShares: (number | null)[] = periods.map((p, i) => {
    if (i >= completePeriods || p.scheduledResumed == null || p.winbackResumed == null || p.resumed <= 0) return null;
    return (p.scheduledResumed + p.winbackResumed) / p.resumed;
  });
  let altNum = 0; let altDen = 0; let altReported = 0;
  periods.forEach((p, i) => {
    if (i >= completePeriods) return;
    if (p.scheduledResumed != null && p.winbackResumed != null) {
      altReported++; altNum += p.scheduledResumed + p.winbackResumed; altDen += p.resumed;
    }
  });
  const alternativeShare = altDen > 0 ? altNum / altDen : null;
  const alternativeCoverage = completePeriods > 0 ? altReported / completePeriods : null;
  const validRates = resumeRates.filter((r): r is number => r != null);
  let medianRate: number | null = null;
  let volatility: number | null = null;
  if (validRates.length) {
    const sorted = [...validRates].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    medianRate = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    const mean = validRates.reduce((s, r) => s + r, 0) / validRates.length;
    volatility = Math.sqrt(validRates.reduce((s, r) => s + (r - mean) ** 2, 0) / validRates.length);
  }
  let zeroStreak = 0; let curZero = 0;
  periods.forEach((p, i) => {
    if (i < completePeriods && p.resumed === 0) { curZero++; zeroStreak = Math.max(zeroStreak, curZero); }
    else curZero = 0;
  });
  const concentration = cumulativeResumed != null && cumulativeResumed > 0
    ? periods.slice(0, completePeriods).reduce((s, p) => s + p.resumed ** 2, 0) / cumulativeResumed ** 2
    : null;
  const thresholdProblems: string[] = [];
  if (cfg.maxAlternativeShare != null && alternativeShare != null && alternativeShare > cfg.maxAlternativeShare) thresholdProblems.push('alternative-share-over-limit');
  if (cfg.maxVolatility != null && volatility != null && volatility > cfg.maxVolatility) thresholdProblems.push('volatility-over-limit');
  if (cfg.maxConcentration != null && concentration != null && concentration > cfg.maxConcentration) thresholdProblems.push('concentration-over-limit');
  problems.push(...thresholdProblems);

  if (
    cfg.minLastCumulativeResumeRate != null && lastCompleteCumulativeRate != null &&
    lastCompleteCumulativeRate < cfg.minLastCumulativeResumeRate
  ) {
    problems.push('last-cumulative-under-limit');
  }

  let state: ResumeCohortV2State = 'judged';
  const nonInvalid = new Set(['last-cumulative-under-limit', ...thresholdProblems]);
  if (problems.some((p) => !nonInvalid.has(p))) {
    state = 'invalid';
  } else if (cfg.minCohortSize == null || cfg.minCompletePeriods == null) {
    state = 'invalid';
    problems.push('gate-not-configured');
  } else if (cohort.size < cfg.minCohortSize) state = 'insufficient-sample';
  else if (completePeriods < cfg.minCompletePeriods) state = 'immature';

  const passed = cfg.enabled && state === 'judged' && problems.length === 0;
  return {
    cohortId: cohort.cohortId, state, size: cohort.size, completePeriods,
    resumeRates, cumulativeRates, repauseRates, firstPeriodResumeRate,
    cumulativeResumed, cumulativeRepaused, stillPaused,
    halfResumeAge, halfResumeCensored,
    peakResumeAge, peakResumeRate, peakResumeTies,
    lastCompleteCumulativeRate,
    alternativeShares, alternativeShare, alternativeCoverage,
    medianRate, volatility, zeroStreak, concentration, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeResumeCohortsV2(
  cohorts: ResumeCohortV2[],
  cfg: ResumeCohortV2Config,
  nowIso: string,
  declared?: { pooledCumulativeRates?: Record<number, number> | null; fingerprint?: string | null },
): ResumeCohortV2Summary {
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
  const verdicts = cohorts.map((c) => judgeResumeCohortV2(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledResumeV2Age[] = [];
  for (let age = 0; age < maxAge; age++) {
    let eligible = 0; let resumed = 0; let repaused = 0; let n = 0;
    let cumulativeResumed = 0; let cumulativeSize = 0; let repauseDenom = 0;
    let altNumAge = 0; let altDenAge = 0;
    cohorts.forEach((c, i) => {
      if (verdicts[i].state === 'invalid' || age >= verdicts[i].completePeriods) return;
      const p = c.periods.find((x) => x.period === age);
      if (!p?.complete) return;
      eligible += p.eligible;
      resumed += p.resumed;
      repaused += p.repaused;
      n++;
      cumulativeSize += c.size;
      let resumedBefore = 0; let repausedBefore = 0;
      for (const q of c.periods) {
        if (q.period < age && q.period < verdicts[i].completePeriods) {
          resumedBefore += q.resumed; repausedBefore += q.repaused;
        }
        if (q.period <= age && q.period < verdicts[i].completePeriods) cumulativeResumed += q.resumed;
      }
      repauseDenom += resumedBefore - repausedBefore + p.resumed;
      if (p.scheduledResumed != null && p.winbackResumed != null) {
        altNumAge += p.scheduledResumed + p.winbackResumed; altDenAge += p.resumed;
      }
    });
    pooled.push({
      age, cohorts: n, eligible, resumed, repaused,
      resumeRate: eligible > 0 ? resumed / eligible : null,
      cumulativeRate: cumulativeSize > 0 ? cumulativeResumed / cumulativeSize : null,
      repauseRate: repauseDenom > 0 ? repaused / repauseDenom : null,
      alternativeShare: altDenAge > 0 ? altNumAge / altDenAge : null,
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
  const ranking: ResumeCohortV2Summary['ranking'] = [];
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
    cohorts.map((c) => [c.cohortId, c.tier, c.channel, c.segment, c.windowKind, c.size,
      c.periods.map((p) => [p.period, p.eligible, p.resumed, p.repaused, p.complete, p.scheduledResumed ?? null, p.winbackResumed ?? null])]),
  ));
  if (declared?.fingerprint != null && declared.fingerprint !== fingerprint) {
    problems.push('declared-fingerprint-mismatch');
  }
  let pooledAltNum = 0; let pooledAltDen = 0; let pooledAltReported = 0; let pooledComplete = 0;
  cohorts.forEach((c, i) => {
    c.periods.forEach((p) => {
      if (p.period >= verdicts[i].completePeriods || verdicts[i].state === 'invalid') return;
      pooledComplete++;
      if (p.scheduledResumed != null && p.winbackResumed != null) {
        pooledAltReported++; pooledAltNum += p.scheduledResumed + p.winbackResumed; pooledAltDen += p.resumed;
      }
    });
  });
  const pooledAlternativeShare = pooledAltDen > 0 ? pooledAltNum / pooledAltDen : null;
  const pooledAlternativeCoverage = pooledComplete > 0 ? pooledAltReported / pooledComplete : null;
  const judged = verdicts.filter((v) => v.state === 'judged').length;
  const passed = cfg.enabled && cohorts.length > 0 && problems.length === 0 && judged === cohorts.length;
  return {
    cohorts: cohorts.length, judged, pooled, compareAge, ranking,
    excludedFromCompare, spread, pooledAlternativeShare, pooledAlternativeCoverage, problems, fingerprint,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertResumeCohortV2Usable(verdict: ResumeCohortV2Verdict, cfg: ResumeCohortV2Config): void {
  if (!cfg.enabled) throw new Error('resume-cohort-v2 disabled');
  if (!verdict.passed) throw new Error(`resume-cohort-v2 not passed: ${verdict.state}`);
}
