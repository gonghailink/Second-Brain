// 意义引擎总线会员流失队列二版片 · 新功能(liudi-new-s6w129-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员流失队列 churn-cohort 二版口径模型,不真收费、不真开通、
//   不真追踪用户、不碰 D1、不部署。金额不出现不计算,price=null。
// - 与流失队列一版分工:一版管多队列毛流失曲线本身(累计/风险率/
//   过半/峰值);二版在一版曲线之上补四件一版没有的——档位对齐、
//   流失成因分账(主动/被动/未知)、召回分账不冲抵毛曲线、
//   分位年龄与累计率置信区间。曲线判定备齐≠已真流失≠已收费≠
//   已送达,不产生任何权益、不触发扣款或挽留动作。
// - 双对齐才可比:档位 tier 与窗类 windowKind 都相同才进合并与
//   排名;异档/异窗逐件点名 incomparable 排除,合并混口径点名
//   mixed-cohorts,不拿免费档比高级档、不拿日队列比月队列。
//   档位只作标签不带价格,数值不写死。
// - 逐期增量登记:churned=该期新流失,累计=前缀和恒单调,累计超
//   规模逐期点名;声明累计与前缀和对版。期初在险=size-上期累计,
//   风险率=增量/期初在险,在险零恒 null 不垫。complete 须构成
//   前缀,censored 后报 complete 恒挡,censored 期率恒 null。
// - 成因分账:每期可报 voluntary/involuntary/unknown 三分,报了
//   必须三件齐且和=churned,不齐/对不上逐期点名;没报该期成因
//   恒 null 不猜。累计成因占比只按已报完整期算,已报覆盖率
//   (已报增量/末完整期累计)如实报,覆盖不足不冒充全量成因。
//   被动流失占比上限配置注入,未注入恒 null 不垫判定,超限点名。
// - 召回分账:reactivated 逐期登记回流人数,累计回流不得超累计
//   流失,超了逐期点名;毛累计流失永不被召回冲抵,净在册=
//   size-毛累计+累计回流只作分账露出,回流率=累计回流/毛累计,
//   毛累计零恒 null。
// - 分位年龄:累计率首达 25%/50%/75% 的完整期年龄,未达恒 null
//   明标 censored(观察窗内未达≠永不达),不外推。峰值风险期
//   并列取最早并点名并列数;首期占比=第0期增量/末完整期累计,
//   累计零恒 null。风险趋势=末完整期风险率-首完整期风险率,
//   任一端 null 恒 null,不拿单期冒充趋势。
// - 置信区间:末完整期累计率 Wilson 区间,z 配置注入,未注入恒
//   null 不垫;z 须正数。区间只报不确定性,不改判定。
// - 合并按年龄加权:同档同窗完整队列累计合计/size 合计、合并
//   风险率=增量合计/期初在险合计,不简单平均;该年龄无参与队列
//   合并率恒 null,参与数/分母/增量如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整
//   且双对齐的队列,排除逐件点名;累计率低者靠前并列同名次,
//   极差=max-min,参与不足两个恒 null;每名次附与合并率之差,
//   合并率 null 时差恒 null。
// - 样本与成熟门:最小规模与最少完整期配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed
//   恒 false。末期累计率上限与逐期风险率上限配置注入,未注入
//   不垫判定,超限逐期点名,不四舍五入凑过线。
// - 声明合并累计率/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标,不冒充签名。原文标识/金额恒挡不进账。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const CHURN_COHORT_V2_WINDOW_KINDS = ['day', 'week', 'month'] as const;
export type ChurnCohortV2WindowKind = (typeof CHURN_COHORT_V2_WINDOW_KINDS)[number];

export interface ChurnCohortV2Period {
  period: number;
  churned: number;
  complete: boolean;
  declaredCumulative?: number | null;
  voluntary?: number | null;
  involuntary?: number | null;
  unknownReason?: number | null;
  reactivated?: number | null;
}

