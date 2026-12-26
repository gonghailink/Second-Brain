// 意义引擎总线会员流失队列片 · 新功能(liudi-new-s6w121-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员流失队列 churn-cohort 口径模型,不真收费、不真开通、
//   不真追踪用户、不碰 D1、不部署。金额不出现不计算,price=null。
// - 与流失/留存队列/召回片分工:流失片管单个周期谁真走了、
//   为什么走;留存队列片管多队列还剩多少的曲线;召回片管流失后
//   回来;本片管多队列流失曲线本身——按队列年龄对齐比较累计
//   流失、逐期风险率(hazard)、何时流失过半、峰值风险落在哪期。
//   曲线判定备齐≠已真流失≠已收费≠已送达,不产生任何权益、
//   不触发扣款或挽留动作,召回不冲抵本片毛流失曲线。
// - 年龄对齐不按日历对齐:队列间只许同年龄期(period)相比,
//   窗类(day/week/month)不同恒判 incomparable 点名排除,
//   不拿日队列比月队列、不拿老队列第 8 期比新队列第 1 期。
// - 逐期登记增量不登记存量:每期 churned=该期新流失人数,
//   累计流失=逐期增量前缀和,恒单调不减;累计超队列规模逐件
//   点名。声明累计数与前缀和对版,不对版逐期点名,不许拿声明
//   累计冒充增量登记。期初在险=size-上期累计,风险率=
//   本期增量/期初在险,在险为零风险率恒 null 不垫。
// - 完整期前缀:period 从 0 连续不跳期;complete 必须构成前缀,
//   一旦某期未走完(censored),其后不得再报 complete,censored
//   期累计率/风险率恒 null,半期的曲线不冒充整期结论。
// - 累计流失率=累计/size,size 须正整数,增量须非负整数;
//   隐含留存=size-累计只作对账露出,不与留存片混报。
// - 合并曲线按年龄加权:同年龄完整队列累计合计/size 合计,
//   合并风险率=增量合计/期初在险合计,不拿各队列率简单平均
//   冒充合并率;该年龄无完整队列合并率恒 null,参与队列数、
//   分母、增量如实报。
// - 流失过半年龄:首个完整期累计率>=0.5 的年龄;从未过半恒
//   null 明标 censored(观察窗内未过半≠永不过半),不外推。
// - 峰值风险期:完整期风险率最大者,并列取最早一期并点名
//   并列期数;无完整期恒 null。首期流失占比=第 0 期增量/
//   末完整期累计,累计为零恒 null,看流失是不是一进来就走。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整
//   且同窗类的队列,未完整/异窗类逐件点名排除;累计流失率
//   低者名次靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置
//   不下结论;样本不足 insufficient-sample,完整期不足 immature,
//   曲线照报但 passed 恒 false。末完整期累计率上限与逐期风险率
//   上限配置注入,未注入恒 null 不垫判定,超限逐期点名,
//   不四舍五入凑过线。
// - 声明合并累计率/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。原文码/IP/设备号不进账。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const CHURN_COHORT_WINDOW_KINDS = ['day', 'week', 'month'] as const;
export type ChurnCohortWindowKind = (typeof CHURN_COHORT_WINDOW_KINDS)[number];

export interface ChurnCohortPeriod {
  period: number;
  /** 该期新流失人数(增量,非累计)。 */
  churned: number;
  complete: boolean;
  /** 可选声明累计流失,须与增量前缀和对版。 */
  declaredCumulative?: number | null;
}

export interface ChurnCohort {
  cohortId: string;
  windowKind: ChurnCohortWindowKind;
  windowStartAt: string;
  size: number;
  periods: ChurnCohortPeriod[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
}

export interface ChurnCohortConfig {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  maxHazardPerPeriod?: number | null;
  compareAge?: number | null;
  maxLastPeriodCumulativeRate?: number | null;
}

export type ChurnCohortState = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface ChurnCohortVerdict {
  cohortId: string;
  state: ChurnCohortState;
  size: number;
  completePeriods: number;
  /** 逐期累计流失人数,censored 期恒 null。 */
  cumulative: (number | null)[];
  /** 逐期累计流失率,censored 期恒 null。 */
  cumulativeRates: (number | null)[];
  /** 逐期风险率=增量/期初在险,在险零或 censored 恒 null。 */
  hazards: (number | null)[];
  /** 隐含留存=size-末完整期累计,无完整期恒 null;只对账不混报。 */
  impliedRetained: number | null;
  halfChurnAge: number | null;
  halfChurnCensored: boolean;
  peakHazardAge: number | null;
  peakHazard: number | null;
  peakHazardTies: number;
  firstPeriodShare: number | null;
  lastCompleteCumulativeRate: number | null;
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledChurnAge {
  age: number;
  cohorts: number;
  denominator: number;
  cumulative: number;
  churnedInPeriod: number;
  atRiskStart: number;
  cumulativeRate: number | null;
  hazard: number | null;
}

export interface ChurnCohortSummary {
  cohorts: number;
  judged: number;
  pooled: PooledChurnAge[];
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

function checkConfig(cfg: ChurnCohortConfig): void {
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
  ] as const) {
    if (v != null && (!Number.isFinite(v) || v < 0 || v > 1)) throw new Error(`bad config ${name}`);
  }
}

export function judgeChurnCohort(
  cohort: ChurnCohort,
  cfg: ChurnCohortConfig,
  nowIso: string,
): ChurnCohortVerdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!CHURN_COHORT_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
  const start = Date.parse(cohort.windowStartAt);
  if (!Number.isFinite(start)) problems.push('bad-window-start');
  else if (start > now) problems.push('window-start-in-future');
  if (cohort.rawCode || cohort.rawIp || cohort.rawDeviceId) problems.push('raw-identifier-forbidden');
  const sizeOk = Number.isInteger(cohort.size) && cohort.size > 0;
  if (!sizeOk) problems.push('bad-size');
  if (!Array.isArray(cohort.periods) || cohort.periods.length === 0) problems.push('no-periods');

