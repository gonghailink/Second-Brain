// 意义引擎总线会员暂停队列片 · 新功能(liudi-new-s6w125-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员暂停队列 pause-cohort 口径模型,不真收费、不真开通、不真
//   暂停/恢复任何会员、不真追踪用户、不碰 D1、不部署。金额不出现
//   不计算,price=null;档位只作标签,档位价/数值不写死,灵活配置
//   在会员系统。用户 AI 与用户同一用户同一开关,不另设口径。
// - 与暂停/流失队列/续费队列/降级队列片分工:暂停片管单个会员
//   暂停本身与开关;流失队列管累计真走;续费队列管逐期续上;
//   降级队列管逐期首次降档;本片管多队列逐期首次暂停曲线本身——
//   按队列年龄对齐比较逐期暂停率、累计暂停率、首期暂停率、何时
//   累计过半、哪期暂停最强,并单列恢复分账。判定备齐≠已真暂停≠
//   已收费≠已送达,不产生权益、不触发扣款;恢复/续费/召回不冲抵
//   本片毛曲线,已暂停者恢复后再暂停不重复进首次暂停分子。
// - 队列身份双对齐:档位(tier)与计费窗类(month/quarter/year)都
//   相同才可比,异档/异窗恒判 incomparable 点名排除,不拿高档
//   队列比低档队列、不拿月付比年付、不拿老队列第 8 期比新队列
//   第 1 期。合并混口径照报但点名 mixed-cohorts,不冒充同口径
//   合并结论(passed 恒 false)。
// - 逐期登记在险、暂停与恢复:每期 eligible=期初尚未首次暂停且
//   仍在册人数,paused=本期首次暂停人数,resumed=本期从暂停恢复
//   人数;恒 0<=paused<=eligible<=size;首期 eligible 不得超队列
//   规模,其后 eligible 不得超上期 eligible-paused(已暂停者不再
//   在险,流失只会让在险更少,凭空变多逐期点名)。恢复不得超
//   期初在停人数+本期新暂停,当前在停=累计暂停-累计恢复恒不为
//   负,逐期对账点名。逐期暂停率=paused/eligible,eligible 为零
//   恒 null 不垫;逐期恢复率=resumed/(期初在停+本期暂停),分母
//   为零恒 null。声明逐期率/累计率与重算对版。
// - 累计暂停率=累计首次暂停人数/size,逐期单调不减,累计超规模
//   逐期点名;censored 期逐期率/累计率/恢复率恒 null,不拿半期
//   冒充整期。完整期前缀:period 从 0 连续不跳期;complete 必须
//   构成前缀,一旦某期未走完(censored),其后不得再报 complete。
// - 首期暂停率=第 0 期暂停率单列;过半年龄=首个完整期累计暂停
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推;最强
//   暂停期=完整期暂停率最大者,并列取最早并点名并列期数,无
//   完整期恒 null。末完整期累计暂停/累计恢复/当前在停如实报,
//   恢复只分账露出不冲抵毛累计。
// - 合并曲线按年龄加权:同年龄完整队列 paused 合计/eligible 合计
//   得合并逐期率,合并累计率=合并累计暂停人数/参与队列规模合计,
//   合并恢复率=resumed 合计/(期初在停合计+paused 合计),不拿各
//   队列率简单平均冒充;该年龄无完整队列或分母为零合并率恒 null,
//   参与数如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整
//   且与首队列同档同窗的队列,未完整/异档/异窗逐件点名排除;
//   累计暂停率低者名次靠前,并列同名次;极差=max-min,参与不足
//   两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不
//   下结论;样本不足 insufficient-sample,完整期不足 immature,
//   曲线照报但 passed 恒 false。末完整期累计暂停率上限配置注入,
//   未注入恒 null 不垫判定,超限点名,不四舍五入凑过线。
// - 声明合并累计率/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。原文码/IP/设备号/金额不进账。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const PAUSE_COHORT_WINDOW_KINDS = ['month', 'quarter', 'year'] as const;
export type PauseCohortWindowKind = (typeof PAUSE_COHORT_WINDOW_KINDS)[number];

export interface PauseCohortPeriod {
  period: number;
  /** 期初尚未首次暂停且仍在册人数。 */
  eligible: number;
  /** 本期首次暂停人数。 */
  paused: number;
  /** 本期从暂停恢复人数,只分账不冲抵毛曲线。 */
  resumed: number;
  complete: boolean;
  declaredRate?: number | null;
  declaredCumulativeRate?: number | null;
}

