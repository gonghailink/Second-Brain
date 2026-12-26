// 意义引擎总线会员降级队列二版片 · 新功能(liudi-new-s6w154-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员降级队列二版 downgrade-cohort-v2 口径模型,不真收费、不真
//   开通、不真降级/联系任何会员、不碰 D1、不部署。金额不出现
//   不计算,price=null;档位/渠道/客群段只作标签,数值不写死。
// - 与一版分工:一版管三对齐(起始档+目标档+窗类)、逐期首次降级
//   曲线、过半/最强;二版补五件——五对齐、替代降级分账、风险
//   分布、新门槛、合并替代占比。再升级/续费/召回不冲抵毛曲线,
//   已降级者再降更低档不重复进首次降级分子。判定备齐≠已真
//   降级≠已收费≠已送达≠闭环≠验收,不产生权益、不触发扣款。
// - 五对齐才可比:起始档 fromTier+目标档 toTier+窗类 windowKind
//   +渠道 channel+客群段 segment 都相同才进合并与排名,异渠道/
//   异段 incomparable-channel/incomparable-segment 排除点名、
//   合并混口径 mixed-cohorts 点名,缺渠道/缺段 invalid。
// - 替代降级分账:scheduledDowngraded(预约降级到期生效)/
//   immediateDowngraded(立即降级)逐期可报,报了必须两件齐且和
//   不超当期 downgraded,不齐/超界逐期点名;没报恒 null 不猜,
//   覆盖率如实报,合并替代占比按已报完整期加权。预约/立即降级
//   永不冒充自愿留存、永不冲抵毛曲线。
// - 风险分布:逐期降级率中位数(偶数取中间两数均值)、波动=
//   总体标准差、零降级最长连串(只数完整期)、降级集中度=
//   逐期降级量平方和/累计降级平方;无有效数据恒 null 不垫。
// - 新门槛(替代占比/波动/集中度上限)未注入不垫判定,注入超限
//   逐件点名且不判 invalid;逐期在险链、censored 前缀、合并按
//   年龄加权、样本/成熟门、声明指纹对版、空批不通过、原文
//   标识/金额恒挡照一版口径。用户 AI 与用户同一开关。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const DOWNGRADE_COHORT_V2_WINDOW_KINDS = ['month', 'quarter', 'year'] as const;
export type DowngradeCohortV2WindowKind = (typeof DOWNGRADE_COHORT_V2_WINDOW_KINDS)[number];

export interface DowngradeCohortV2Period {
  period: number;
  /** 期初尚未首次降级且仍在册人数。 */
  eligible: number;
  /** 本期首次降级人数。 */
  downgraded: number;
  complete: boolean;
  /** 可选声明逐期降级率,须与 downgraded/eligible 重算对版。 */
  declaredRate?: number | null;
  /** 可选声明累计降级率,须与累计降级人数/size 重算对版。 */
  declaredCumulativeRate?: number | null;
  /** 可选预约降级件数,须与 immediateDowngraded 同报且和不超 downgraded。 */
  scheduledDowngraded?: number | null;
  /** 可选立即降级件数,须与 scheduledDowngraded 同报且和不超 downgraded。 */
  immediateDowngraded?: number | null;
}