  const periods = [...(cohort.periods ?? [])].sort((a, b) => a.period - b.period);
  let seenCensored = false;
  let running = 0;
  periods.forEach((p, i) => {
    if (p.period !== i) problems.push(`period-gap:${p.period}`);
    if (!Number.isInteger(p.churned) || p.churned < 0) {
      problems.push(`churned-out-of-range:${p.period}`);
    } else {
      running += p.churned;
      if (sizeOk && running > cohort.size) problems.push(`cumulative-over-size:${p.period}`);
      if (p.declaredCumulative != null && p.declaredCumulative !== running) {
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

  let halfChurnAge: number | null = null;
  for (let i = 0; i < completePeriods; i++) {
    if (cumulativeRates[i] != null && cumulativeRates[i]! >= 0.5) { halfChurnAge = i; break; }
  }
  const halfChurnCensored = halfChurnAge == null && completePeriods > 0;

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

  if (
    cfg.maxLastPeriodCumulativeRate != null && lastCompleteCumulativeRate != null &&
    lastCompleteCumulativeRate > cfg.maxLastPeriodCumulativeRate
  ) {
    problems.push('last-period-cumulative-over-limit');
  }

  let state: ChurnCohortState = 'judged';
  if (problems.some((p) => !p.startsWith('hazard-over-limit') && p !== 'last-period-cumulative-over-limit')) {
    state = 'invalid';
  } else if (cfg.minCohortSize == null || cfg.minCompletePeriods == null) {
    state = 'invalid';
    problems.push('gate-not-configured');
  } else if (cohort.size < cfg.minCohortSize) state = 'insufficient-sample';
  else if (completePeriods < cfg.minCompletePeriods) state = 'immature';

  const passed = cfg.enabled && state === 'judged' && problems.length === 0;
  return {
    cohortId: cohort.cohortId, state, size: cohort.size, completePeriods,
    cumulative, cumulativeRates, hazards, impliedRetained,
    halfChurnAge, halfChurnCensored, peakHazardAge, peakHazard, peakHazardTies,
    firstPeriodShare, lastCompleteCumulativeRate, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeChurnCohorts(
  cohorts: ChurnCohort[],
  cfg: ChurnCohortConfig,
  nowIso: string,
  declared?: { pooledCumulativeRates?: Record<number, number> | null; fingerprint?: string | null },
): ChurnCohortSummary {
  checkConfig(cfg);
  const problems: string[] = [];
  if (!cohorts.length) problems.push('empty-batch');
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (seen.has(c.cohortId)) problems.push(`duplicate-cohort:${c.cohortId}`);
    seen.add(c.cohortId);
  }
  const verdicts = cohorts.map((c) => judgeChurnCohort(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledChurnAge[] = [];
  for (let age = 0; age < maxAge; age++) {
    let denominator = 0; let cumulative = 0; let churnedInPeriod = 0;
    let atRiskStart = 0; let n = 0;
    cohorts.forEach((c, i) => {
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
  const ranking: ChurnCohortSummary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null && cohorts.length) {
    const baseKind = cohorts[0].windowKind;
    const entries: { cohortId: string; cumulativeRate: number }[] = [];
    cohorts.forEach((c, i) => {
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
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      spread = entries[entries.length - 1].cumulativeRate - entries[0].cumulativeRate;
    }
  }

  const fingerprint = fnv1a(JSON.stringify(
    cohorts.map((c) => [c.cohortId, c.windowKind, c.size, c.periods.map((p) => [p.period, p.churned, p.complete])]),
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

export function assertChurnCohortUsable(verdict: ChurnCohortVerdict, cfg: ChurnCohortConfig): void {
  if (!cfg.enabled) throw new Error('churn-cohort disabled');
  if (!verdict.passed) throw new Error(`churn-cohort not passed: ${verdict.state}`);
}
