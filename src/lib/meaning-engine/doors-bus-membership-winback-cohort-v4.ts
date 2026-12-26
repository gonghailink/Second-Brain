// 意义引擎总线会员挽回队列四版片 · 新功能(liudi-new-s6w160-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员挽回队列四版 winback-cohort-v4 口径模型,不真收费、不真
//   开通、不真召回/联系任何会员、不真追踪用户、不碰 D1、不部署。
//   金额不出现不计算,price=null;档位/渠道只作标签,档位价/数值
//   不写死,灵活配置在会员系统。用户 AI 与用户同一用户同一开关。
// - 与三版分工:三版管五对齐、触达漏斗、优惠/自然与替代挽回
//   分账、二次召回/二次流失、净在册与再流失风险分布;四版补
//   流失时长带六对齐、深度召回分账(只打开/只登录的浅回来不
//   冒充深度回来)、触达强度(尝试/在险)、再流失四分位距与
//   累计风险、召回率斜率。判定备齐≠已真挽回≠已收费≠已送达,不产生权益、不
//   触发扣款;二次召回不重复进首次召回分子,毛曲线永不被再流失/
//   二次流失/替代挽回冲抵。
// - 队列身份六对齐:流失前档位(tier)、流失成因(churnReason)、
//   计费窗类(month/quarter/year)、召回渠道(channel)、客群段
//   (segment)与流失时长带(dormancyBand)都相同才可比,异档/异
//   成因/异窗/异渠道/异段/异时长带恒判
//   incomparable 点名排除,不拿
//   邮件召回报短信召回、不拿价格流失比服务流失。合并混口径照报
//   但点名 mixed-cohorts,不冒充同口径合并结论(passed 恒 false)。
// - 逐期登记在险、触达漏斗、首次召回、再流失、二次召回与二次
//   流失:eligible=期初尚未首次召回且仍可触达人数,attempts=本期
//   触达尝试次数(事件数可超人数),reached=本期实际触达人数,
//   wonBack=本期首次召回人数,reChurned=本期召回后再流失人数,
//   reWonBack=本期再流失后二次召回人数,secondChurned=本期二次
//   召回后再流失人数。恒 0<=wonBack<=reached<=eligible<=size,
//   reached<=attempts(没尝试不许声称触达);首期 eligible 不超规模,
//   其后 eligible 不超上期 eligible-wonBack,凭空变多逐期点名。
//   优惠分账:wonBackWithOffer+wonBackOrganic 须等于 wonBack,不齐
//   逐期点名,优惠召回不冒充自然召回,优惠占比只按完整期算。
// - 在册链逐期对账:再流失不超期初回返+本期首次召回;二次召回
//   累计不超累计再流失;二次流失不超期初二次在册+本期二次召回;
//   净在册=累计首次召回-累计再流失+累计二次召回-累计二次流失
//   恒不为负。逐期率分母为零恒 null 不垫:召回率=wonBack/eligible,
//   触达率=reached/eligible,触达转化率=wonBack/reached,再流失率=
//   reChurned/(期初回返+wonBack),二次召回率=reWonBack/(期初待
//   二次召回池),池为零恒 null。声明逐期率/累计率与重算对版。
// - 累计首次召回率=累计首次召回/size 单调不减,超规模逐期点名;
//   censored 期一切率恒 null,不拿半期冒充整期;complete 必须构成
//   前缀,一旦 censored 其后不得再报 complete。首期率单列;过半
//   年龄=首个完整期累计>=0.5 的年龄,未过半恒 null 明标 censored
//   不外推;最强召回期并列取最早并点名并列数。触达覆盖率与优惠
//   占比只按已报完整期算,覆盖如实报,未报恒 null 不猜。
// - 再流失风险加速度=末两完整期再流失率差,不足两期或任一 null
//   恒 null;截尾平均在册期数=完整期净在册率之和,不冒充全生命
//   周期。合并曲线按年龄加权(wonBack/eligible、reached/eligible、
//   合计相除),不拿各队列率简单平均冒充;该年龄无完整队列或
//   分母为零合并率恒 null,参与数如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整
//   且四对齐的队列,未完整/异档/异成因/异窗/异渠道逐件点名排除;
//   累计召回率高者靠前,并列同名次;极差=max-min,不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不
//   下结论;样本不足 insufficient-sample,完整期不足 immature,
//   曲线照报但 passed 恒 false。末完整期累计召回率下限、触达率
//   下限、优惠占比上限、二次流失占比上限配置注入,未注入恒 null
//   不垫判定,跌破/超限点名,不四舍五入凑过线。
// - 声明合并累计率/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。原文码/IP/设备号/金额不进账。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const WINBACK_COHORT_V4_WINDOW_KINDS = ['month', 'quarter', 'year'] as const;
export type WinbackCohortV4WindowKind = (typeof WINBACK_COHORT_V4_WINDOW_KINDS)[number];

