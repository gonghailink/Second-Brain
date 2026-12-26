// 意义引擎总线会员留存队列片 · 新功能(liudi-new-s6w120-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员留存队列 retention-cohort 口径模型,不真收费、不真开通、
//   不真追踪用户、不碰 D1、不部署。金额不出现不计算,price=null。
// - 与队列/留存/流失片分工:队列片管单个队列逐期留存矩阵成立,
//   留存片管检查点还剩多少,流失片管谁真走了;本片管多队列留存
//   曲线本身——按队列年龄对齐比较、衰减多快、何时跌破一半、
//   后期稳没稳、合并曲线怎么算。曲线判定备齐≠已真留存≠已收费
//   ≠已送达,不直接产生任何权益。
// - 年龄对齐不按日历对齐:队列间只许同年龄期(period)相比,
//   拿老队列第 8 期比新队列第 1 期恒判 incomparable 点名;
//   窗类(day/week/month)不同同样不可比,不拿日队列比月队列。
// - 完整期前缀:逐期 period 从 0 连续不跳期;complete 必须构成
//   前缀,一旦某期未走完(censored),其后各期不得再报 complete,
//   censored 期计数率恒 null 不垫,半期的曲线不冒充整期结论。
// - 分母恒为队列规模:逐期率=retained/size,size 须正整数,
//   retained 须 0..size 整数,超界逐件点名;规模零率恒 null。
//   留存可回升(用户回来)不算错,回升期逐件点名 rebound 如实报,
//   不强行单调下降凑曲线。
// - 合并曲线按年龄加权:同年龄完整队列 retained 合计/size 合计,
//   不拿各队列率简单平均冒充合并率(小队列权重不放大);该年龄
//   无完整队列合并率恒 null,参与队列数与分母如实报。
// - 衰减逐期算:相对衰减=(上期率-本期率)/上期率,上期率零恒
//   null 不垫;平均衰减只算完整期相邻对,无对恒 null。衰减上限
//   配置注入,未注入不判定,超限逐期点名不四舍五入凑过线。
// - 半衰期:首个完整期率<=0.5 的年龄;从未跌破恒 null 明标
//   censored(观察窗内未跌破≠永不跌破),不外推预测。
// - 平台期:末尾连续完整期率极差<=配置 epsilon 才算稳住,
//   epsilon 与最少平台期数配置注入,未注入恒 null 不判定;
//   平台水平=平台期率均值,未稳住恒 null 不冒充。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整
//   且同窗类的队列,未完整/异窗类逐件点名排除;极差=max-min,
//   参与不足两个极差恒 null。排名并列同名次不硬分高下。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置
//   不下结论;样本不足 insufficient-sample,完整期不足 immature,
//   曲线照报但 passed 恒 false。末完整期率下限配置注入未注入
//   恒 null 不垫判定。
// - 声明合并率/指纹重算全等,空批恒不通过。指纹 FNV-1a 轻
//   哈希,不冒充签名。原文码/IP/设备号不进账。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const RETENTION_COHORT_WINDOW_KINDS = ['day', 'week', 'month'] as const;
export type RetentionCohortWindowKind = (typeof RETENTION_COHORT_WINDOW_KINDS)[number];

export interface RetentionCohortPeriod {
  period: number;
  retained: number;
  complete: boolean;
}