export interface ChurnCohortV2 {
  cohortId: string;
  tier: string;
  windowKind: ChurnCohortV2WindowKind;
  windowStartAt: string;
  size: number;
  periods: ChurnCohortV2Period[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  rawAmount?: number | null;
}

export interface ChurnCohortV2Config {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  maxHazardPerPeriod?: number | null;
  compareAge?: number | null;
  maxLastPeriodCumulativeRate?: number | null;
  maxInvoluntaryShare?: number | null;
  wilsonZ?: number | null;
}

export type ChurnCohortV2State = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface ChurnCohortV2Verdict {
  cohortId: string;
  tier: string;
  state: ChurnCohortV2State;
  size: number;
  completePeriods: number;
  cumulative: (number | null)[];
  cumulativeRates: (number | null)[];
  hazards: (number | null)[];
  impliedRetained: number | null;
  quartile25Age: number | null;
  halfChurnAge: number | null;
  quartile75Age: number | null;
  quantileCensored: { q25: boolean; half: boolean; q75: boolean };
  peakHazardAge: number | null;
  peakHazard: number | null;
  peakHazardTies: number;
  firstPeriodShare: number | null;
  hazardTrend: number | null;
  lastCompleteCumulativeRate: number | null;
  wilsonInterval: { low: number; high: number } | null;
  reasonShares: { voluntary: number; involuntary: number; unknown: number } | null;
  reasonCoverage: number | null;
  cumulativeReactivated: number | null;
  reactivationRate: number | null;
  netRetained: number | null;
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledChurnV2Age {
  age: number;
  cohorts: number;
  denominator: number;
  cumulative: number;
  churnedInPeriod: number;
  atRiskStart: number;
  cumulativeRate: number | null;
  hazard: number | null;
}

export interface ChurnCohortV2Summary {
  cohorts: number;
  judged: number;
  pooled: PooledChurnV2Age[];
  compareAge: number | null;
  ranking: { cohortId: string; cumulativeRate: number; rank: number; deltaVsPooled: number | null }[];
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

function checkConfig(cfg: ChurnCohortV2Config): void {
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
    [cfg.maxHazardPerPeriod, 'maxHazardPerPeriod'],
    [cfg.maxLastPeriodCumulativeRate, 'maxLastPeriodCumulativeRate'],
    [cfg.maxInvoluntaryShare, 'maxInvoluntaryShare'],
  ] as const) {
    if (v != null && (!Number.isFinite(v) || v < 0 || v > 1)) throw new Error(`bad config ${name}`);
  }
  if (cfg.wilsonZ != null && (!Number.isFinite(cfg.wilsonZ) || cfg.wilsonZ <= 0)) {
    throw new Error('bad config wilsonZ');
  }
}

const LIMIT_PROBLEMS = ['hazard-over-limit', 'last-period-cumulative-over-limit', 'involuntary-share-over-limit'];

export function judgeChurnCohortV2(
  cohort: ChurnCohortV2,
  cfg: ChurnCohortV2Config,
  nowIso: string,
): ChurnCohortV2Verdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.tier) problems.push('missing-tier');
  if (!CHURN_COHORT_V2_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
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
  let running = 0;
  let runningReactivated = 0;
  periods.forEach((p, i) => {
    if (p.period !== i) problems.push(`period-gap:${p.period}`);
    const churnedOk = Number.isInteger(p.churned) && p.churned >= 0;
    if (!churnedOk) {
      problems.push(`churned-out-of-range:${p.period}`);
    } else {
      running += p.churned;
      if (sizeOk && running > cohort.size) problems.push(`cumulative-over-size:${p.period}`);
      if (p.declaredCumulative != null && p.declaredCumulative !== running) {
        problems.push(`declared-cumulative-mismatch:${p.period}`);
      }
      const parts = [p.voluntary, p.involuntary, p.unknownReason];
      const reported = parts.filter((v) => v != null).length;
      if (reported > 0 && reported < 3) problems.push(`reason-split-incomplete:${p.period}`);
      else if (reported === 3) {
        if (parts.some((v) => !Number.isInteger(v) || (v as number) < 0)) {
          problems.push(`reason-split-out-of-range:${p.period}`);
        } else if ((p.voluntary! + p.involuntary! + p.unknownReason!) !== p.churned) {
          problems.push(`reason-split-mismatch:${p.period}`);
        }
      }
    }
    if (p.reactivated != null) {
      if (!Number.isInteger(p.reactivated) || p.reactivated < 0) {
        problems.push(`reactivated-out-of-range:${p.period}`);
      } else {
        runningReactivated += p.reactivated;
        if (runningReactivated > running) problems.push(`reactivated-over-churned:${p.period}`);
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

  const cumulative: (number | null)[] = [];
  const cumulativeRates: (number | null)[] = [];
  const hazards: (number | null)[] = [];
  let cum = 0;
  periods.forEach((p, i) => {
    const valid = Number.isInteger(p.churned) && p.churned >= 0;
    const atRiskStart = sizeOk ? cohort.size - cum : 0;
    if (valid) cum += p.churned;
    const usable = i < completePeriods && valid && sizeOk && cum <= cohort.size;
    cumulative.push(usable ? cum : null);
    cumulativeRates.push(usable ? cum / cohort.size : null);
    hazards.push(usable && atRiskStart > 0 ? p.churned / atRiskStart : null);
  });

  if (cfg.maxHazardPerPeriod != null) {
    hazards.forEach((h, i) => {
      if (h != null && h > cfg.maxHazardPerPeriod!) problems.push(`hazard-over-limit:${i}`);
    });
  }

  const quantileAge = (q: number): number | null => {
    for (let i = 0; i < completePeriods; i++) {
      if (cumulativeRates[i] != null && cumulativeRates[i]! >= q) return i;
    }
    return null;
  };
  const quartile25Age = quantileAge(0.25);
  const halfChurnAge = quantileAge(0.5);
  const quartile75Age = quantileAge(0.75);
  const quantileCensored = {
    q25: quartile25Age == null && completePeriods > 0,
    half: halfChurnAge == null && completePeriods > 0,
    q75: quartile75Age == null && completePeriods > 0,
  };

  let peakHazardAge: number | null = null;
  let peakHazard: number | null = null;
  let peakHazardTies = 0;
  hazards.forEach((h, i) => {
    if (h == null) return;
    if (peakHazard == null || h > peakHazard) {
      peakHazard = h; peakHazardAge = i; peakHazardTies = 1;
    } else if (h === peakHazard) peakHazardTies++;
  });

  const lastCumulative = completePeriods > 0 ? cumulative[completePeriods - 1] : null;
  const lastCompleteCumulativeRate =
    completePeriods > 0 ? cumulativeRates[completePeriods - 1] : null;
  const impliedRetained =
    lastCumulative != null && sizeOk ? cohort.size - lastCumulative : null;
  const firstPeriodShare =
    completePeriods > 0 && lastCumulative != null && lastCumulative > 0 &&
    Number.isInteger(periods[0].churned) && periods[0].churned >= 0
      ? periods[0].churned / lastCumulative
      : null;
  const hazardTrend =
    completePeriods >= 2 && hazards[0] != null && hazards[completePeriods - 1] != null
      ? hazards[completePeriods - 1]! - hazards[0]!
      : null;

  let wilsonInterval: ChurnCohortV2Verdict['wilsonInterval'] = null;
  if (cfg.wilsonZ != null && lastCompleteCumulativeRate != null && sizeOk) {
    const z = cfg.wilsonZ;
    const p = lastCompleteCumulativeRate;
    const n = cohort.size;
    const denom = 1 + (z * z) / n;
    const centre = (p + (z * z) / (2 * n)) / denom;
    const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
    wilsonInterval = { low: Math.max(0, centre - half), high: Math.min(1, centre + half) };
  }

  let reasonShares: ChurnCohortV2Verdict['reasonShares'] = null;
  let reasonCoverage: number | null = null;
  {
    let vol = 0; let invol = 0; let unk = 0; let reportedChurned = 0;
    for (let i = 0; i < completePeriods; i++) {
      const p = periods[i];
      if (p.voluntary != null && p.involuntary != null && p.unknownReason != null &&
          Number.isInteger(p.voluntary) && Number.isInteger(p.involuntary) &&
          Number.isInteger(p.unknownReason) &&
          p.voluntary + p.involuntary + p.unknownReason === p.churned) {
        vol += p.voluntary; invol += p.involuntary; unk += p.unknownReason;
        reportedChurned += p.churned;
      }
    }
    if (reportedChurned > 0) {
      reasonShares = {
        voluntary: vol / reportedChurned,
        involuntary: invol / reportedChurned,
        unknown: unk / reportedChurned,
      };
    }
    if (lastCumulative != null && lastCumulative > 0) {
      reasonCoverage = reportedChurned / lastCumulative;
    }
  }
  if (cfg.maxInvoluntaryShare != null && reasonShares != null &&
      reasonShares.involuntary > cfg.maxInvoluntaryShare) {
    problems.push('involuntary-share-over-limit');
  }

  let cumulativeReactivated: number | null = null;
  let reactivationRate: number | null = null;
  let netRetained: number | null = null;
  if (completePeriods > 0 && lastCumulative != null) {
    let sum = 0; let ok = true;
    for (let i = 0; i < completePeriods; i++) {
      const r = periods[i].reactivated ?? 0;
      if (!Number.isInteger(r) || r < 0) { ok = false; break; }
      sum += r;
    }
    if (ok && sum <= lastCumulative) {
      cumulativeReactivated = sum;
      reactivationRate = lastCumulative > 0 ? sum / lastCumulative : null;
      netRetained = sizeOk ? cohort.size - lastCumulative + sum : null;
    }
  }

  if (
    cfg.maxLastPeriodCumulativeRate != null && lastCompleteCumulativeRate != null &&
    lastCompleteCumulativeRate > cfg.maxLastPeriodCumulativeRate
  ) {
    problems.push('last-period-cumulative-over-limit');
  }

  let state: ChurnCohortV2State = 'judged';
  if (problems.some((p) => !LIMIT_PROBLEMS.some((lp) => p === lp || p.startsWith(`${lp}:`)))) {
    state = 'invalid';
  } else if (cfg.minCohortSize == null || cfg.minCompletePeriods == null) {
    state = 'invalid';
    problems.push('gate-not-configured');
  } else if (cohort.size < cfg.minCohortSize) state = 'insufficient-sample';
  else if (completePeriods < cfg.minCompletePeriods) state = 'immature';

  const passed = cfg.enabled && state === 'judged' && problems.length === 0;
  return {
    cohortId: cohort.cohortId, tier: cohort.tier, state, size: cohort.size, completePeriods,
    cumulative, cumulativeRates, hazards, impliedRetained,
    quartile25Age, halfChurnAge, quartile75Age, quantileCensored,
    peakHazardAge, peakHazard, peakHazardTies,
    firstPeriodShare, hazardTrend, lastCompleteCumulativeRate, wilsonInterval,
    reasonShares, reasonCoverage, cumulativeReactivated, reactivationRate, netRetained,
    problems, passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeChurnCohortsV2(
  cohorts: ChurnCohortV2[],
  cfg: ChurnCohortV2Config,
  nowIso: string,
  declared?: { pooledCumulativeRates?: Record<number, number> | null; fingerprint?: string | null },
): ChurnCohortV2Summary {
  checkConfig(cfg);
  const problems: string[] = [];
  if (!cohorts.length) problems.push('empty-batch');
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (seen.has(c.cohortId)) problems.push(`duplicate-cohort:${c.cohortId}`);
    seen.add(c.cohortId);
  }
  const baseTier = cohorts[0]?.tier;
  const baseKind = cohorts[0]?.windowKind;
  const aligned = cohorts.map((c) => c.tier === baseTier && c.windowKind === baseKind);
  if (cohorts.length > 1 && aligned.some((a) => !a)) problems.push('mixed-cohorts');
  const verdicts = cohorts.map((c) => judgeChurnCohortV2(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledChurnV2Age[] = [];
  for (let age = 0; age < maxAge; age++) {
    let denominator = 0; let cumulative = 0; let churnedInPeriod = 0;
    let atRiskStart = 0; let n = 0;
    cohorts.forEach((c, i) => {
      if (!aligned[i]) return;
      const p = c.periods.find((x) => x.period === age);
      const cum = verdicts[i].cumulative[age];
      if (p?.complete && verdicts[i].state !== 'invalid' && age < verdicts[i].completePeriods && cum != null) {
        denominator += c.size;
        cumulative += cum;
        churnedInPeriod += p.churned;
        atRiskStart += c.size - (cum - p.churned);
        n++;
      }
    });
    pooled.push({
      age, cohorts: n, denominator, cumulative, churnedInPeriod, atRiskStart,
      cumulativeRate: denominator > 0 ? cumulative / denominator : null,
      hazard: atRiskStart > 0 ? churnedInPeriod / atRiskStart : null,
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
  const ranking: ChurnCohortV2Summary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null && cohorts.length) {
    const pooledRate = pooled[compareAge]?.cumulativeRate ?? null;
    const entries: { cohortId: string; cumulativeRate: number }[] = [];
    cohorts.forEach((c, i) => {
      if (c.tier !== baseTier) { excludedFromCompare.push(`${c.cohortId}:incomparable-tier`); return; }
      if (c.windowKind !== baseKind) { excludedFromCompare.push(`${c.cohortId}:incomparable-window`); return; }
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
      ranking.push({
        ...e, rank,
        deltaVsPooled: pooledRate == null ? null : e.cumulativeRate - pooledRate,
      });
    });
    if (entries.length >= 2) {
      spread = entries[entries.length - 1].cumulativeRate - entries[0].cumulativeRate;
    }
  }

  const fingerprint = fnv1a(JSON.stringify(
    cohorts.map((c) => [c.cohortId, c.tier, c.windowKind, c.size,
      c.periods.map((p) => [p.period, p.churned, p.complete, p.voluntary ?? null,
        p.involuntary ?? null, p.unknownReason ?? null, p.reactivated ?? null])]),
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

export function assertChurnCohortV2Usable(
  verdict: ChurnCohortV2Verdict,
  cfg: ChurnCohortV2Config,
): void {
  if (!cfg.enabled) throw new Error('churn-cohort-v2 disabled');
  if (!verdict.passed) throw new Error(`churn-cohort-v2 not passed: ${verdict.state}`);
}
