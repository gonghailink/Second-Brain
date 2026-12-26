// 意义引擎总线会员试用队列三版片 · 新功能(liudi-new-s6w162-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员试用队列 trial-cohort 口径模型,不真收费、不真开通、
//   不真试用转化任何会员、不真追踪用户、不碰 D1、不部署。金额不出现
//   不计算,price=null;档位只作标签,档位价/数值不写死,灵活配置
//   在会员系统。用户 AI 与用户同一用户同一开关,不另设口径。
// - 与试用转化/漏斗/激活队列片分工:试用转化片管单个样本谁有资格、哪次
//   付费算试用转化、窗内窗外与对照增量;漏斗管阶段人数;本片管
//   多队列逐期试用转化曲线本身——按队列年龄对齐比较逐期试用转化率、
//   累计试用转化率、首期试用转化率、何时累计过半、哪期试用转化最强,并单列
//   试用期内试用转化/试用后试用转化与试用到期未转化分账。判定备齐≠已真试用转化≠已
//   收费≠已送达,不产生权益、不触发扣款;试用转化后退费/流失不冲抵
//   本片毛曲线,已试用转化者不重复进试用转化分子,续费/升级/降级不
//   冒充试用转化,老会员回来不进本片分母。
// - 队列身份三对齐:起始档位(tier)、计费窗类(month/quarter/year)
//   与渠道(channel)都相同才可比,异档/异窗/异渠道恒判
//   incomparable 点名排除,不拿老队列第 8 期比新队列第 1 期。合
//   并混口径照报但点名 mixed-cohorts,不冒充同口径合并结论
//   (passed 恒 false)。
// - 逐期登记在险、试用转化与试用到期未转化:每期 eligible=期初尚未首次
//   试用转化且未流失人数,converted=本期首次付费试用转化人数,lapsed=本
//   期试用到期未转化(资格窗结束未转化/同意撤回/删号)人数;恒
//   0<=converted+lapsed<=eligible<=size;首期 eligible 不得超队列
//   规模,其后 eligible 不得超上期 eligible-converted-lapsed(已
//   试用转化/已流失者不再在险,凭空变多逐期点名)。当前未转化=size-
//   累计试用转化-累计试用到期未转化逐期对账。逐期试用转化率=converted/
//   eligible,eligible 为零恒 null 不垫;逐期试用到期未转化率=lapsed/
//   eligible,分母为零恒 null。声明逐期率/累计率与重算对版。
// - 试用转化类分账:每期 converted 须拆 convertedDuringTrial(试用期内试用转化)+
//   convertedAfterTrial(试用后试用转化),两件齐且和=converted,不齐/对不上
//   逐期点名;两类分开报不混报,期内累计率单列露出。试用窗长短
//   由会员系统灵活配置,本片只收拆分数不写死窗。
// - 累计试用转化率=累计试用转化人数/size,逐期单调不减,累计试用转化+
//   累计流失超规模逐期点名;censored 期逐期率/累计率/流失率恒
//   null,不拿半期冒充整期。完整期前缀:period 从 0 连续不跳期;
//   complete 必须构成前缀,一旦某期未走完(censored),其后不得再
//   报 complete。
// - 首期试用转化率=第 0 期试用转化率单列;过半年龄=首个完整期累计试用转化
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推;最强
//   试用转化期=完整期试用转化率最大者,并列取最早并点名并列期数,无完
//   整期恒 null。末完整期累计试用转化/累计试用期内试用转化/累计试用后试用转化/
//   累计试用到期未转化/当前未转化如实报,流失只分账露出不冲抵毛累计。
// - 合并曲线按年龄加权:同年龄完整队列 converted 合计/eligible
//   合计得合并逐期率,合并累计率=合并累计试用转化人数/参与队列规模
//   合计,合并试用期内试用转化率=convertedDuringTrial 合计/eligible 合计,合并流失
//   率=lapsed 合计/eligible 合计,不拿各队列率简单平均冒充;该
//   年龄无完整队列或分母为零合并率恒 null,参与数如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整
//   且与首队列同档同窗同渠道的队列,未完整/异档/异窗/异渠道逐
//   件点名排除;累计试用转化率高者名次靠前,并列同名次;极差=max-
//   min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不
//   下结论;样本不足 insufficient-sample,完整期不足 immature,
//   曲线照报但 passed 恒 false。末完整期累计试用转化率下限配置注入,
//   未注入恒 null 不垫判定,跌破点名,不四舍五入凑过线。
// - 声明合并累计率/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。原文码/IP/设备号/金额不进账。
// - 二版补五件:四对齐(档位+窗类+渠道+客群段)才可比,异段
//   incomparable-segment 排除点名、缺段 invalid;替代转化分账
//   downgradedConverted/pausedConverted 逐期可报,报了两件齐且
//   和不超 converted,不齐/超界逐期点名,没报恒 null 不猜,覆盖
//   率如实报,降级/暂停转化永不冒充原档转化、永不冲抵毛曲线;
//   风险分布:转化率中位数、波动(总体标准差)、零转化最长连串
//   (只数完整期)、转化集中度=逐期转化量平方和/累计转化平方,
//   无有效数据恒 null;新门槛(替代占比/波动/集中度上限)未注入
//   不垫判定,注入超限逐件点名且不判 invalid。
// - 三版补五件:五对齐(档位+窗类+渠道+客群段+试用窗带
//   trialBand)才可比,异试用窗带 incomparable-trial-band 排除
//   点名、合并混口径 mixed-cohorts 点名、缺试用窗带 invalid,
//   标签只作标签不写死试用天数;待决定存量 pendingDecision
//   (试用到期已到、付款/决定待确认)逐期可报,恒不超当期期末
//   未转化存量(size-累计转化-累计到期未转化),超了逐期点名,
//   没报恒 null 不猜,待决定仍未转化、不算已转化也不算已流失、
//   永不冲抵毛曲线,末期存量/占比/覆盖率如实报,占比上限配置
//   注入、未注入不垫判定;风险分布补充:转化率四分位距 IQR
//   (线性插值分位)、累计风险(完整期转化率之和)、转化率斜率
//   (对年龄最小二乘),有效率不足恒 null,IQR/斜率绝对值上限
//   配置注入、未注入不垫判定,超限点名且不判 invalid。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const TRIAL_COHORT_V3_WINDOW_KINDS = ['month', 'quarter', 'year'] as const;
export type TrialCohortV3WindowKind = (typeof TRIAL_COHORT_V3_WINDOW_KINDS)[number];