export interface RetentionCohort {
  cohortId: string;
  windowKind: RetentionCohortWindowKind;
  windowStartAt: string;
  size: number;
  periods: RetentionCohortPeriod[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
}

export interface RetentionCohortConfig {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  maxDecayPerPeriod?: number | null;
  plateauEpsilon?: number | null;
  plateauPeriods?: number | null;
  compareAge?: number | null;
  minLastPeriodRate?: number | null;
}

export type RetentionCohortState = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface RetentionCohortVerdict {
  cohortId: string;
  state: RetentionCohortState;
  size: number;
  completePeriods: number;
  rates: (number | null)[];
  decays: (number | null)[];
  averageDecay: number | null;
  halfLifeAge: number | null;
  halfLifeCensored: boolean;
  plateau: boolean | null;
  plateauLevel: number | null;
  lastCompleteRate: number | null;
  reboundPeriods: number[];
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledAge {
  age: number;
  cohorts: number;
  denominator: number;
  retained: number;
  rate: number | null;
}

export interface RetentionCohortSummary {
  cohorts: number;
  judged: number;
  pooled: PooledAge[];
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

function checkConfig(cfg: RetentionCohortConfig): void {
  const posInt = (v: number | null | undefined, name: string) => {
    if (v != null && (!Number.isInteger(v) || v <= 0)) throw new Error(`bad config ${name}`);
  };
  posInt(cfg.minCohortSize, 'minCohortSize');
  posInt(cfg.minCompletePeriods, 'minCompletePeriods');
  posInt(cfg.plateauPeriods, 'plateauPeriods');
  if (cfg.compareAge != null && (!Number.isInteger(cfg.compareAge) || cfg.compareAge < 0)) {
    throw new Error('bad config compareAge');
  }
  for (const [v, name] of [
    [cfg.maxDecayPerPeriod, 'maxDecayPerPeriod'],
    [cfg.plateauEpsilon, 'plateauEpsilon'],
    [cfg.minLastPeriodRate, 'minLastPeriodRate'],
  ] as const) {
    if (v != null && (!Number.isFinite(v) || v < 0 || v > 1)) throw new Error(`bad config ${name}`);
  }
}

export function judgeRetentionCohort(
  cohort: RetentionCohort,
  cfg: RetentionCohortConfig,
  nowIso: string,
): RetentionCohortVerdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!RETENTION_COHORT_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
  const start = Date.parse(cohort.windowStartAt);
  if (!Number.isFinite(start)) problems.push('bad-window-start');
  else if (start > now) problems.push('window-start-in-future');
  if (cohort.rawCode || cohort.rawIp || cohort.rawDeviceId) problems.push('raw-identifier-forbidden');
  const sizeOk = Number.isInteger(cohort.size) && cohort.size > 0;
  if (!sizeOk) problems.push('bad-size');
  if (!Array.isArray(cohort.periods) || cohort.periods.length === 0) problems.push('no-periods');

  const periods = [...(cohort.periods ?? [])].sort((a, b) => a.period - b.period);
  let seenCensored = false;
  periods.forEach((p, i) => {
    if (p.period !== i) problems.push(`period-gap:${p.period}`);
    if (!Number.isInteger(p.retained) || p.retained < 0 || (sizeOk && p.retained > cohort.size)) {
      problems.push(`retained-out-of-range:${p.period}`);
    }
    if (!p.complete) seenCensored = true;
    else if (seenCensored) problems.push(`complete-after-censored:${p.period}`);
  });

  const complete = periods.filter((p) => p.complete && !problems.some((x) => x.endsWith(`:${p.period}`)));
  // complete 前缀长度:从 0 起连续 complete 的期数
  let completePeriods = 0;
  for (const p of periods) {
    if (p.period === completePeriods && p.complete) completePeriods++;
    else break;
  }
  const rates: (number | null)[] = periods.map((p) =>
    p.complete && sizeOk && p.retained >= 0 && p.retained <= cohort.size
      ? p.retained / cohort.size
      : null,
  );
  const decays: (number | null)[] = rates.map((r, i) => {
    if (i === 0 || r == null || rates[i - 1] == null || rates[i - 1] === 0) return null;
    return (rates[i - 1]! - r) / rates[i - 1]!;
  });
  const decayPairs = decays.filter((d): d is number => d != null);
  const averageDecay = decayPairs.length
    ? decayPairs.reduce((a, b) => a + b, 0) / decayPairs.length
    : null;
  if (cfg.maxDecayPerPeriod != null) {
    decays.forEach((d, i) => {
      if (d != null && d > cfg.maxDecayPerPeriod!) problems.push(`decay-over-limit:${i}`);
    });
  }
  const reboundPeriods: number[] = [];
  rates.forEach((r, i) => {
    if (i > 0 && r != null && rates[i - 1] != null && r > rates[i - 1]!) reboundPeriods.push(i);
  });

  let halfLifeAge: number | null = null;
  for (let i = 0; i < completePeriods; i++) {
    if (rates[i] != null && rates[i]! <= 0.5) { halfLifeAge = i; break; }
  }
  const halfLifeCensored = halfLifeAge == null && completePeriods > 0;

  let plateau: boolean | null = null;
  let plateauLevel: number | null = null;
  if (cfg.plateauEpsilon != null && cfg.plateauPeriods != null) {
    if (completePeriods >= cfg.plateauPeriods) {
      const tail = rates.slice(completePeriods - cfg.plateauPeriods, completePeriods) as number[];
      plateau = Math.max(...tail) - Math.min(...tail) <= cfg.plateauEpsilon;
      if (plateau) plateauLevel = tail.reduce((a, b) => a + b, 0) / tail.length;
    } else {
      plateau = false;
    }
  }

  const lastCompleteRate = completePeriods > 0 ? rates[completePeriods - 1] : null;
  if (cfg.minLastPeriodRate != null && lastCompleteRate != null && lastCompleteRate < cfg.minLastPeriodRate) {
    problems.push('last-period-rate-below-floor');
  }

  let state: RetentionCohortState = 'judged';
  if (problems.some((p) => !p.startsWith('decay-over-limit') && p !== 'last-period-rate-below-floor')) {
    state = 'invalid';
  } else if (cfg.minCohortSize == null || cfg.minCompletePeriods == null) {
    state = 'invalid';
    problems.push('gate-not-configured');
  } else if (cohort.size < cfg.minCohortSize) state = 'insufficient-sample';
  else if (completePeriods < cfg.minCompletePeriods) state = 'immature';

  const passed = cfg.enabled && state === 'judged' && problems.length === 0;
  return {
    cohortId: cohort.cohortId, state, size: cohort.size, completePeriods,
    rates, decays, averageDecay, halfLifeAge, halfLifeCensored,
    plateau, plateauLevel, lastCompleteRate, reboundPeriods, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeRetentionCohorts(
  cohorts: RetentionCohort[],
  cfg: RetentionCohortConfig,
  nowIso: string,
  declared?: { pooledRates?: Record<number, number> | null; fingerprint?: string | null },
): RetentionCohortSummary {
  checkConfig(cfg);
  const problems: string[] = [];
  if (!cohorts.length) problems.push('empty-batch');
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (seen.has(c.cohortId)) problems.push(`duplicate-cohort:${c.cohortId}`);
    seen.add(c.cohortId);
  }
  const verdicts = cohorts.map((c) => judgeRetentionCohort(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledAge[] = [];
  for (let age = 0; age < maxAge; age++) {
    let denominator = 0; let retained = 0; let n = 0;
    cohorts.forEach((c, i) => {
      const p = c.periods.find((x) => x.period === age);
      if (p?.complete && verdicts[i].state !== 'invalid' && age < verdicts[i].completePeriods) {
        denominator += c.size; retained += p.retained; n++;
      }
    });
    pooled.push({ age, cohorts: n, denominator, retained, rate: denominator > 0 ? retained / denominator : null });
  }
  if (declared?.pooledRates) {
    for (const [age, rate] of Object.entries(declared.pooledRates)) {
      const actual = pooled[Number(age)]?.rate;
      if (actual == null || Math.abs(actual - rate) > 1e-9) problems.push(`declared-pooled-mismatch:${age}`);
    }
  }

  const compareAge = cfg.compareAge ?? null;
  const ranking: RetentionCohortSummary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null && cohorts.length) {
    const baseKind = cohorts[0].windowKind;
    const entries: { cohortId: string; rate: number }[] = [];
    cohorts.forEach((c, i) => {
      if (c.windowKind !== baseKind) { excludedFromCompare.push(`${c.cohortId}:incomparable-window`); return; }
      const rate = verdicts[i].rates[compareAge];
      if (rate == null || compareAge >= verdicts[i].completePeriods) {
        excludedFromCompare.push(`${c.cohortId}:age-not-complete`); return;
      }
      entries.push({ cohortId: c.cohortId, rate });
    });
    entries.sort((a, b) => b.rate - a.rate || a.cohortId.localeCompare(b.cohortId));
    entries.forEach((e, i) => {
      const rank = i > 0 && entries[i - 1].rate === e.rate ? ranking[i - 1].rank : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) spread = entries[0].rate - entries[entries.length - 1].rate;
  }

  const fingerprint = fnv1a(JSON.stringify(
    cohorts.map((c) => [c.cohortId, c.windowKind, c.size, c.periods.map((p) => [p.period, p.retained, p.complete])]),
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

export function assertRetentionCohortUsable(verdict: RetentionCohortVerdict, cfg: RetentionCohortConfig): void {
  if (!cfg.enabled) throw new Error('retention-cohort disabled');
  if (!verdict.passed) throw new Error(`retention-cohort not passed: ${verdict.state}`);
}