export interface PauseCohort {
  cohortId: string;
  /** 档位标签,只作标签不带价格。 */
  tier: string;
  windowKind: PauseCohortWindowKind;
  windowStartAt: string;
  size: number;
  periods: PauseCohortPeriod[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  amount?: number | null;
}

export interface PauseCohortConfig {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  compareAge?: number | null;
  maxLastCumulativePauseRate?: number | null;
}

export type PauseCohortState = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface PauseCohortVerdict {
  cohortId: string;
  state: PauseCohortState;
  size: number;
  completePeriods: number;
  pauseRates: (number | null)[];
  cumulativeRates: (number | null)[];
  resumeRates: (number | null)[];
  firstPeriodPauseRate: number | null;
  cumulativePaused: number | null;
  cumulativeResumed: number | null;
  currentlyPaused: number | null;
  halfPauseAge: number | null;
  halfPauseCensored: boolean;
  peakPauseAge: number | null;
  peakPauseRate: number | null;
  peakPauseTies: number;
  lastCompleteCumulativeRate: number | null;
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledPauseAge {
  age: number;
  cohorts: number;
  eligible: number;
  paused: number;
  resumed: number;
  pauseRate: number | null;
  cumulativeRate: number | null;
  resumeRate: number | null;
}

export interface PauseCohortSummary {
  cohorts: number;
  judged: number;
  pooled: PooledPauseAge[];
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

function checkConfig(cfg: PauseCohortConfig): void {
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
    cfg.maxLastCumulativePauseRate != null &&
    (!Number.isFinite(cfg.maxLastCumulativePauseRate) ||
      cfg.maxLastCumulativePauseRate < 0 || cfg.maxLastCumulativePauseRate > 1)
  ) {
    throw new Error('bad config maxLastCumulativePauseRate');
  }
}

export function judgePauseCohort(
  cohort: PauseCohort,
  cfg: PauseCohortConfig,
  nowIso: string,
): PauseCohortVerdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.tier) problems.push('missing-tier');
  if (!PAUSE_COHORT_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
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
  let cumulativeResumedAll = 0;
  periods.forEach((p, i) => {
    if (p.period !== i) problems.push(`period-gap:${p.period}`);
    const eligibleOk = Number.isInteger(p.eligible) && p.eligible >= 0;
    const pausedOk = Number.isInteger(p.paused) && p.paused >= 0;
    const resumedOk = Number.isInteger(p.resumed) && p.resumed >= 0;
    if (!eligibleOk) problems.push(`eligible-out-of-range:${p.period}`);
    if (!pausedOk) problems.push(`paused-out-of-range:${p.period}`);
    if (!resumedOk) problems.push(`resumed-out-of-range:${p.period}`);
    if (eligibleOk && pausedOk && p.paused > p.eligible) {
      problems.push(`paused-over-eligible:${p.period}`);
    }
    if (eligibleOk && sizeOk && p.eligible > cohort.size) {
      problems.push(`eligible-over-size:${p.period}`);
    }
    if (i > 0 && eligibleOk) {
      const prev = periods[i - 1];
      if (
        Number.isInteger(prev.eligible) && Number.isInteger(prev.paused) &&
        p.eligible > prev.eligible - prev.paused
      ) {
        problems.push(`eligible-exceeds-prior-at-risk:${p.period}`);
      }
    }
    const pausedBefore = cumulative;
    if (pausedOk) cumulative += p.paused;
    if (resumedOk) {
      if (p.resumed > pausedBefore - cumulativeResumedAll + (pausedOk ? p.paused : 0)) {
        problems.push(`resumed-over-currently-paused:${p.period}`);
      }
      cumulativeResumedAll += p.resumed;
    }
    if (sizeOk && cumulative > cohort.size) problems.push(`cumulative-over-size:${p.period}`);
    if (p.declaredRate != null) {
      const actual = eligibleOk && pausedOk && p.eligible > 0 ? p.paused / p.eligible : null;
      if (actual == null || Math.abs(actual - p.declaredRate) > 1e-9) {
        problems.push(`declared-rate-mismatch:${p.period}`);
      }
    }
    if (p.declaredCumulativeRate != null) {
      const actual = sizeOk && pausedOk ? cumulative / cohort.size : null;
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

  const pauseRates: (number | null)[] = [];
  const cumulativeRates: (number | null)[] = [];
  const resumeRates: (number | null)[] = [];
  let running = 0;
  let runningResumed = 0;
  periods.forEach((p, i) => {
    const valid =
      Number.isInteger(p.eligible) && p.eligible >= 0 &&
      Number.isInteger(p.paused) && p.paused >= 0 && p.paused <= p.eligible &&
      Number.isInteger(p.resumed) && p.resumed >= 0;
    const inComplete = i < completePeriods && valid;
    const pausedBefore = running;
    if (inComplete) { running += p.paused; runningResumed += p.resumed; }
    pauseRates.push(inComplete && p.eligible > 0 ? p.paused / p.eligible : null);
    cumulativeRates.push(inComplete && sizeOk ? running / cohort.size : null);
    const resumeDenom = pausedBefore - (runningResumed - (inComplete ? p.resumed : 0)) + (inComplete ? p.paused : 0);
    resumeRates.push(inComplete && resumeDenom > 0 ? p.resumed / resumeDenom : null);
  });

  let halfPauseAge: number | null = null;
  for (let i = 0; i < completePeriods; i++) {
    if (cumulativeRates[i] != null && cumulativeRates[i]! >= 0.5) { halfPauseAge = i; break; }
  }
  const halfPauseCensored = halfPauseAge == null && completePeriods > 0;

  let peakPauseAge: number | null = null;
  let peakPauseRate: number | null = null;
  let peakPauseTies = 0;
  pauseRates.forEach((r, i) => {
    if (r == null) return;
    if (peakPauseRate == null || r > peakPauseRate) {
      peakPauseRate = r; peakPauseAge = i; peakPauseTies = 1;
    } else if (r === peakPauseRate) peakPauseTies++;
  });

  const firstPeriodPauseRate = completePeriods > 0 ? pauseRates[0] : null;
  const cumulativePaused = completePeriods > 0 ? running : null;
  const cumulativeResumed = completePeriods > 0 ? runningResumed : null;
  const currentlyPaused = completePeriods > 0 ? running - runningResumed : null;
  const lastCompleteCumulativeRate =
    completePeriods > 0 ? cumulativeRates[completePeriods - 1] : null;

  if (
    cfg.maxLastCumulativePauseRate != null && lastCompleteCumulativeRate != null &&
    lastCompleteCumulativeRate > cfg.maxLastCumulativePauseRate
  ) {
    problems.push('last-cumulative-over-limit');
  }

  let state: PauseCohortState = 'judged';
  if (problems.some((p) => p !== 'last-cumulative-over-limit')) {
    state = 'invalid';
  } else if (cfg.minCohortSize == null || cfg.minCompletePeriods == null) {
    state = 'invalid';
    problems.push('gate-not-configured');
  } else if (cohort.size < cfg.minCohortSize) state = 'insufficient-sample';
  else if (completePeriods < cfg.minCompletePeriods) state = 'immature';

  const passed = cfg.enabled && state === 'judged' && problems.length === 0;
  return {
    cohortId: cohort.cohortId, state, size: cohort.size, completePeriods,
    pauseRates, cumulativeRates, resumeRates, firstPeriodPauseRate,
    cumulativePaused, cumulativeResumed, currentlyPaused,
    halfPauseAge, halfPauseCensored,
    peakPauseAge, peakPauseRate, peakPauseTies,
    lastCompleteCumulativeRate, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizePauseCohorts(
  cohorts: PauseCohort[],
  cfg: PauseCohortConfig,
  nowIso: string,
  declared?: { pooledCumulativeRates?: Record<number, number> | null; fingerprint?: string | null },
): PauseCohortSummary {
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
    if (cohorts.some((c) => c.tier !== first.tier || c.windowKind !== first.windowKind)) {
      problems.push('mixed-cohorts');
    }
  }
  const verdicts = cohorts.map((c) => judgePauseCohort(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledPauseAge[] = [];
  for (let age = 0; age < maxAge; age++) {
    let eligible = 0; let paused = 0; let resumed = 0; let n = 0;
    let cumulativePaused = 0; let cumulativeSize = 0; let resumeDenom = 0;
    cohorts.forEach((c, i) => {
      if (verdicts[i].state === 'invalid' || age >= verdicts[i].completePeriods) return;
      const p = c.periods.find((x) => x.period === age);
      if (!p?.complete) return;
      eligible += p.eligible;
      paused += p.paused;
      resumed += p.resumed;
      n++;
      cumulativeSize += c.size;
      let pausedBefore = 0; let resumedBefore = 0;
      for (const q of c.periods) {
        if (q.period < age && q.period < verdicts[i].completePeriods) {
          pausedBefore += q.paused; resumedBefore += q.resumed;
        }
        if (q.period <= age && q.period < verdicts[i].completePeriods) cumulativePaused += q.paused;
      }
      resumeDenom += pausedBefore - resumedBefore + p.paused;
    });
    pooled.push({
      age, cohorts: n, eligible, paused, resumed,
      pauseRate: eligible > 0 ? paused / eligible : null,
      cumulativeRate: cumulativeSize > 0 ? cumulativePaused / cumulativeSize : null,
      resumeRate: resumeDenom > 0 ? resumed / resumeDenom : null,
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
  const ranking: PauseCohortSummary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null && cohorts.length) {
    const base = cohorts[0];
    const entries: { cohortId: string; cumulativeRate: number }[] = [];
    cohorts.forEach((c, i) => {
      if (c.tier !== base.tier) { excludedFromCompare.push(`${c.cohortId}:incomparable-tier`); return; }
      if (c.windowKind !== base.windowKind) { excludedFromCompare.push(`${c.cohortId}:incomparable-window`); return; }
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
    cohorts.map((c) => [c.cohortId, c.tier, c.windowKind, c.size,
      c.periods.map((p) => [p.period, p.eligible, p.paused, p.resumed, p.complete])]),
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

export function assertPauseCohortUsable(verdict: PauseCohortVerdict, cfg: PauseCohortConfig): void {
  if (!cfg.enabled) throw new Error('pause-cohort disabled');
  if (!verdict.passed) throw new Error(`pause-cohort not passed: ${verdict.state}`);
}