export interface TrialCohortV3Period {
  period: number;
  /** 期初尚未转化且未流失人数。 */
  eligible: number;
  /** 本期首次付费试用转化人数。 */
  converted: number;
  /** 本期试用期内试用转化,与 convertedAfterTrial 和须等于 converted。 */
  convertedDuringTrial: number;
  /** 本期试用后试用转化,与试用期内试用转化分开报不混报。 */
  convertedAfterTrial: number;
  /** 本期试用到期未转化人数,只分账不冲抵毛曲线。 */
  lapsed: number;
  complete: boolean;
  downgradedConverted?: number | null;
  pausedConverted?: number | null;
  /** 期末待决定存量(到期已到、付款/决定待确认),仍未转化,不冲抵毛曲线。 */
  pendingDecision?: number | null;
  declaredRate?: number | null;
  declaredCumulativeRate?: number | null;
}

export interface TrialCohortV3 {
  cohortId: string;
  /** 档位标签,只作标签不带价格。 */
  tier: string;
  windowKind: TrialCohortV3WindowKind;
  /** 注册渠道标签,只作对齐标签。 */
  channel: string;
  /** 客群段标签,只作对齐标签。 */
  segment: string;
  /** 试用窗带标签,只作对齐标签不写死试用天数。 */
  trialBand: string;
  windowStartAt: string;
  size: number;
  periods: TrialCohortV3Period[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  amount?: number | null;
}

export interface TrialCohortV3Config {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  compareAge?: number | null;
  minLastCumulativeTrialConversionRate?: number | null;
  maxSubstituteShare?: number | null;
  maxVolatility?: number | null;
  maxConcentration?: number | null;
  maxLastPendingShare?: number | null;
  maxIqr?: number | null;
  maxAbsSlope?: number | null;
}

export type TrialCohortV3State = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface TrialCohortV3Verdict {
  cohortId: string;
  state: TrialCohortV3State;
  size: number;
  completePeriods: number;
  trialConversionRates: (number | null)[];
  cumulativeRates: (number | null)[];
  convertedDuringTrialCumulativeRates: (number | null)[];
  lapseRates: (number | null)[];
  firstPeriodTrialConversionRate: number | null;
  cumulativeConverted: number | null;
  cumulativeConvertedDuringTrial: number | null;
  cumulativeConvertedAfterTrial: number | null;
  cumulativeLapsed: number | null;
  stillNotConverted: number | null;
  halfConversionAge: number | null;
  halfConversionCensored: boolean;
  peakConversionAge: number | null;
  peakTrialConversionRate: number | null;
  peakConversionTies: number;
  lastCompleteCumulativeRate: number | null;
  substituteShares: (number | null)[];
  substituteCoverage: number | null;
  medianRate: number | null;
  volatility: number | null;
  zeroStreak: number;
  concentration: number | null;
  pendingDecisions: (number | null)[];
  pendingCoverage: number | null;
  lastPendingDecision: number | null;
  lastPendingShare: number | null;
  iqrRate: number | null;
  cumulativeHazard: number | null;
  rateSlope: number | null;
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledTrialConversionV3Age {
  age: number;
  cohorts: number;
  eligible: number;
  converted: number;
  convertedDuringTrial: number;
  convertedAfterTrial: number;
  lapsed: number;
  trialConversionRate: number | null;
  cumulativeRate: number | null;
  convertedDuringTrialRate: number | null;
  lapseRate: number | null;
  substituteShare: number | null;
  pendingDecision: number | null;
  pendingShare: number | null;
}

export interface TrialCohortV3Summary {
  cohorts: number;
  judged: number;
  pooled: PooledTrialConversionV3Age[];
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

function checkConfig(cfg: TrialCohortV3Config): void {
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
    cfg.minLastCumulativeTrialConversionRate != null &&
    (!Number.isFinite(cfg.minLastCumulativeTrialConversionRate) ||
      cfg.minLastCumulativeTrialConversionRate < 0 || cfg.minLastCumulativeTrialConversionRate > 1)
  ) {
    throw new Error('bad config minLastCumulativeTrialConversionRate');
  }
  for (const [v, name] of [
    [cfg.maxSubstituteShare, 'maxSubstituteShare'],
    [cfg.maxVolatility, 'maxVolatility'],
    [cfg.maxConcentration, 'maxConcentration'],
    [cfg.maxLastPendingShare, 'maxLastPendingShare'],
    [cfg.maxIqr, 'maxIqr'],
    [cfg.maxAbsSlope, 'maxAbsSlope'],
  ] as const) {
    if (v != null && (!Number.isFinite(v) || v < 0 || v > 1)) throw new Error(`bad config ${name}`);
  }
}

const isCount = (v: number) => Number.isInteger(v) && v >= 0;

export function judgeTrialCohortV3(
  cohort: TrialCohortV3,
  cfg: TrialCohortV3Config,
  nowIso: string,
): TrialCohortV3Verdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.tier) problems.push('missing-tier');
  if (!cohort.channel) problems.push('missing-channel');
  if (!cohort.segment) problems.push('missing-segment');
  if (!cohort.trialBand) problems.push('missing-trial-band');
  if (!TRIAL_COHORT_V3_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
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
  let cumulativeLapsedAll = 0;
  periods.forEach((p, i) => {
    if (p.period !== i) problems.push(`period-gap:${p.period}`);
    const eligibleOk = isCount(p.eligible);
    const convertedOk = isCount(p.converted);
    const convertedDuringTrialOk = isCount(p.convertedDuringTrial);
    const convertedAfterTrialOk = isCount(p.convertedAfterTrial);
    const lapsedOk = isCount(p.lapsed);
    if (!eligibleOk) problems.push(`eligible-out-of-range:${p.period}`);
    if (!convertedOk) problems.push(`converted-out-of-range:${p.period}`);
    if (!convertedDuringTrialOk) problems.push(`convertedDuringTrial-out-of-range:${p.period}`);
    if (!convertedAfterTrialOk) problems.push(`convertedAfterTrial-out-of-range:${p.period}`);
    if (!lapsedOk) problems.push(`lapsed-out-of-range:${p.period}`);
    const subD = p.downgradedConverted; const subP = p.pausedConverted;
    if ((subD == null) !== (subP == null)) problems.push(`substitute-incomplete:${p.period}`);
    else if (subD != null && subP != null) {
      if (!isCount(subD) || !isCount(subP)) problems.push(`substitute-out-of-range:${p.period}`);
      else if (convertedOk && subD + subP > p.converted) problems.push(`substitute-over-converted:${p.period}`);
    }
    if (convertedOk && convertedDuringTrialOk && convertedAfterTrialOk && p.convertedDuringTrial + p.convertedAfterTrial !== p.converted) {
      problems.push(`convertedDuringTrial-convertedAfterTrial-mismatch:${p.period}`);
    }
    if (eligibleOk && convertedOk && lapsedOk && p.converted + p.lapsed > p.eligible) {
      problems.push(`exits-over-eligible:${p.period}`);
    }
    if (eligibleOk && sizeOk && p.eligible > cohort.size) {
      problems.push(`eligible-over-size:${p.period}`);
    }
    if (i > 0 && eligibleOk) {
      const prev = periods[i - 1];
      if (
        isCount(prev.eligible) && isCount(prev.converted) && isCount(prev.lapsed) &&
        p.eligible > prev.eligible - prev.converted - prev.lapsed
      ) {
        problems.push(`eligible-exceeds-prior-at-risk:${p.period}`);
      }
    }
    if (convertedOk) cumulative += p.converted;
    if (lapsedOk) cumulativeLapsedAll += p.lapsed;
    if (sizeOk && cumulative + cumulativeLapsedAll > cohort.size) {
      problems.push(`cumulative-exits-over-size:${p.period}`);
    }
    if (p.pendingDecision != null) {
      if (!isCount(p.pendingDecision)) problems.push(`pending-out-of-range:${p.period}`);
      else if (sizeOk && p.pendingDecision > cohort.size - cumulative - cumulativeLapsedAll) {
        problems.push(`pending-over-still:${p.period}`);
      }
    }
    if (p.declaredRate != null) {
      const actual = eligibleOk && convertedOk && p.eligible > 0 ? p.converted / p.eligible : null;
      if (actual == null || Math.abs(actual - p.declaredRate) > 1e-9) {
        problems.push(`declared-rate-mismatch:${p.period}`);
      }
    }
    if (p.declaredCumulativeRate != null) {
      const actual = sizeOk && convertedOk ? cumulative / cohort.size : null;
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

  const trialConversionRates: (number | null)[] = [];
  const cumulativeRates: (number | null)[] = [];
  const convertedDuringTrialCumulativeRates: (number | null)[] = [];
  const lapseRates: (number | null)[] = [];
  let running = 0;
  let runningConvertedDuringTrial = 0;
  let runningConvertedAfterTrial = 0;
  let runningLapsed = 0;
  periods.forEach((p, i) => {
    const valid =
      isCount(p.eligible) && isCount(p.converted) && isCount(p.convertedDuringTrial) &&
      isCount(p.convertedAfterTrial) && isCount(p.lapsed) &&
      p.convertedDuringTrial + p.convertedAfterTrial === p.converted &&
      p.converted + p.lapsed <= p.eligible;
    const inComplete = i < completePeriods && valid;
    if (inComplete) {
      running += p.converted; runningConvertedDuringTrial += p.convertedDuringTrial;
      runningConvertedAfterTrial += p.convertedAfterTrial; runningLapsed += p.lapsed;
    }
    trialConversionRates.push(inComplete && p.eligible > 0 ? p.converted / p.eligible : null);
    cumulativeRates.push(inComplete && sizeOk ? running / cohort.size : null);
    convertedDuringTrialCumulativeRates.push(inComplete && sizeOk ? runningConvertedDuringTrial / cohort.size : null);
    lapseRates.push(inComplete && p.eligible > 0 ? p.lapsed / p.eligible : null);
  });

  let halfConversionAge: number | null = null;
  for (let i = 0; i < completePeriods; i++) {
    if (cumulativeRates[i] != null && cumulativeRates[i]! >= 0.5) { halfConversionAge = i; break; }
  }
  const halfConversionCensored = halfConversionAge == null && completePeriods > 0;

  let peakConversionAge: number | null = null;
  let peakTrialConversionRate: number | null = null;
  let peakConversionTies = 0;
  trialConversionRates.forEach((r, i) => {
    if (r == null) return;
    if (peakTrialConversionRate == null || r > peakTrialConversionRate) {
      peakTrialConversionRate = r; peakConversionAge = i; peakConversionTies = 1;
    } else if (r === peakTrialConversionRate) peakConversionTies++;
  });

  const firstPeriodTrialConversionRate = completePeriods > 0 ? trialConversionRates[0] : null;
  const cumulativeConverted = completePeriods > 0 ? running : null;
  const cumulativeConvertedDuringTrial = completePeriods > 0 ? runningConvertedDuringTrial : null;
  const cumulativeConvertedAfterTrial = completePeriods > 0 ? runningConvertedAfterTrial : null;
  const cumulativeLapsed = completePeriods > 0 ? runningLapsed : null;
  const stillNotConverted =
    completePeriods > 0 && sizeOk ? cohort.size - running - runningLapsed : null;
  const lastCompleteCumulativeRate =
    completePeriods > 0 ? cumulativeRates[completePeriods - 1] : null;

  const substituteShares = periods.map((p, i) =>
    i < completePeriods && p.downgradedConverted != null && p.pausedConverted != null &&
    isCount(p.downgradedConverted) && isCount(p.pausedConverted) &&
    p.downgradedConverted + p.pausedConverted <= p.converted && p.converted > 0
      ? (p.downgradedConverted + p.pausedConverted) / p.converted : null);
  const reportedSub = periods.filter((p, i) =>
    i < completePeriods && p.downgradedConverted != null && p.pausedConverted != null).length;
  const substituteCoverage = completePeriods > 0 ? reportedSub / completePeriods : null;
  const validRates = trialConversionRates.filter((r): r is number => r != null);
  let medianRate: number | null = null;
  let volatility: number | null = null;
  if (validRates.length) {
    const sorted = [...validRates].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    medianRate = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    const mean = validRates.reduce((a, r) => a + r, 0) / validRates.length;
    volatility = Math.sqrt(validRates.reduce((a, r) => a + (r - mean) ** 2, 0) / validRates.length);
  }
  let zeroStreak = 0; let curZero = 0;
  for (let i = 0; i < completePeriods; i++) {
    if (periods[i].converted === 0) { curZero++; zeroStreak = Math.max(zeroStreak, curZero); }
    else curZero = 0;
  }
  const concentration = running > 0
    ? periods.slice(0, completePeriods).reduce((a, p) => a + p.converted ** 2, 0) / running ** 2
    : null;
  const pendingDecisions = periods.map((p, i) =>
    i < completePeriods && p.pendingDecision != null && isCount(p.pendingDecision)
      ? p.pendingDecision : null);
  const reportedPending = pendingDecisions.filter((v) => v != null).length;
  const pendingCoverage = completePeriods > 0 ? reportedPending / completePeriods : null;
  const lastPendingDecision = completePeriods > 0 ? pendingDecisions[completePeriods - 1] : null;
  const lastPendingShare =
    lastPendingDecision != null && stillNotConverted != null && stillNotConverted > 0
      ? lastPendingDecision / stillNotConverted : null;
  let iqrRate: number | null = null;
  let cumulativeHazard: number | null = null;
  let rateSlope: number | null = null;
  if (validRates.length) {
    const sorted = [...validRates].sort((a, b) => a - b);
    const quantile = (q: number) => {
      const pos = (sorted.length - 1) * q;
      const lo = Math.floor(pos);
      const hi = Math.ceil(pos);
      return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
    };
    iqrRate = quantile(0.75) - quantile(0.25);
    cumulativeHazard = validRates.reduce((a, r) => a + r, 0);
  }
  const ratePoints = trialConversionRates
    .map((r, i) => (r == null ? null : { x: i, y: r }))
    .filter((pt): pt is { x: number; y: number } => pt != null);
  if (ratePoints.length >= 2) {
    const mx = ratePoints.reduce((a, pt) => a + pt.x, 0) / ratePoints.length;
    const my = ratePoints.reduce((a, pt) => a + pt.y, 0) / ratePoints.length;
    const den = ratePoints.reduce((a, pt) => a + (pt.x - mx) ** 2, 0);
    rateSlope = den > 0
      ? ratePoints.reduce((a, pt) => a + (pt.x - mx) * (pt.y - my), 0) / den : null;
  }
  if (cfg.maxLastPendingShare != null && lastPendingShare != null && lastPendingShare > cfg.maxLastPendingShare) {
    problems.push('pending-share-above-ceiling');
  }
  if (cfg.maxIqr != null && iqrRate != null && iqrRate > cfg.maxIqr) {
    problems.push('iqr-above-ceiling');
  }
  if (cfg.maxAbsSlope != null && rateSlope != null && Math.abs(rateSlope) > cfg.maxAbsSlope) {
    problems.push('slope-above-ceiling');
  }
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

  if (
    cfg.minLastCumulativeTrialConversionRate != null && lastCompleteCumulativeRate != null &&
    lastCompleteCumulativeRate < cfg.minLastCumulativeTrialConversionRate
  ) {
    problems.push('last-cumulative-under-limit');
  }

  let state: TrialCohortV3State = 'judged';
  const softProblems = ['last-cumulative-under-limit', 'substitute-share-above-ceiling',
    'volatility-above-ceiling', 'concentration-above-ceiling', 'pending-share-above-ceiling',
    'iqr-above-ceiling', 'slope-above-ceiling'];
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
    trialConversionRates, cumulativeRates, convertedDuringTrialCumulativeRates, lapseRates,
    firstPeriodTrialConversionRate,
    cumulativeConverted, cumulativeConvertedDuringTrial, cumulativeConvertedAfterTrial, cumulativeLapsed,
    stillNotConverted,
    halfConversionAge, halfConversionCensored,
    peakConversionAge, peakTrialConversionRate, peakConversionTies,
    lastCompleteCumulativeRate, substituteShares, substituteCoverage,
    medianRate, volatility, zeroStreak, concentration,
    pendingDecisions, pendingCoverage, lastPendingDecision, lastPendingShare,
    iqrRate, cumulativeHazard, rateSlope, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeTrialCohortV3s(
  cohorts: TrialCohortV3[],
  cfg: TrialCohortV3Config,
  nowIso: string,
  declared?: { pooledCumulativeRates?: Record<number, number> | null; fingerprint?: string | null },
): TrialCohortV3Summary {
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
      (c) => c.tier !== first.tier || c.windowKind !== first.windowKind || c.channel !== first.channel || c.segment !== first.segment || c.trialBand !== first.trialBand,
    )) {
      problems.push('mixed-cohorts');
    }
  }
  const verdicts = cohorts.map((c) => judgeTrialCohortV3(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledTrialConversionV3Age[] = [];
  for (let age = 0; age < maxAge; age++) {
    let eligible = 0; let converted = 0; let convertedDuringTrial = 0; let convertedAfterTrial = 0; let lapsed = 0; let n = 0;
    let cumulativeConverted = 0; let cumulativeSize = 0;
    let subNum = 0; let subDen = 0;
    let pendingSum = 0; let pendingReported = 0; let cumulativeLapsedPooled = 0;
    cohorts.forEach((c, i) => {
      if (verdicts[i].state === 'invalid' || age >= verdicts[i].completePeriods) return;
      const p = c.periods.find((x) => x.period === age);
      if (!p?.complete) return;
      eligible += p.eligible;
      converted += p.converted;
      convertedDuringTrial += p.convertedDuringTrial;
      convertedAfterTrial += p.convertedAfterTrial;
      lapsed += p.lapsed;
      if (p.downgradedConverted != null && p.pausedConverted != null) {
        subNum += p.downgradedConverted + p.pausedConverted; subDen += p.converted;
      }
      if (p.pendingDecision != null) { pendingSum += p.pendingDecision; pendingReported++; }
      n++;
      cumulativeSize += c.size;
      for (const q of c.periods) {
        if (q.period <= age && q.period < verdicts[i].completePeriods) {
          cumulativeConverted += q.converted;
          cumulativeLapsedPooled += q.lapsed;
        }
      }
    });
    pooled.push({
      age, cohorts: n, eligible, converted,
      convertedDuringTrial: convertedDuringTrial, convertedAfterTrial: convertedAfterTrial, lapsed,
      trialConversionRate: eligible > 0 ? converted / eligible : null,
      cumulativeRate: cumulativeSize > 0 ? cumulativeConverted / cumulativeSize : null,
      convertedDuringTrialRate: eligible > 0 ? convertedDuringTrial / eligible : null,
      lapseRate: eligible > 0 ? lapsed / eligible : null,
      substituteShare: subDen > 0 ? subNum / subDen : null,
      pendingDecision: pendingReported > 0 ? pendingSum : null,
      pendingShare: pendingReported > 0 &&
        cumulativeSize - cumulativeConverted - cumulativeLapsedPooled > 0
        ? pendingSum / (cumulativeSize - cumulativeConverted - cumulativeLapsedPooled) : null,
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
  const ranking: TrialCohortV3Summary['ranking'] = [];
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
      if (c.trialBand !== base.trialBand) { excludedFromCompare.push(`${c.cohortId}:incomparable-trial-band`); return; }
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
    cohorts.map((c) => [c.cohortId, c.tier, c.windowKind, c.channel, c.segment, c.trialBand, c.size,
      c.periods.map((p) => [p.period, p.eligible, p.converted, p.convertedDuringTrial,
        p.convertedAfterTrial, p.lapsed, p.complete, p.downgradedConverted ?? null, p.pausedConverted ?? null, p.pendingDecision ?? null])]),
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

export function assertTrialCohortV3Usable(
  verdict: TrialCohortV3Verdict,
  cfg: TrialCohortV3Config,
): void {
  if (!cfg.enabled) throw new Error('trial-cohort-v3 disabled');
  if (!verdict.passed) throw new Error(`trial-cohort-v3 not passed: ${verdict.state}`);
}
