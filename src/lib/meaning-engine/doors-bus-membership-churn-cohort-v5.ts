// 意义引擎总线会员流失队列五版片 · 新功能(liudi-new-s6w158-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员流失队列 churn-cohort 五版口径模型,不真收费、不真开通、
//   不真追踪用户、不碰 D1、不部署。金额不出现不计算,price=null。
// - 与流失队列四版分工:四版管档位+窗类+渠道+客群段四对齐、替代
//   分账、风险中位波动与集中度;五版在四版之上补五件——入会时长带
//   tenureBand 五对齐、待取消 pendingCancel 分账、风险四分位距、
//   累计风险(Nelson-Aalen 式风险率和)、风险斜率(最小二乘)。曲线判定备齐≠已真
//   流失≠已收费≠已送达,不产生权益、不触发扣款或挽留动作。
// - 五对齐才可比:档位 tier、窗类 windowKind、渠道 channel、客群段
//   segment、入会时长带 tenureBand 都相同才进合并与排名;异档/异窗/
//   异渠道/异段/异时长带逐件点名
//   incomparable 排除,合并混口径点名 mixed-cohorts。标签只作标签
//   不带价格,数值不写死。
// - 逐期增量登记:churned=该期新流失,累计=前缀和恒单调,累计超
//   规模逐期点名;声明累计与前缀和对版。期初在险=size-上期累计,
//   风险率=增量/期初在险,在险零恒 null 不垫。complete 须构成
//   前缀,censored 后报 complete 恒挡,censored 期率恒 null。
// - 成因分账:每期可报 voluntary/involuntary/unknown 三分,报了
//   必须三件齐且和=churned,不齐/对不上逐期点名;没报恒 null 不猜。
//   累计成因占比只按已报完整期算,覆盖率如实报。成因集中度=最大
//   成因占比,上限配置注入,未注入恒 null 不垫判定,超限点名。
//   被动流失占比上限同理。
// - 召回与二次流失分账:reactivated 累计不得超累计流失,reChurned
//   累计不得超累计回流,超了逐期点名;毛累计永不被召回冲抵,净
//   在册=size-毛累计+累计回流-累计二次流失只作分账露出,分母零
//   恒 null。二次流失占比上限配置注入,未注入不垫判定。
// - 挽留分账:saveAttempts/saveSucceeded 逐期可报,报了必须两件
//   齐、成功不超尝试、尝试不超规模;没报恒 null 不猜。成功率只按
//   已报完整期算,覆盖率如实报,成功不冲抵毛曲线,下限配置注入。
// - 待取消分账(五版新):pendingCancel 逐期可报已申请取消待生效存量,
//   须不超期末在册(期初在险-当期流失),超了逐期点名;没报恒 null 不猜。待取消仍在册
//   不算已流失也不算已挽留,永不冲抵毛曲线;末期完整期存量与占比
//   =存量/期末在册露出,覆盖率如实报,占比上限配置注入未注入不垫。
// - 风险分布补充(五版新):四分位距 IQR=Q3-Q1(线性插值分位)、累计
//   风险=完整期风险率之和、风险斜率=风险率对年龄最小二乘斜率,有效
//   风险率不足恒 null 不垫;IQR/斜率绝对值上限配置注入未注入不垫。
// - 替代分账:downgraded/paused 逐期可报,报了必须两件齐
//   且各自不超期初在险,不齐/超界逐期点名;没报恒 null 不猜。
//   降级/暂停是替代动作不是流失,永不冲抵毛流失曲线,也不计入
//   留存;替代占比=(累计降级+累计暂停)/(累计流失+累计降级+累计
//   暂停),分母零恒 null,上限配置注入未注入不垫判定。替代覆盖率
//   =已报完整期数/完整期数如实报,覆盖不足不冒充全量替代。
// - 风险分布:风险率中位数(偶数个取中间两数均值)、波动
//   =风险率总体标准差,无有效风险率恒 null,单期波动恒 0 不冒充
//   趋势;波动上限配置注入未注入不垫判定。零流失最长连串只数完整
//   期连续 churned=0 的最长段,无完整期恒 null。增量集中度=各期
//   增量平方和/末累计平方(1=全挤一期),末累计零恒 null,上限配置
//   注入未注入不垫判定。
// - 分位年龄:累计率首达 25%/50%/75% 的完整期年龄,未达恒 null
//   明标 censored,不外推。峰值风险期并列取最早并点名并列数;首期
//   占比累计零恒 null;风险趋势任一端 null 恒 null。截尾平均存续
//   =完整期留存率之和,不冒充全生命周期;风险加速度不足两期恒
//   null;条件存活首期留存零恒 null。末期留存率下限配置注入,未
//   注入不垫判定,跌破点名,不四舍五入凑过线。
// - 置信区间:末完整期累计率 Wilson 区间,z 配置注入,未注入恒
//   null 不垫;z 须正数。区间只报不确定性,不改判定。
// - 合并按年龄加权:五对齐完整队列累计合计/size 合计、合并风险率
//   =增量合计/期初在险合计,不简单平均;该年龄无参与队列合并率恒
//   null,参与数/分母/增量如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   五对齐的队列,排除逐件点名;累计率低者靠前并列同名次,极差
//   =max-min,参与不足两个恒 null;每名次附与合并率之差。
// - 样本与成熟门:最小规模与最少完整期配置注入,未配置不下结论;
//   不足 insufficient-sample/immature,曲线照报 passed 恒 false。
//   末期累计率上限与逐期风险率上限配置注入,未注入不垫判定。
// - 声明合并累计率/指纹重算全等,空批恒不通过。指纹 FNV-1a 轻
//   哈希明标,不冒充签名。原文标识/金额恒挡不进账。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const CHURN_COHORT_V5_WINDOW_KINDS = ['day', 'week', 'month'] as const;
export type ChurnCohortV5WindowKind = (typeof CHURN_COHORT_V5_WINDOW_KINDS)[number];