export interface DowngradeCohortV2 {
  cohortId: string;
  /** 起始档标签,只作标签不带价格。 */
  fromTier: string;
  /** 降级目标档标签,只作标签不带价格,须与起始档不同。 */
  toTier: string;
  windowKind: DowngradeCohortV2WindowKind;
  channel?: string | null;
  segment?: string | null;
  windowStartAt: string;
  size: number;
  periods: DowngradeCohortV2Period[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  amount?: number | null;
}

export interface DowngradeCohortV2Config {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  compareAge?: number | null;
  maxLastCumulativeDowngradeRate?: number | null;
  maxAlternativeShare?: number | null;
  maxVolatility?: number | null;
  maxConcentration?: number | null;
}

export type DowngradeCohortV2State = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface DowngradeCohortV2Verdict {
  cohortId: string;
  state: DowngradeCohortV2State;
  size: number;
  completePeriods: number;
  /** 逐期降级率=downgraded/eligible,eligible 零或 censored 恒 null。 */
  downgradeRates: (number | null)[];
  /** 逐期累计降级率=累计降级人数/size,censored 恒 null。 */
  cumulativeRates: (number | null)[];
  firstPeriodDowngradeRate: number | null;
  /** 末完整期累计首次降级人数,无完整期恒 null。 */
  cumulativeDowngraded: number | null;
  halfDowngradeAge: number | null;
  halfDowngradeCensored: boolean;
  peakDowngradeAge: number | null;
  peakDowngradeRate: number | null;
  peakDowngradeTies: number;
  lastCompleteCumulativeRate: number | null;
  /** 逐期替代降级占比=(预约+立即)/downgraded,未报/零降级/censored 恒 null。 */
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

export interface PooledDowngradeV2Age {
  age: number;
  cohorts: number;
  eligible: number;
  downgraded: number;
  downgradeRate: number | null;
  cumulativeRate: number | null;
  alternativeShare: number | null;
}

export interface DowngradeCohortV2Summary {
  cohorts: number;
  judged: number;
  pooled: PooledDowngradeV2Age[];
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

function checkConfig(cfg: DowngradeCohortV2Config): void {
  for (const [v, name] of [
    [cfg.minCohortSize, 'minCohortSize'],
    [cfg.minCompletePeriods, 'minCompletePeriods'],
  ] as const) {
    if (v != null && (!Number.isInteger(v) || v <= 0)) throw new Error(`bad config ${name}`);
  }
  if (cfg.compareAge != null && (!Number.isInteger(cfg.compareAge) || cfg.compareAge < 0)) {
    throw new Error('bad config compareAge');
  }
  if (
    cfg.maxLastCumulativeDowngradeRate != null &&
    (!Number.isFinite(cfg.maxLastCumulativeDowngradeRate) ||
      cfg.maxLastCumulativeDowngradeRate < 0 || cfg.maxLastCumulativeDowngradeRate > 1)
  ) {
    throw new Error('bad config maxLastCumulativeDowngradeRate');
  }
  for (const [v, name] of [
    [cfg.maxAlternativeShare, 'maxAlternativeShare'],
    [cfg.maxVolatility, 'maxVolatility'],
    [cfg.maxConcentration, 'maxConcentration'],
  ] as const) {
    if (v != null && (!Number.isFinite(v) || v < 0 || v > 1)) throw new Error(`bad config ${name}`);
  }
}

export function judgeDowngradeCohortV2(
  cohort: DowngradeCohortV2,
  cfg: DowngradeCohortV2Config,
  nowIso: string,
): DowngradeCohortV2Verdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.fromTier) problems.push('missing-from-tier');
  if (!cohort.toTier) problems.push('missing-to-tier');
  else if (cohort.fromTier && cohort.toTier === cohort.fromTier) problems.push('to-tier-same-as-from');
  if (!cohort.channel) problems.push('missing-channel');
  if (!cohort.segment) problems.push('missing-segment');
  if (!DOWNGRADE_COHORT_V2_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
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
  periods.forEach((p, i) => {
    if (p.period !== i) problems.push(`period-gap:${p.period}`);
    const eligibleOk = Number.isInteger(p.eligible) && p.eligible >= 0;
    const downgradedOk = Number.isInteger(p.downgraded) && p.downgraded >= 0;
    if (!eligibleOk) problems.push(`eligible-out-of-range:${p.period}`);
    if (!downgradedOk) problems.push(`downgraded-out-of-range:${p.period}`);
    if (eligibleOk && downgradedOk && p.downgraded > p.eligible) {
      problems.push(`downgraded-over-eligible:${p.period}`);
    }
    if (eligibleOk && sizeOk && p.eligible > cohort.size) {
      problems.push(`eligible-over-size:${p.period}`);
    }
    if (i > 0 && eligibleOk) {
      const prev = periods[i - 1];
      if (
        Number.isInteger(prev.eligible) && Number.isInteger(prev.downgraded) &&
        p.eligible > prev.eligible - prev.downgraded
      ) {
        problems.push(`eligible-exceeds-prior-at-risk:${p.period}`);
      }
    }
    if (downgradedOk) cumulative += p.downgraded;
    if (sizeOk && cumulative > cohort.size) problems.push(`cumulative-over-size:${p.period}`);
    if (p.declaredRate != null) {
      const actual = eligibleOk && downgradedOk && p.eligible > 0 ? p.downgraded / p.eligible : null;
      if (actual == null || Math.abs(actual - p.declaredRate) > 1e-9) {
        problems.push(`declared-rate-mismatch:${p.period}`);
      }
    }
    if (p.declaredCumulativeRate != null) {
      const actual = sizeOk && downgradedOk ? cumulative / cohort.size : null;
      if (actual == null || Math.abs(actual - p.declaredCumulativeRate) > 1e-9) {
        problems.push(`declared-cumulative-mismatch:${p.period}`);
      }
    }
    const subS = p.scheduledDowngraded; const subI = p.immediateDowngraded;
    if ((subS == null) !== (subI == null)) problems.push(`alternative-incomplete:${p.period}`);
    if (subS != null && subI != null) {
      const subOk = Number.isInteger(subS) && subS >= 0 && Number.isInteger(subI) && subI >= 0;
      if (!subOk) problems.push(`alternative-out-of-range:${p.period}`);
      else if (downgradedOk && subS + subI > p.downgraded) problems.push(`alternative-over-downgraded:${p.period}`);
    }
    if (!p.complete) seenCensored = true;
    else if (seenCensored) problems.push(`complete-after-censored:${p.period}`);
  });

  let completePeriods = 0;
  for (const p of periods) {
    if (p.period === completePeriods && p.complete) completePeriods++;
    else break;
  }

  const downgradeRates: (number | null)[] = [];
  const cumulativeRates: (number | null)[] = [];
  let running = 0;
  periods.forEach((p, i) => {
    const valid =
      Number.isInteger(p.eligible) && p.eligible >= 0 &&
      Number.isInteger(p.downgraded) && p.downgraded >= 0 && p.downgraded <= p.eligible;
    if (i < completePeriods && valid) running += p.downgraded;
    downgradeRates.push(i < completePeriods && valid && p.eligible > 0 ? p.downgraded / p.eligible : null);
    cumulativeRates.push(i < completePeriods && valid && sizeOk ? running / cohort.size : null);
  });

  let halfDowngradeAge: number | null = null;
  for (let i = 0; i < completePeriods; i++) {
    if (cumulativeRates[i] != null && cumulativeRates[i]! >= 0.5) { halfDowngradeAge = i; break; }
  }
  const halfDowngradeCensored = halfDowngradeAge == null && completePeriods > 0;

  let peakDowngradeAge: number | null = null;
  let peakDowngradeRate: number | null = null;
  let peakDowngradeTies = 0;
  downgradeRates.forEach((r, i) => {
    if (r == null) return;
    if (peakDowngradeRate == null || r > peakDowngradeRate) {
      peakDowngradeRate = r; peakDowngradeAge = i; peakDowngradeTies = 1;
    } else if (r === peakDowngradeRate) peakDowngradeTies++;
  });

  const firstPeriodDowngradeRate = completePeriods > 0 ? downgradeRates[0] : null;
  const cumulativeDowngraded = completePeriods > 0 ? running : null;
  const lastCompleteCumulativeRate =
    completePeriods > 0 ? cumulativeRates[completePeriods - 1] : null;

  const alternativeShares: (number | null)[] = periods.map((p, i) =>
    i < completePeriods && p.scheduledDowngraded != null && p.immediateDowngraded != null &&
    Number.isInteger(p.scheduledDowngraded) && Number.isInteger(p.immediateDowngraded) &&
    p.scheduledDowngraded >= 0 && p.immediateDowngraded >= 0 &&
    p.scheduledDowngraded + p.immediateDowngraded <= p.downgraded && p.downgraded > 0
      ? (p.scheduledDowngraded + p.immediateDowngraded) / p.downgraded : null);
  let altNum = 0; let altDen = 0; let altReported = 0;
  periods.forEach((p, i) => {
    if (i >= completePeriods) return;
    if (p.scheduledDowngraded != null && p.immediateDowngraded != null &&
        Number.isInteger(p.scheduledDowngraded) && Number.isInteger(p.immediateDowngraded) &&
        p.scheduledDowngraded >= 0 && p.immediateDowngraded >= 0 &&
        p.scheduledDowngraded + p.immediateDowngraded <= p.downgraded) {
      altNum += p.scheduledDowngraded + p.immediateDowngraded; altDen += p.downgraded; altReported++;
    }
  });
  const alternativeShare = altDen > 0 ? altNum / altDen : null;
  const alternativeCoverage = completePeriods > 0 ? altReported / completePeriods : null;
  const validRates = downgradeRates.filter((r): r is number => r != null);
  let medianRate: number | null = null;
  let volatility: number | null = null;
  if (validRates.length) {
    const sorted = [...validRates].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    medianRate = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    const mean = validRates.reduce((a, r) => a + r, 0) / validRates.length;
    volatility = Math.sqrt(validRates.reduce((a, r) => a + (r - mean) ** 2, 0) / validRates.length);
  }
  let zeroStreak = 0; let zeroRun = 0;
  for (let i = 0; i < completePeriods; i++) {
    if (periods[i].downgraded === 0) { zeroRun++; zeroStreak = Math.max(zeroStreak, zeroRun); }
    else zeroRun = 0;
  }
  const downgradedTotal = periods.slice(0, completePeriods).reduce((a, p) => a + (Number.isInteger(p.downgraded) && p.downgraded > 0 ? p.downgraded : 0), 0);
  const concentration = downgradedTotal > 0
    ? periods.slice(0, completePeriods).reduce((a, p) => a + (Number.isInteger(p.downgraded) && p.downgraded > 0 ? p.downgraded ** 2 : 0), 0) / downgradedTotal ** 2
    : null;
  if (cfg.maxAlternativeShare != null && alternativeShare != null && alternativeShare > cfg.maxAlternativeShare) {
    problems.push('alternative-share-above-ceiling');
  }
  if (cfg.maxVolatility != null && volatility != null && volatility > cfg.maxVolatility) {
    problems.push('volatility-above-ceiling');
  }
  if (cfg.maxConcentration != null && concentration != null && concentration > cfg.maxConcentration) {
    problems.push('concentration-above-ceiling');
  }

  if (
    cfg.maxLastCumulativeDowngradeRate != null && lastCompleteCumulativeRate != null &&
    lastCompleteCumulativeRate > cfg.maxLastCumulativeDowngradeRate
  ) {
    problems.push('last-cumulative-over-limit');
  }

  let state: DowngradeCohortV2State = 'judged';
  const ceilingProblems = ['last-cumulative-over-limit', 'alternative-share-above-ceiling',
    'volatility-above-ceiling', 'concentration-above-ceiling'];
  if (problems.some((p) => !ceilingProblems.includes(p))) {
    state = 'invalid';
  } else if (cfg.minCohortSize == null || cfg.minCompletePeriods == null) {
    state = 'invalid';
    problems.push('gate-not-configured');
  } else if (cohort.size < cfg.minCohortSize) state = 'insufficient-sample';
  else if (completePeriods < cfg.minCompletePeriods) state = 'immature';

  const passed = cfg.enabled && state === 'judged' && problems.length === 0;
  return {
    cohortId: cohort.cohortId, state, size: cohort.size, completePeriods,
    downgradeRates, cumulativeRates, firstPeriodDowngradeRate, cumulativeDowngraded,
    halfDowngradeAge, halfDowngradeCensored,
    peakDowngradeAge, peakDowngradeRate, peakDowngradeTies,
    lastCompleteCumulativeRate, alternativeShares, alternativeShare, alternativeCoverage,
    medianRate, volatility, zeroStreak, concentration, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeDowngradeCohortsV2(
  cohorts: DowngradeCohortV2[],
  cfg: DowngradeCohortV2Config,
  nowIso: string,
  declared?: { pooledCumulativeRates?: Record<number, number> | null; fingerprint?: string | null },
): DowngradeCohortV2Summary {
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
    if (cohorts.some((c) => c.fromTier !== first.fromTier || c.toTier !== first.toTier || c.windowKind !== first.windowKind || c.channel !== first.channel || c.segment !== first.segment)) {
      problems.push('mixed-cohorts');
    }
  }
  const verdicts = cohorts.map((c) => judgeDowngradeCohortV2(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledDowngradeV2Age[] = [];
  for (let age = 0; age < maxAge; age++) {
    let eligible = 0; let downgraded = 0; let n = 0;
    let cumulativeDowngraded = 0; let cumulativeSize = 0;
    let subNum = 0; let subDen = 0;
    cohorts.forEach((c, i) => {
      if (verdicts[i].state === 'invalid' || age >= verdicts[i].completePeriods) return;
      const p = c.periods.find((x) => x.period === age);
      if (!p?.complete) return;
      eligible += p.eligible;
      downgraded += p.downgraded;
      if (p.scheduledDowngraded != null && p.immediateDowngraded != null) {
        subNum += p.scheduledDowngraded + p.immediateDowngraded; subDen += p.downgraded;
      }
      n++;
      cumulativeSize += c.size;
      for (const q of c.periods) {
        if (q.period <= age && q.period < verdicts[i].completePeriods) cumulativeDowngraded += q.downgraded;
      }
    });
    pooled.push({
      age, cohorts: n, eligible, downgraded,
      downgradeRate: eligible > 0 ? downgraded / eligible : null,
      cumulativeRate: cumulativeSize > 0 ? cumulativeDowngraded / cumulativeSize : null,
      alternativeShare: subDen > 0 ? subNum / subDen : null,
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
  const ranking: DowngradeCohortV2Summary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null && cohorts.length) {
    const base = cohorts[0];
    const entries: { cohortId: string; cumulativeRate: number }[] = [];
    cohorts.forEach((c, i) => {
      if (c.fromTier !== base.fromTier) { excludedFromCompare.push(`${c.cohortId}:incomparable-tier`); return; }
      if (c.toTier !== base.toTier) { excludedFromCompare.push(`${c.cohortId}:incomparable-target`); return; }
      if (c.windowKind !== base.windowKind) { excludedFromCompare.push(`${c.cohortId}:incomparable-window`); return; }
      if (c.channel !== base.channel) { excludedFromCompare.push(`${c.cohortId}:incomparable-channel`); return; }
      if (c.segment !== base.segment) { excludedFromCompare.push(`${c.cohortId}:incomparable-segment`); return; }
      const rate = verdicts[i].cumulativeRates[compareAge];
      if (rate == null || compareAge >= verdicts[i].completePeriods) {
        excludedFromCompare.push(`${c.cohortId}:age-not-complete`); return;
      }
      entries.push({ cohortId: c.cohortId, cumulativeRate: rate });
    });
    entries.sort((a, b) => a.cumulativeRate - b.cumulativeRate || a.cohortId.localeCompare(b.cohortId));
    entries.forEach((e, i) => {
      const rank = i > 0 && entries[i - 1].cumulativeRate === e.cumulativeRate
        ? ranking[i - 1].rank : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      spread = entries[entries.length - 1].cumulativeRate - entries[0].cumulativeRate;
    }
  }

  const fingerprint = fnv1a(JSON.stringify(
    cohorts.map((c) => [c.cohortId, c.fromTier, c.toTier, c.windowKind, c.channel, c.segment, c.size,
      c.periods.map((p) => [p.period, p.eligible, p.downgraded, p.complete, p.scheduledDowngraded ?? null, p.immediateDowngraded ?? null])]),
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

export function assertDowngradeCohortV2Usable(verdict: DowngradeCohortV2Verdict, cfg: DowngradeCohortV2Config): void {
  if (!cfg.enabled) throw new Error('downgrade-cohort-v2 disabled');
  if (!verdict.passed) throw new Error(`downgrade-cohort-v2 not passed: ${verdict.state}`);
}