export interface WinbackCohortV4Period {
  period: number;
  eligible: number;
  attempts: number;
  reached: number;
  wonBack: number;
  wonBackWithOffer: number;
  wonBackOrganic: number;
  reChurned: number;
  reWonBack: number;
  secondChurned: number;
  deepWonBack?: number | null;
  downgradedBack?: number | null;
  pausedBack?: number | null;
  complete: boolean;
  declaredRate?: number | null;
  declaredCumulativeRate?: number | null;
}

export interface WinbackCohortV4 {
  cohortId: string;
  tier: string;
  churnReason: string;
  channel: string;
  segment: string;
  dormancyBand: string;
  windowKind: WinbackCohortV4WindowKind;
  windowStartAt: string;
  size: number;
  periods: WinbackCohortV4Period[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  amount?: number | null;
}

export interface WinbackCohortV4Config {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  compareAge?: number | null;
  minLastCumulativeWinbackRate?: number | null;
  minReachRate?: number | null;
  maxOfferShare?: number | null;
  maxSecondChurnRatio?: number | null;
  maxSubstituteShare?: number | null;
  maxReChurnVolatility?: number | null;
  maxWinbackConcentration?: number | null;
  minCurrentlyBackRatio?: number | null;
  minDeepShare?: number | null;
  maxAttemptsPerEligible?: number | null;
  maxReChurnIqr?: number | null;
}

export type WinbackCohortV4State = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface WinbackCohortV4Verdict {
  cohortId: string;
  state: WinbackCohortV4State;
  size: number;
  completePeriods: number;
  winbackRates: (number | null)[];
  cumulativeRates: (number | null)[];
  reachRates: (number | null)[];
  reachedConversionRates: (number | null)[];
  reChurnRates: (number | null)[];
  reWinbackRates: (number | null)[];
  firstPeriodWinbackRate: number | null;
  cumulativeWonBack: number | null;
  cumulativeReChurned: number | null;
  cumulativeReWonBack: number | null;
  cumulativeSecondChurned: number | null;
  currentlyBack: number | null;
  offerShare: number | null;
  reachCoverage: number | null;
  secondChurnRatio: number | null;
  reChurnRiskAcceleration: number | null;
  truncatedMeanBackPeriods: number | null;
  substituteShare: number | null;
  substituteCoverage: number | null;
  reChurnMedian: number | null;
  reChurnVolatility: number | null;
  zeroWinbackStreak: number | null;
  winbackConcentration: number | null;
  currentlyBackRatio: number | null;
  cumulativeDeepWonBack: number | null;
  deepShare: number | null;
  deepCoverage: number | null;
  attemptsPerEligible: number | null;
  reChurnIqr: number | null;
  reChurnCumulativeRisk: number | null;
  winbackRateSlope: number | null;
  halfWinbackAge: number | null;
  halfWinbackCensored: boolean;
  peakWinbackAge: number | null;
  peakWinbackRate: number | null;
  peakWinbackTies: number;
  lastCompleteCumulativeRate: number | null;
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledWinbackV4Age {
  age: number;
  cohorts: number;
  eligible: number;
  reached: number;
  wonBack: number;
  reChurned: number;
  winbackRate: number | null;
  cumulativeRate: number | null;
  reachRate: number | null;
  reChurnRate: number | null;
}

export interface WinbackCohortV4Summary {
  cohorts: number;
  judged: number;
  pooled: PooledWinbackV4Age[];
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

const COUNT_FIELDS = [
  'eligible', 'attempts', 'reached', 'wonBack', 'wonBackWithOffer',
  'wonBackOrganic', 'reChurned', 'reWonBack', 'secondChurned',
] as const;

function checkConfig(cfg: WinbackCohortV4Config): void {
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
    [cfg.minLastCumulativeWinbackRate, 'minLastCumulativeWinbackRate'],
    [cfg.minReachRate, 'minReachRate'],
    [cfg.maxOfferShare, 'maxOfferShare'],
    [cfg.maxSecondChurnRatio, 'maxSecondChurnRatio'],
    [cfg.maxSubstituteShare, 'maxSubstituteShare'],
    [cfg.maxReChurnVolatility, 'maxReChurnVolatility'],
    [cfg.maxWinbackConcentration, 'maxWinbackConcentration'],
    [cfg.minCurrentlyBackRatio, 'minCurrentlyBackRatio'],
    [cfg.minDeepShare, 'minDeepShare'],
    [cfg.maxReChurnIqr, 'maxReChurnIqr'],
  ] as const) {
    if (v != null && (!Number.isFinite(v) || v < 0 || v > 1)) throw new Error(`bad config ${name}`);
  }
  if (cfg.maxAttemptsPerEligible != null &&
      (!Number.isFinite(cfg.maxAttemptsPerEligible) || cfg.maxAttemptsPerEligible <= 0)) {
    throw new Error('bad config maxAttemptsPerEligible');
  }
}

export function judgeWinbackCohortV4(
  cohort: WinbackCohortV4,
  cfg: WinbackCohortV4Config,
  nowIso: string,
): WinbackCohortV4Verdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.tier) problems.push('missing-tier');
  if (!cohort.churnReason) problems.push('missing-churn-reason');
  if (!cohort.channel) problems.push('missing-channel');
  if (!cohort.segment) problems.push('missing-segment');
  if (!cohort.dormancyBand) problems.push('missing-dormancy-band');
  if (!WINBACK_COHORT_V4_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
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
  let cumWon = 0; let cumReChurn = 0; let cumReWon = 0; let cumSecond = 0;
  periods.forEach((p, i) => {
    if (p.period !== i) problems.push(`period-gap:${p.period}`);
    const ok: Record<string, boolean> = {};
    for (const f of COUNT_FIELDS) {
      ok[f] = Number.isInteger(p[f]) && p[f] >= 0;
      if (!ok[f]) problems.push(`${f}-out-of-range:${p.period}`);
    }
    if (ok.wonBack && ok.reached && p.wonBack > p.reached) problems.push(`wonback-over-reached:${p.period}`);
    if (ok.reached && ok.eligible && p.reached > p.eligible) problems.push(`reached-over-eligible:${p.period}`);
    if (ok.reached && ok.attempts && p.reached > p.attempts) problems.push(`reached-over-attempts:${p.period}`);
    if (ok.eligible && sizeOk && p.eligible > cohort.size) problems.push(`eligible-over-size:${p.period}`);
    if (ok.wonBackWithOffer && ok.wonBackOrganic && ok.wonBack &&
        p.wonBackWithOffer + p.wonBackOrganic !== p.wonBack) {
      problems.push(`offer-organic-mismatch:${p.period}`);
    }
    if (p.deepWonBack != null) {
      if (!Number.isInteger(p.deepWonBack) || p.deepWonBack < 0) {
        problems.push(`deep-out-of-range:${p.period}`);
      } else if (ok.wonBack && p.deepWonBack > p.wonBack) {
        problems.push(`deep-over-wonback:${p.period}`);
      }
    }
    const hasDown = p.downgradedBack != null;
    const hasPaused = p.pausedBack != null;
    if (hasDown !== hasPaused) problems.push(`substitute-incomplete:${p.period}`);
    else if (hasDown) {
      const downOk = Number.isInteger(p.downgradedBack) && p.downgradedBack! >= 0;
      const pausedOk = Number.isInteger(p.pausedBack) && p.pausedBack! >= 0;
      if (!downOk || !pausedOk) problems.push(`substitute-out-of-range:${p.period}`);
      else if (ok.wonBack && p.downgradedBack! + p.pausedBack! > p.wonBack) {
        problems.push(`substitute-over-wonback:${p.period}`);
      }
    }
    if (i > 0 && ok.eligible) {
      const prev = periods[i - 1];
      if (Number.isInteger(prev.eligible) && Number.isInteger(prev.wonBack) &&
          p.eligible > prev.eligible - prev.wonBack) {
        problems.push(`eligible-exceeds-prior-at-risk:${p.period}`);
      }
    }
    const backBefore = cumWon - cumReChurn + cumReWon - cumSecond;
    if (ok.reChurned && p.reChurned > backBefore + (ok.wonBack ? p.wonBack : 0) - (cumReWon - cumSecond)) {
      // 再流失只出自首次回返在册:期初首次在册+本期首次召回
      if (p.reChurned > (cumWon - cumReChurn) + (ok.wonBack ? p.wonBack : 0)) {
        problems.push(`rechurned-over-currently-back:${p.period}`);
      }
    }
    if (ok.wonBack) cumWon += p.wonBack;
    if (ok.reChurned) cumReChurn += p.reChurned;
    if (ok.reWonBack) {
      if (cumReWon + p.reWonBack > cumReChurn) problems.push(`rewonback-over-rechurned:${p.period}`);
      cumReWon += p.reWonBack;
    }
    if (ok.secondChurned) {
      if (cumSecond + p.secondChurned > cumReWon) problems.push(`second-churned-over-rewonback:${p.period}`);
      cumSecond += p.secondChurned;
    }
    if (sizeOk && cumWon > cohort.size) problems.push(`cumulative-over-size:${p.period}`);
    if (p.declaredRate != null) {
      const actual = ok.eligible && ok.wonBack && p.eligible > 0 ? p.wonBack / p.eligible : null;
      if (actual == null || Math.abs(actual - p.declaredRate) > 1e-9) {
        problems.push(`declared-rate-mismatch:${p.period}`);
      }
    }
    if (p.declaredCumulativeRate != null) {
      const actual = sizeOk && ok.wonBack ? cumWon / cohort.size : null;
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

  const winbackRates: (number | null)[] = [];
  const cumulativeRates: (number | null)[] = [];
  const reachRates: (number | null)[] = [];
  const reachedConversionRates: (number | null)[] = [];
  const reChurnRates: (number | null)[] = [];
  const reWinbackRates: (number | null)[] = [];
  let runWon = 0; let runReChurn = 0; let runReWon = 0; let runSecond = 0;
  let runOffer = 0; let runReached = 0; let runEligible = 0;
  let runSubstitute = 0; let runSubstituteWon = 0; let substituteReported = 0;
  let runDeep = 0; let runDeepWon = 0; let deepReported = 0; let runAttempts = 0;
  let winbackSq = 0; let zeroStreak = 0; let zeroWinbackStreak: number | null = null;
  let truncatedMeanBackPeriods: number | null = null;
  periods.forEach((p, i) => {
    const valid = COUNT_FIELDS.every((f) => Number.isInteger(p[f]) && p[f] >= 0) &&
      p.wonBack <= p.reached && p.reached <= p.eligible;
    const inComplete = i < completePeriods && valid;
    const firstBackBefore = runWon - runReChurn;
    const reWinPoolBefore = runReChurn - runReWon;
    if (inComplete) {
      runWon += p.wonBack; runReChurn += p.reChurned;
      runReWon += p.reWonBack; runSecond += p.secondChurned;
      runOffer += p.wonBackWithOffer; runReached += p.reached; runEligible += p.eligible;
      runAttempts += p.attempts;
      if (p.deepWonBack != null && Number.isInteger(p.deepWonBack) &&
          p.deepWonBack >= 0 && p.deepWonBack <= p.wonBack) {
        runDeep += p.deepWonBack; runDeepWon += p.wonBack; deepReported++;
      }
      winbackSq += p.wonBack * p.wonBack;
      zeroStreak = p.wonBack === 0 ? zeroStreak + 1 : 0;
      zeroWinbackStreak = Math.max(zeroWinbackStreak ?? 0, zeroStreak);
      if (p.downgradedBack != null && p.pausedBack != null &&
          Number.isInteger(p.downgradedBack) && Number.isInteger(p.pausedBack) &&
          p.downgradedBack >= 0 && p.pausedBack >= 0 &&
          p.downgradedBack + p.pausedBack <= p.wonBack) {
        runSubstitute += p.downgradedBack + p.pausedBack;
        runSubstituteWon += p.wonBack; substituteReported++;
      }
      if (sizeOk) {
        truncatedMeanBackPeriods = (truncatedMeanBackPeriods ?? 0) +
          (runWon - runReChurn + runReWon - runSecond) / cohort.size;
      }
    }
    winbackRates.push(inComplete && p.eligible > 0 ? p.wonBack / p.eligible : null);
    cumulativeRates.push(inComplete && sizeOk ? runWon / cohort.size : null);
    reachRates.push(inComplete && p.eligible > 0 ? p.reached / p.eligible : null);
    reachedConversionRates.push(inComplete && p.reached > 0 ? p.wonBack / p.reached : null);
    const reChurnDenom = firstBackBefore + (inComplete ? p.wonBack : 0);
    reChurnRates.push(inComplete && reChurnDenom > 0 ? p.reChurned / reChurnDenom : null);
    reWinbackRates.push(inComplete && reWinPoolBefore > 0 ? p.reWonBack / reWinPoolBefore : null);
  });

  let halfWinbackAge: number | null = null;
  for (let i = 0; i < completePeriods; i++) {
    if (cumulativeRates[i] != null && cumulativeRates[i]! >= 0.5) { halfWinbackAge = i; break; }
  }
  const halfWinbackCensored = halfWinbackAge == null && completePeriods > 0;

  let peakWinbackAge: number | null = null;
  let peakWinbackRate: number | null = null;
  let peakWinbackTies = 0;
  winbackRates.forEach((r, i) => {
    if (r == null) return;
    if (peakWinbackRate == null || r > peakWinbackRate) {
      peakWinbackRate = r; peakWinbackAge = i; peakWinbackTies = 1;
    } else if (r === peakWinbackRate) peakWinbackTies++;
  });

  const hasComplete = completePeriods > 0;
  const offerShare = hasComplete && runWon > 0 ? runOffer / runWon : null;
  const reachCoverage = hasComplete && runEligible > 0 ? runReached / runEligible : null;
  const secondChurnRatio = hasComplete && runReWon > 0 ? runSecond / runReWon : null;
  const substituteShare = substituteReported > 0 && runSubstituteWon > 0
    ? runSubstitute / runSubstituteWon : null;
  const substituteCoverage = hasComplete ? substituteReported / completePeriods : null;
  const reChurnVals = reChurnRates.slice(0, completePeriods)
    .filter((r) => r != null) as number[];
  const sortedReChurn = [...reChurnVals].sort((a, b) => a - b);
  const reChurnMedian = sortedReChurn.length
    ? (sortedReChurn.length % 2
      ? sortedReChurn[(sortedReChurn.length - 1) / 2]
      : (sortedReChurn[sortedReChurn.length / 2 - 1] + sortedReChurn[sortedReChurn.length / 2]) / 2)
    : null;
  const reChurnVolatility = reChurnVals.length
    ? Math.sqrt(reChurnVals.reduce((s, r) => s + (r - reChurnVals.reduce((a, b) => a + b, 0) / reChurnVals.length) ** 2, 0) / reChurnVals.length)
    : null;
  const winbackConcentration = hasComplete && runWon > 0 ? winbackSq / (runWon * runWon) : null;
  const currentlyBackRatio = hasComplete && runWon > 0
    ? (runWon - runReChurn + runReWon - runSecond) / runWon : null;
  const deepShare = deepReported > 0 && runDeepWon > 0 ? runDeep / runDeepWon : null;
  const deepCoverage = hasComplete ? deepReported / completePeriods : null;
  const attemptsPerEligible = hasComplete && runEligible > 0 ? runAttempts / runEligible : null;
  const quantile = (sorted: number[], q: number): number => {
    const pos = (sorted.length - 1) * q;
    const lo = Math.floor(pos); const hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  };
  const reChurnIqr = sortedReChurn.length >= 2
    ? quantile(sortedReChurn, 0.75) - quantile(sortedReChurn, 0.25) : null;
  const reChurnCumulativeRisk = reChurnVals.length
    ? reChurnVals.reduce((a, b) => a + b, 0) : null;
  const slopeVals = winbackRates.slice(0, completePeriods)
    .map((r, i) => [i, r] as const).filter(([, r]) => r != null) as [number, number][];
  let winbackRateSlope: number | null = null;
  if (slopeVals.length >= 2) {
    const mx = slopeVals.reduce((s, [x]) => s + x, 0) / slopeVals.length;
    const my = slopeVals.reduce((s, [, y]) => s + y, 0) / slopeVals.length;
    const den = slopeVals.reduce((s, [x]) => s + (x - mx) ** 2, 0);
    winbackRateSlope = den > 0
      ? slopeVals.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) / den : null;
  }
  const lastTwo = reChurnRates.slice(0, completePeriods).filter((r) => r != null) as number[];
  const reChurnRiskAcceleration = lastTwo.length >= 2
    ? lastTwo[lastTwo.length - 1] - lastTwo[lastTwo.length - 2] : null;
  const lastCompleteCumulativeRate = hasComplete ? cumulativeRates[completePeriods - 1] : null;

  const gateProblems: string[] = [];
  if (cfg.minLastCumulativeWinbackRate != null && lastCompleteCumulativeRate != null &&
      lastCompleteCumulativeRate < cfg.minLastCumulativeWinbackRate) {
    gateProblems.push('last-cumulative-under-floor');
  }
  if (cfg.minReachRate != null && reachCoverage != null && reachCoverage < cfg.minReachRate) {
    gateProblems.push('reach-rate-under-floor');
  }
  if (cfg.maxOfferShare != null && offerShare != null && offerShare > cfg.maxOfferShare) {
    gateProblems.push('offer-share-over-cap');
  }
  if (cfg.maxSecondChurnRatio != null && secondChurnRatio != null &&
      secondChurnRatio > cfg.maxSecondChurnRatio) {
    gateProblems.push('second-churn-ratio-over-cap');
  }
  if (cfg.maxSubstituteShare != null && substituteShare != null &&
      substituteShare > cfg.maxSubstituteShare) gateProblems.push('substitute-share-over-cap');
  if (cfg.maxReChurnVolatility != null && reChurnVolatility != null &&
      reChurnVolatility > cfg.maxReChurnVolatility) gateProblems.push('rechurn-volatility-over-cap');
  if (cfg.maxWinbackConcentration != null && winbackConcentration != null &&
      winbackConcentration > cfg.maxWinbackConcentration) gateProblems.push('winback-concentration-over-cap');
  if (cfg.minCurrentlyBackRatio != null && currentlyBackRatio != null &&
      currentlyBackRatio < cfg.minCurrentlyBackRatio) gateProblems.push('currently-back-ratio-under-floor');
  if (cfg.minDeepShare != null && deepShare != null && deepShare < cfg.minDeepShare) {
    gateProblems.push('deep-share-under-floor');
  }
  if (cfg.maxAttemptsPerEligible != null && attemptsPerEligible != null &&
      attemptsPerEligible > cfg.maxAttemptsPerEligible) {
    gateProblems.push('attempts-intensity-over-cap');
  }
  if (cfg.maxReChurnIqr != null && reChurnIqr != null && reChurnIqr > cfg.maxReChurnIqr) {
    gateProblems.push('rechurn-iqr-over-cap');
  }
  problems.push(...gateProblems);

  let state: WinbackCohortV4State = 'judged';
  if (problems.some((p) => !gateProblems.includes(p))) {
    state = 'invalid';
  } else if (cfg.minCohortSize == null || cfg.minCompletePeriods == null) {
    state = 'invalid';
    problems.push('gate-not-configured');
  } else if (cohort.size < cfg.minCohortSize) state = 'insufficient-sample';
  else if (completePeriods < cfg.minCompletePeriods) state = 'immature';

  const passed = cfg.enabled && state === 'judged' && problems.length === 0;
  return {
    cohortId: cohort.cohortId, state, size: cohort.size, completePeriods,
    winbackRates, cumulativeRates, reachRates, reachedConversionRates,
    reChurnRates, reWinbackRates,
    firstPeriodWinbackRate: hasComplete ? winbackRates[0] : null,
    cumulativeWonBack: hasComplete ? runWon : null,
    cumulativeReChurned: hasComplete ? runReChurn : null,
    cumulativeReWonBack: hasComplete ? runReWon : null,
    cumulativeSecondChurned: hasComplete ? runSecond : null,
    currentlyBack: hasComplete ? runWon - runReChurn + runReWon - runSecond : null,
    offerShare, reachCoverage, secondChurnRatio, reChurnRiskAcceleration,
    truncatedMeanBackPeriods: hasComplete ? truncatedMeanBackPeriods : null,
    substituteShare, substituteCoverage, reChurnMedian, reChurnVolatility,
    zeroWinbackStreak: hasComplete ? zeroWinbackStreak : null,
    winbackConcentration, currentlyBackRatio,
    cumulativeDeepWonBack: deepReported > 0 ? runDeep : null,
    deepShare, deepCoverage, attemptsPerEligible,
    reChurnIqr, reChurnCumulativeRisk, winbackRateSlope,
    halfWinbackAge, halfWinbackCensored,
    peakWinbackAge, peakWinbackRate, peakWinbackTies,
    lastCompleteCumulativeRate, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeWinbackCohortsV4(
  cohorts: WinbackCohortV4[],
  cfg: WinbackCohortV4Config,
  nowIso: string,
  declared?: { pooledCumulativeRates?: Record<number, number> | null; fingerprint?: string | null },
): WinbackCohortV4Summary {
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
    if (cohorts.some((c) => c.tier !== first.tier || c.windowKind !== first.windowKind ||
        c.churnReason !== first.churnReason || c.channel !== first.channel || c.segment !== first.segment || c.dormancyBand !== first.dormancyBand)) {
      problems.push('mixed-cohorts');
    }
  }
  const verdicts = cohorts.map((c) => judgeWinbackCohortV4(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledWinbackV4Age[] = [];
  for (let age = 0; age < maxAge; age++) {
    let eligible = 0; let reached = 0; let wonBack = 0; let reChurned = 0; let n = 0;
    let cumulativeWonBack = 0; let cumulativeSize = 0; let reChurnDenom = 0;
    cohorts.forEach((c, i) => {
      if (verdicts[i].state === 'invalid' || age >= verdicts[i].completePeriods) return;
      const p = c.periods.find((x) => x.period === age);
      if (!p?.complete) return;
      eligible += p.eligible; reached += p.reached;
      wonBack += p.wonBack; reChurned += p.reChurned; n++;
      cumulativeSize += c.size;
      let wonBefore = 0; let reChurnBefore = 0;
      for (const q of c.periods) {
        if (q.period < age && q.period < verdicts[i].completePeriods) {
          wonBefore += q.wonBack; reChurnBefore += q.reChurned;
        }
        if (q.period <= age && q.period < verdicts[i].completePeriods) cumulativeWonBack += q.wonBack;
      }
      reChurnDenom += wonBefore - reChurnBefore + p.wonBack;
    });
    pooled.push({
      age, cohorts: n, eligible, reached, wonBack, reChurned,
      winbackRate: eligible > 0 ? wonBack / eligible : null,
      cumulativeRate: cumulativeSize > 0 ? cumulativeWonBack / cumulativeSize : null,
      reachRate: eligible > 0 ? reached / eligible : null,
      reChurnRate: reChurnDenom > 0 ? reChurned / reChurnDenom : null,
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
  const ranking: WinbackCohortV4Summary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null && cohorts.length) {
    const base = cohorts[0];
    const entries: { cohortId: string; cumulativeRate: number }[] = [];
    cohorts.forEach((c, i) => {
      if (c.tier !== base.tier) { excludedFromCompare.push(`${c.cohortId}:incomparable-tier`); return; }
      if (c.windowKind !== base.windowKind) { excludedFromCompare.push(`${c.cohortId}:incomparable-window`); return; }
      if (c.churnReason !== base.churnReason) { excludedFromCompare.push(`${c.cohortId}:incomparable-churn-reason`); return; }
      if (c.channel !== base.channel) { excludedFromCompare.push(`${c.cohortId}:incomparable-channel`); return; }
      if (c.segment !== base.segment) { excludedFromCompare.push(`${c.cohortId}:incomparable-segment`); return; }
      if (c.dormancyBand !== base.dormancyBand) { excludedFromCompare.push(`${c.cohortId}:incomparable-dormancy-band`); return; }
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
    cohorts.map((c) => [c.cohortId, c.tier, c.churnReason, c.channel, c.segment, c.dormancyBand, c.windowKind, c.size,
      c.periods.map((p) => [p.period, p.eligible, p.attempts, p.reached, p.wonBack,
        p.wonBackWithOffer, p.wonBackOrganic, p.reChurned, p.reWonBack, p.secondChurned, p.deepWonBack ?? null, p.downgradedBack ?? null, p.pausedBack ?? null, p.complete])]),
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

export function assertWinbackCohortV4Usable(
  verdict: WinbackCohortV4Verdict,
  cfg: WinbackCohortV4Config,
): void {
  if (!cfg.enabled) throw new Error('winback-cohort-v4 disabled');
  if (!verdict.passed) throw new Error(`winback-cohort-v4 not passed: ${verdict.state}`);
}