export interface ChurnCohortV5Period {
  period: number;
  churned: number;
  complete: boolean;
  declaredCumulative?: number | null;
  voluntary?: number | null;
  involuntary?: number | null;
  unknownReason?: number | null;
  reactivated?: number | null;
  reChurned?: number | null;
  saveAttempts?: number | null;
  saveSucceeded?: number | null;
  downgraded?: number | null;
  paused?: number | null;
  pendingCancel?: number | null;
}

export interface ChurnCohortV5 {
  cohortId: string;
  tier: string;
  windowKind: ChurnCohortV5WindowKind;
  channel: string;
  segment: string;
  tenureBand: string;
  windowStartAt: string;
  size: number;
  periods: ChurnCohortV5Period[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  rawAmount?: number | null;
}

export interface ChurnCohortV5Config {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  maxHazardPerPeriod?: number | null;
  compareAge?: number | null;
  maxLastPeriodCumulativeRate?: number | null;
  maxInvoluntaryShare?: number | null;
  wilsonZ?: number | null;
  maxReChurnShare?: number | null;
  minSaveSuccessRate?: number | null;
  maxSubstitutionShare?: number | null;
  maxReasonConcentration?: number | null;
  maxHazardVolatility?: number | null;
  maxIncrementConcentration?: number | null;
  minLastRetainedRate?: number | null;
  maxPendingCancelShare?: number | null;
  maxHazardIqr?: number | null;
  maxAbsHazardSlope?: number | null;
}

export type ChurnCohortV5State = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface ChurnCohortV5Verdict {
  cohortId: string;
  tier: string;
  channel: string;
  segment: string;
  tenureBand: string;
  state: ChurnCohortV5State;
  size: number;
  completePeriods: number;
  cumulative: (number | null)[];
  cumulativeRates: (number | null)[];
  hazards: (number | null)[];
  impliedRetained: number | null;
  lastRetainedRate: number | null;
  quartile25Age: number | null;
  halfChurnAge: number | null;
  quartile75Age: number | null;
  quantileCensored: { q25: boolean; half: boolean; q75: boolean };
  peakHazardAge: number | null;
  peakHazard: number | null;
  peakHazardTies: number;
  medianHazard: number | null;
  hazardVolatility: number | null;
  longestZeroChurnStreak: number | null;
  incrementConcentration: number | null;
  firstPeriodShare: number | null;
  hazardTrend: number | null;
  lastCompleteCumulativeRate: number | null;
  wilsonInterval: { low: number; high: number } | null;
  reasonShares: { voluntary: number; involuntary: number; unknown: number } | null;
  reasonConcentration: number | null;
  reasonCoverage: number | null;
  cumulativeReactivated: number | null;
  reactivationRate: number | null;
  netRetained: number | null;
  cumulativeReChurned: number | null;
  reChurnShare: number | null;
  saveSuccessRate: number | null;
  saveCoverage: number | null;
  cumulativeDowngraded: number | null;
  cumulativePaused: number | null;
  substitutionShare: number | null;
  substitutionCoverage: number | null;
  lastPendingCancel: number | null;
  pendingCancelShare: number | null;
  pendingCancelCoverage: number | null;
  hazardIqr: number | null;
  cumulativeHazard: number | null;
  hazardSlope: number | null;
  restrictedMeanRetainedPeriods: number | null;
  hazardAcceleration: number | null;
  conditionalRetention: number | null;
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledChurnV5Age {
  age: number;
  cohorts: number;
  denominator: number;
  cumulative: number;
  churnedInPeriod: number;
  atRiskStart: number;
  cumulativeRate: number | null;
  hazard: number | null;
}

export interface ChurnCohortV5Summary {
  cohorts: number;
  judged: number;
  pooled: PooledChurnV5Age[];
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

function checkConfig(cfg: ChurnCohortV5Config): void {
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
    [cfg.maxReChurnShare, 'maxReChurnShare'],
    [cfg.minSaveSuccessRate, 'minSaveSuccessRate'],
    [cfg.maxSubstitutionShare, 'maxSubstitutionShare'],
    [cfg.maxReasonConcentration, 'maxReasonConcentration'],
    [cfg.maxHazardVolatility, 'maxHazardVolatility'],
    [cfg.maxIncrementConcentration, 'maxIncrementConcentration'],
    [cfg.minLastRetainedRate, 'minLastRetainedRate'],
    [cfg.maxPendingCancelShare, 'maxPendingCancelShare'],
    [cfg.maxHazardIqr, 'maxHazardIqr'],
    [cfg.maxAbsHazardSlope, 'maxAbsHazardSlope'],
  ] as const) {
    if (v != null && (!Number.isFinite(v) || v < 0 || v > 1)) throw new Error(`bad config ${name}`);
  }
  if (cfg.wilsonZ != null && (!Number.isFinite(cfg.wilsonZ) || cfg.wilsonZ <= 0)) {
    throw new Error('bad config wilsonZ');
  }
}

const LIMIT_PROBLEMS = [
  'hazard-over-limit', 'last-period-cumulative-over-limit',
  'involuntary-share-over-limit', 're-churn-share-over-limit',
  'save-success-below-limit', 'substitution-share-over-limit',
  'reason-concentration-over-limit', 'hazard-volatility-over-limit',
  'increment-concentration-over-limit', 'last-retained-below-limit',
  'pending-cancel-share-over-limit', 'hazard-iqr-over-limit', 'hazard-slope-over-limit',
];

const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0;

export function judgeChurnCohortV5(
  cohort: ChurnCohortV5,
  cfg: ChurnCohortV5Config,
  nowIso: string,
): ChurnCohortV5Verdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.tier) problems.push('missing-tier');
  if (!cohort.channel) problems.push('missing-channel');
  if (!cohort.segment) problems.push('missing-segment');
  if (!cohort.tenureBand) problems.push('missing-tenure-band');
  if (!CHURN_COHORT_V5_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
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
  let runningReChurned = 0;
  periods.forEach((p, i) => {
    if (p.period !== i) problems.push(`period-gap:${p.period}`);
    const atRiskStart = sizeOk ? cohort.size - running : 0;
    if (!isCount(p.churned)) {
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
        if (parts.some((v) => !isCount(v))) {
          problems.push(`reason-split-out-of-range:${p.period}`);
        } else if ((p.voluntary! + p.involuntary! + p.unknownReason!) !== p.churned) {
          problems.push(`reason-split-mismatch:${p.period}`);
        }
      }
    }
    if (p.reactivated != null) {
      if (!isCount(p.reactivated)) problems.push(`reactivated-out-of-range:${p.period}`);
      else {
        runningReactivated += p.reactivated;
        if (runningReactivated > running) problems.push(`reactivated-over-churned:${p.period}`);
      }
    }
    if (p.reChurned != null) {
      if (!isCount(p.reChurned)) problems.push(`re-churned-out-of-range:${p.period}`);
      else {
        runningReChurned += p.reChurned;
        if (runningReChurned > runningReactivated) {
          problems.push(`re-churned-over-reactivated:${p.period}`);
        }
      }
    }
    {
      const saveParts = [p.saveAttempts, p.saveSucceeded];
      const saveReported = saveParts.filter((v) => v != null).length;
      if (saveReported === 1) problems.push(`save-split-incomplete:${p.period}`);
      else if (saveReported === 2) {
        if (saveParts.some((v) => !isCount(v))) {
          problems.push(`save-split-out-of-range:${p.period}`);
        } else {
          if (p.saveSucceeded! > p.saveAttempts!) {
            problems.push(`save-succeeded-over-attempts:${p.period}`);
          }
          if (sizeOk && p.saveAttempts! > cohort.size) {
            problems.push(`save-attempts-over-size:${p.period}`);
          }
        }
      }
    }
    {
      const subParts = [p.downgraded, p.paused];
      const subReported = subParts.filter((v) => v != null).length;
      if (subReported === 1) problems.push(`substitution-split-incomplete:${p.period}`);
      else if (subReported === 2) {
        if (subParts.some((v) => !isCount(v))) {
          problems.push(`substitution-split-out-of-range:${p.period}`);
        } else if (sizeOk && atRiskStart >= 0) {
          if (p.downgraded! > atRiskStart) problems.push(`downgraded-over-at-risk:${p.period}`);
          if (p.paused! > atRiskStart) problems.push(`paused-over-at-risk:${p.period}`);
        }
      }
    }
    if (p.pendingCancel != null) {
      if (!isCount(p.pendingCancel)) problems.push(`pending-cancel-out-of-range:${p.period}`);
      else if (sizeOk && isCount(p.churned) &&
          p.pendingCancel > Math.max(0, atRiskStart - p.churned)) {
        problems.push(`pending-cancel-over-at-risk:${p.period}`);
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
    const valid = isCount(p.churned);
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

  const validHazards = hazards.slice(0, completePeriods).filter((h): h is number => h != null);
  let medianHazard: number | null = null;
  let hazardVolatility: number | null = null;
  if (validHazards.length > 0) {
    const sorted = [...validHazards].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    medianHazard = sorted.length % 2 === 1
      ? sorted[mid]
      : (sorted[mid - 1] + sorted[mid]) / 2;
    const mean = validHazards.reduce((a, h) => a + h, 0) / validHazards.length;
    hazardVolatility = Math.sqrt(
      validHazards.reduce((a, h) => a + (h - mean) ** 2, 0) / validHazards.length,
    );
  }
  if (cfg.maxHazardVolatility != null && hazardVolatility != null &&
      hazardVolatility > cfg.maxHazardVolatility) {
    problems.push('hazard-volatility-over-limit');
  }

  let longestZeroChurnStreak: number | null = null;
  if (completePeriods > 0) {
    let best = 0; let cur = 0;
    for (let i = 0; i < completePeriods; i++) {
      if (periods[i].churned === 0) { cur++; best = Math.max(best, cur); }
      else cur = 0;
    }
    longestZeroChurnStreak = best;
  }

  const lastCumulative = completePeriods > 0 ? cumulative[completePeriods - 1] : null;
  const lastCompleteCumulativeRate =
    completePeriods > 0 ? cumulativeRates[completePeriods - 1] : null;
  const impliedRetained =
    lastCumulative != null && sizeOk ? cohort.size - lastCumulative : null;
  const lastRetainedRate =
    lastCompleteCumulativeRate != null ? 1 - lastCompleteCumulativeRate : null;
  if (cfg.minLastRetainedRate != null && lastRetainedRate != null &&
      lastRetainedRate < cfg.minLastRetainedRate) {
    problems.push('last-retained-below-limit');
  }

  let incrementConcentration: number | null = null;
  if (lastCumulative != null && lastCumulative > 0) {
    let squares = 0;
    for (let i = 0; i < completePeriods; i++) {
      if (isCount(periods[i].churned)) squares += periods[i].churned ** 2;
    }
    incrementConcentration = squares / (lastCumulative ** 2);
  }
  if (cfg.maxIncrementConcentration != null && incrementConcentration != null &&
      incrementConcentration > cfg.maxIncrementConcentration) {
    problems.push('increment-concentration-over-limit');
  }

  const firstPeriodShare =
    completePeriods > 0 && lastCumulative != null && lastCumulative > 0 &&
    isCount(periods[0].churned)
      ? periods[0].churned / lastCumulative
      : null;
  const hazardTrend =
    completePeriods >= 2 && hazards[0] != null && hazards[completePeriods - 1] != null
      ? hazards[completePeriods - 1]! - hazards[0]!
      : null;

  let wilsonInterval: ChurnCohortV5Verdict['wilsonInterval'] = null;
  if (cfg.wilsonZ != null && lastCompleteCumulativeRate != null && sizeOk) {
    const z = cfg.wilsonZ;
    const p = lastCompleteCumulativeRate;
    const n = cohort.size;
    const denom = 1 + (z * z) / n;
    const centre = (p + (z * z) / (2 * n)) / denom;
    const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
    wilsonInterval = { low: Math.max(0, centre - half), high: Math.min(1, centre + half) };
  }

  let reasonShares: ChurnCohortV5Verdict['reasonShares'] = null;
  let reasonConcentration: number | null = null;
  let reasonCoverage: number | null = null;
  {
    let vol = 0; let invol = 0; let unk = 0; let reportedChurned = 0;
    for (let i = 0; i < completePeriods; i++) {
      const p = periods[i];
      if (isCount(p.voluntary) && isCount(p.involuntary) && isCount(p.unknownReason) &&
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
      reasonConcentration = Math.max(
        reasonShares.voluntary, reasonShares.involuntary, reasonShares.unknown,
      );
    }
    if (lastCumulative != null && lastCumulative > 0) {
      reasonCoverage = reportedChurned / lastCumulative;
    }
  }
  if (cfg.maxInvoluntaryShare != null && reasonShares != null &&
      reasonShares.involuntary > cfg.maxInvoluntaryShare) {
    problems.push('involuntary-share-over-limit');
  }
  if (cfg.maxReasonConcentration != null && reasonConcentration != null &&
      reasonConcentration > cfg.maxReasonConcentration) {
    problems.push('reason-concentration-over-limit');
  }

  let cumulativeReactivated: number | null = null;
  let reactivationRate: number | null = null;
  let netRetained: number | null = null;
  let cumulativeReChurned: number | null = null;
  let reChurnShare: number | null = null;
  if (completePeriods > 0 && lastCumulative != null) {
    let sum = 0; let reSum = 0; let ok = true;
    for (let i = 0; i < completePeriods; i++) {
      const r = periods[i].reactivated ?? 0;
      const rc = periods[i].reChurned ?? 0;
      if (!isCount(r) || !isCount(rc)) { ok = false; break; }
      sum += r; reSum += rc;
    }
    if (ok && sum <= lastCumulative && reSum <= sum) {
      cumulativeReactivated = sum;
      cumulativeReChurned = reSum;
      reactivationRate = lastCumulative > 0 ? sum / lastCumulative : null;
      reChurnShare = sum > 0 ? reSum / sum : null;
      netRetained = sizeOk ? cohort.size - lastCumulative + sum - reSum : null;
    }
  }

  let saveSuccessRate: number | null = null;
  let saveCoverage: number | null = null;
  {
    let attempts = 0; let succeeded = 0; let reportedPeriods = 0;
    for (let i = 0; i < completePeriods; i++) {
      const p = periods[i];
      if (isCount(p.saveAttempts) && isCount(p.saveSucceeded) &&
          p.saveSucceeded <= p.saveAttempts) {
        attempts += p.saveAttempts; succeeded += p.saveSucceeded; reportedPeriods++;
      }
    }
    if (attempts > 0) saveSuccessRate = succeeded / attempts;
    if (completePeriods > 0) saveCoverage = reportedPeriods / completePeriods;
  }

  let cumulativeDowngraded: number | null = null;
  let cumulativePaused: number | null = null;
  let substitutionShare: number | null = null;
  let substitutionCoverage: number | null = null;
  {
    let down = 0; let paused = 0; let reportedPeriods = 0;
    for (let i = 0; i < completePeriods; i++) {
      const p = periods[i];
      if (isCount(p.downgraded) && isCount(p.paused)) {
        down += p.downgraded; paused += p.paused; reportedPeriods++;
      }
    }
    if (reportedPeriods > 0) {
      cumulativeDowngraded = down;
      cumulativePaused = paused;
      if (lastCumulative != null) {
        const denom = lastCumulative + down + paused;
        substitutionShare = denom > 0 ? (down + paused) / denom : null;
      }
    }
    if (completePeriods > 0) substitutionCoverage = reportedPeriods / completePeriods;
  }
  if (cfg.maxSubstitutionShare != null && substitutionShare != null &&
      substitutionShare > cfg.maxSubstitutionShare) {
    problems.push('substitution-share-over-limit');
  }
  if (cfg.maxReChurnShare != null && reChurnShare != null && reChurnShare > cfg.maxReChurnShare) {
    problems.push('re-churn-share-over-limit');
  }
  if (cfg.minSaveSuccessRate != null && saveSuccessRate != null &&
      saveSuccessRate < cfg.minSaveSuccessRate) {
    problems.push('save-success-below-limit');
  }

  let lastPendingCancel: number | null = null;
  let pendingCancelShare: number | null = null;
  let pendingCancelCoverage: number | null = null;
  {
    let reportedPeriods = 0;
    for (let i = 0; i < completePeriods; i++) {
      if (isCount(periods[i].pendingCancel)) reportedPeriods++;
    }
    if (completePeriods > 0) {
      pendingCancelCoverage = reportedPeriods / completePeriods;
      const last = periods[completePeriods - 1].pendingCancel;
      if (isCount(last)) {
        lastPendingCancel = last;
        if (impliedRetained != null && impliedRetained > 0) {
          pendingCancelShare = last / impliedRetained;
        }
      }
    }
  }
  if (cfg.maxPendingCancelShare != null && pendingCancelShare != null &&
      pendingCancelShare > cfg.maxPendingCancelShare) {
    problems.push('pending-cancel-share-over-limit');
  }

  let hazardIqr: number | null = null;
  let cumulativeHazard: number | null = null;
  let hazardSlope: number | null = null;
  if (validHazards.length > 0) {
    cumulativeHazard = validHazards.reduce((a, h) => a + h, 0);
    const sorted = [...validHazards].sort((a, b) => a - b);
    const quantile = (q: number): number => {
      const pos = (sorted.length - 1) * q;
      const lo = Math.floor(pos);
      const hi = Math.ceil(pos);
      return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
    };
    hazardIqr = quantile(0.75) - quantile(0.25);
  }
  if (validHazards.length >= 2) {
    const ages = hazards.slice(0, completePeriods)
      .map((h, i) => (h == null ? null : i)).filter((i): i is number => i != null);
    const meanAge = ages.reduce((a, i) => a + i, 0) / ages.length;
    const meanHazard = validHazards.reduce((a, h) => a + h, 0) / validHazards.length;
    let num = 0; let den = 0;
    ages.forEach((age, k) => {
      num += (age - meanAge) * (validHazards[k] - meanHazard);
      den += (age - meanAge) ** 2;
    });
    hazardSlope = den > 0 ? num / den : null;
  }
  if (cfg.maxHazardIqr != null && hazardIqr != null && hazardIqr > cfg.maxHazardIqr) {
    problems.push('hazard-iqr-over-limit');
  }
  if (cfg.maxAbsHazardSlope != null && hazardSlope != null &&
      Math.abs(hazardSlope) > cfg.maxAbsHazardSlope) {
    problems.push('hazard-slope-over-limit');
  }

  const restrictedMeanRetainedPeriods = completePeriods > 0 &&
    cumulativeRates.slice(0, completePeriods).every((r) => r != null)
    ? cumulativeRates.slice(0, completePeriods).reduce<number>((a, r) => a + (1 - r!), 0)
    : null;
  const hazardAcceleration = completePeriods >= 2 &&
    hazards[completePeriods - 1] != null && hazards[completePeriods - 2] != null
    ? hazards[completePeriods - 1]! - hazards[completePeriods - 2]!
    : null;
  const conditionalRetention = completePeriods >= 1 &&
    cumulativeRates[0] != null && cumulativeRates[completePeriods - 1] != null &&
    cumulativeRates[0]! < 1
    ? (1 - cumulativeRates[completePeriods - 1]!) / (1 - cumulativeRates[0]!)
    : null;

  if (
    cfg.maxLastPeriodCumulativeRate != null && lastCompleteCumulativeRate != null &&
    lastCompleteCumulativeRate > cfg.maxLastPeriodCumulativeRate
  ) {
    problems.push('last-period-cumulative-over-limit');
  }

  let state: ChurnCohortV5State = 'judged';
  if (problems.some((p) => !LIMIT_PROBLEMS.some((lp) => p === lp || p.startsWith(`${lp}:`)))) {
    state = 'invalid';
  } else if (cfg.minCohortSize == null || cfg.minCompletePeriods == null) {
    state = 'invalid';
    problems.push('gate-not-configured');
  } else if (cohort.size < cfg.minCohortSize) state = 'insufficient-sample';
  else if (completePeriods < cfg.minCompletePeriods) state = 'immature';

  const passed = cfg.enabled && state === 'judged' && problems.length === 0;
  return {
    cohortId: cohort.cohortId, tier: cohort.tier, channel: cohort.channel,
    segment: cohort.segment, tenureBand: cohort.tenureBand, state, size: cohort.size, completePeriods,
    cumulative, cumulativeRates, hazards, impliedRetained, lastRetainedRate,
    quartile25Age, halfChurnAge, quartile75Age, quantileCensored,
    peakHazardAge, peakHazard, peakHazardTies,
    medianHazard, hazardVolatility, longestZeroChurnStreak, incrementConcentration,
    firstPeriodShare, hazardTrend, lastCompleteCumulativeRate, wilsonInterval,
    reasonShares, reasonConcentration, reasonCoverage,
    cumulativeReactivated, reactivationRate, netRetained,
    cumulativeReChurned, reChurnShare, saveSuccessRate, saveCoverage,
    cumulativeDowngraded, cumulativePaused, substitutionShare, substitutionCoverage,
    lastPendingCancel, pendingCancelShare, pendingCancelCoverage,
    hazardIqr, cumulativeHazard, hazardSlope,
    restrictedMeanRetainedPeriods, hazardAcceleration, conditionalRetention,
    problems, passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeChurnCohortsV5(
  cohorts: ChurnCohortV5[],
  cfg: ChurnCohortV5Config,
  nowIso: string,
  declared?: { pooledCumulativeRates?: Record<number, number> | null; fingerprint?: string | null },
): ChurnCohortV5Summary {
  checkConfig(cfg);
  const problems: string[] = [];
  if (!cohorts.length) problems.push('empty-batch');
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (seen.has(c.cohortId)) problems.push(`duplicate-cohort:${c.cohortId}`);
    seen.add(c.cohortId);
  }
  const base = cohorts[0];
  const aligned = cohorts.map((c) => base != null &&
    c.tier === base.tier && c.windowKind === base.windowKind &&
    c.channel === base.channel && c.segment === base.segment &&
    c.tenureBand === base.tenureBand);
  if (cohorts.length > 1 && aligned.some((a) => !a)) problems.push('mixed-cohorts');
  const verdicts = cohorts.map((c) => judgeChurnCohortV5(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledChurnV5Age[] = [];
  for (let age = 0; age < maxAge; age++) {
    let denominator = 0; let cumulative = 0; let churnedInPeriod = 0;
    let atRiskStart = 0; let n = 0;
    cohorts.forEach((c, i) => {
      if (!aligned[i]) return;
      const p = c.periods.find((x) => x.period === age);
      const cum = verdicts[i].cumulative[age];
      if (p?.complete && verdicts[i].state !== 'invalid' &&
          age < verdicts[i].completePeriods && cum != null) {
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
  const ranking: ChurnCohortV5Summary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null && cohorts.length && base) {
    const pooledRate = pooled[compareAge]?.cumulativeRate ?? null;
    const entries: { cohortId: string; cumulativeRate: number }[] = [];
    cohorts.forEach((c, i) => {
      if (c.tier !== base.tier) { excludedFromCompare.push(`${c.cohortId}:incomparable-tier`); return; }
      if (c.windowKind !== base.windowKind) { excludedFromCompare.push(`${c.cohortId}:incomparable-window`); return; }
      if (c.channel !== base.channel) { excludedFromCompare.push(`${c.cohortId}:incomparable-channel`); return; }
      if (c.segment !== base.segment) { excludedFromCompare.push(`${c.cohortId}:incomparable-segment`); return; }
      if (c.tenureBand !== base.tenureBand) { excludedFromCompare.push(`${c.cohortId}:incomparable-tenure-band`); return; }
      const rate = verdicts[i].cumulativeRates[compareAge];
      if (rate == null || compareAge >= verdicts[i].completePeriods) {
        excludedFromCompare.push(`${c.cohortId}:age-not-complete`); return;
      }
      entries.push({ cohortId: c.cohortId, cumulativeRate: rate });
    });
    entries.sort((a, b) =>
      a.cumulativeRate - b.cumulativeRate || a.cohortId.localeCompare(b.cohortId));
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
    cohorts.map((c) => [c.cohortId, c.tier, c.windowKind, c.channel, c.segment, c.tenureBand, c.size,
      c.periods.map((p) => [p.period, p.churned, p.complete, p.voluntary ?? null,
        p.involuntary ?? null, p.unknownReason ?? null, p.reactivated ?? null,
        p.reChurned ?? null, p.saveAttempts ?? null, p.saveSucceeded ?? null,
        p.downgraded ?? null, p.paused ?? null, p.pendingCancel ?? null])]),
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

export function assertChurnCohortV5Usable(
  verdict: ChurnCohortV5Verdict,
  cfg: ChurnCohortV5Config,
): void {
  if (!cfg.enabled) throw new Error('churn-cohort-v5 disabled');
  if (!verdict.passed) throw new Error(`churn-cohort-v5 not passed: ${verdict.state}`);
}
