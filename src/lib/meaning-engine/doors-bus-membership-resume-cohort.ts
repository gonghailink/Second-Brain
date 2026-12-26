// 意义引擎总线会员恢复队列片 · 新功能(liudi-new-s6w126-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员恢复队列 resume-cohort 口径模型,不真收费、不真开通、不真
//   暂停/恢复任何会员、不真追踪用户、不碰 D1、不部署。金额不出现
//   不计算,price=null;档位只作标签,档位价/数值不写死,灵活配置
//   在会员系统。用户 AI 与用户同一用户同一开关,不另设口径。
// - 与暂停队列/暂停/流失队列片分工:暂停队列管逐期首次暂停曲线;
//   本片管已暂停会员多队列逐期首次恢复曲线本身——按队列年龄对齐
//   比较逐期恢复率、累计恢复率、首期恢复率、何时累计过半、哪期
//   恢复最强,并单列再暂停分账。判定备齐≠已真恢复≠已收费≠已
//   送达,不产生权益、不触发扣款;再暂停/续费/召回不冲抵本片毛
//   曲线,已恢复者再暂停后再恢复不重复进首次恢复分子。
// - 队列身份双对齐:档位(tier)与计费窗类(month/quarter/year)都
//   相同才可比,异档/异窗恒判 incomparable 点名排除,不拿老队列
//   第 8 期比新队列第 1 期。合并混口径照报但点名 mixed-cohorts,
//   不冒充同口径合并结论(passed 恒 false)。
// - 逐期登记在停、恢复与再暂停:每期 eligible=期初仍在停且尚未
//   首次恢复人数,resumed=本期首次恢复人数,repaused=本期恢复后
//   再暂停人数;恒 0<=resumed<=eligible<=size;首期 eligible 不得
//   超队列规模,其后 eligible 不得超上期 eligible-resumed(已恢复
//   者不再在停在险,流失只会让在险更少,凭空变多逐期点名)。再
//   暂停不得超期初已恢复未再停人数+本期新恢复,当前仍在停=
//   size-累计恢复逐期对账。逐期恢复率=resumed/eligible,eligible
//   为零恒 null 不垫;逐期再暂停率=repaused/(期初已恢复未再停+
//   本期恢复),分母为零恒 null。声明逐期率/累计率与重算对版。
// - 累计恢复率=累计首次恢复人数/size,逐期单调不减,累计超规模
//   逐期点名;censored 期逐期率/累计率/再暂停率恒 null,不拿半
//   期冒充整期。完整期前缀:period 从 0 连续不跳期;complete 必
//   须构成前缀,一旦某期未走完(censored),其后不得再报 complete。
// - 首期恢复率=第 0 期恢复率单列;过半年龄=首个完整期累计恢复
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推;最强
//   恢复期=完整期恢复率最大者,并列取最早并点名并列期数,无完
//   整期恒 null。末完整期累计恢复/累计再暂停/当前仍在停如实
//   报,再暂停只分账露出不冲抵毛累计。
// - 合并曲线按年龄加权:同年龄完整队列 resumed 合计/eligible 合
//   计得合并逐期率,合并累计率=合并累计恢复人数/参与队列规模合
//   计,合并再暂停率=repaused 合计/(期初已恢复未再停合计+
//   resumed 合计),不拿各队列率简单平均冒充;该年龄无完整队列
//   或分母为零合并率恒 null,参与数如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整
//   且与首队列同档同窗的队列,未完整/异档/异窗逐件点名排除;
//   累计恢复率高者名次靠前,并列同名次;极差=max-min,参与不足
//   两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不
//   下结论;样本不足 insufficient-sample,完整期不足 immature,
//   曲线照报但 passed 恒 false。末完整期累计恢复率下限配置注入,
//   未注入恒 null 不垫判定,跌破点名,不四舍五入凑过线。
// - 声明合并累计率/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。原文码/IP/设备号/金额不进账。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const RESUME_COHORT_WINDOW_KINDS = ['month', 'quarter', 'year'] as const;
export type ResumeCohortWindowKind = (typeof RESUME_COHORT_WINDOW_KINDS)[number];

export interface ResumeCohortPeriod {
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
}

export interface ResumeCohort {
  cohortId: string;
  /** 档位标签,只作标签不带价格。 */
  tier: string;
  windowKind: ResumeCohortWindowKind;
  windowStartAt: string;
  size: number;
  periods: ResumeCohortPeriod[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  amount?: number | null;
}

export interface ResumeCohortConfig {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  compareAge?: number | null;
  minLastCumulativeResumeRate?: number | null;
}

export type ResumeCohortState = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface ResumeCohortVerdict {
  cohortId: string;
  state: ResumeCohortState;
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
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledResumeAge {
  age: number;
  cohorts: number;
  eligible: number;
  resumed: number;
  repaused: number;
  resumeRate: number | null;
  cumulativeRate: number | null;
  repauseRate: number | null;
}

export interface ResumeCohortSummary {
  cohorts: number;
  judged: number;
  pooled: PooledResumeAge[];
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

function checkConfig(cfg: ResumeCohortConfig): void {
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
    cfg.minLastCumulativeResumeRate != null &&
    (!Number.isFinite(cfg.minLastCumulativeResumeRate) ||
      cfg.minLastCumulativeResumeRate < 0 || cfg.minLastCumulativeResumeRate > 1)
  ) {
    throw new Error('bad config minLastCumulativeResumeRate');
  }
}

export function judgeResumeCohort(
  cohort: ResumeCohort,
  cfg: ResumeCohortConfig,
  nowIso: string,
): ResumeCohortVerdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.tier) problems.push('missing-tier');
  if (!RESUME_COHORT_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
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

  if (
    cfg.minLastCumulativeResumeRate != null && lastCompleteCumulativeRate != null &&
    lastCompleteCumulativeRate < cfg.minLastCumulativeResumeRate
  ) {
    problems.push('last-cumulative-under-limit');
  }

  let state: ResumeCohortState = 'judged';
  if (problems.some((p) => p !== 'last-cumulative-under-limit')) {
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
    lastCompleteCumulativeRate, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeResumeCohorts(
  cohorts: ResumeCohort[],
  cfg: ResumeCohortConfig,
  nowIso: string,
  declared?: { pooledCumulativeRates?: Record<number, number> | null; fingerprint?: string | null },
): ResumeCohortSummary {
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
  const verdicts = cohorts.map((c) => judgeResumeCohort(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledResumeAge[] = [];
  for (let age = 0; age < maxAge; age++) {
    let eligible = 0; let resumed = 0; let repaused = 0; let n = 0;
    let cumulativeResumed = 0; let cumulativeSize = 0; let repauseDenom = 0;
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
    });
    pooled.push({
      age, cohorts: n, eligible, resumed, repaused,
      resumeRate: eligible > 0 ? resumed / eligible : null,
      cumulativeRate: cumulativeSize > 0 ? cumulativeResumed / cumulativeSize : null,
      repauseRate: repauseDenom > 0 ? repaused / repauseDenom : null,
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
  const ranking: ResumeCohortSummary['ranking'] = [];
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
    cohorts.map((c) => [c.cohortId, c.tier, c.windowKind, c.size,
      c.periods.map((p) => [p.period, p.eligible, p.resumed, p.repaused, p.complete])]),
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

export function assertResumeCohortUsable(verdict: ResumeCohortVerdict, cfg: ResumeCohortConfig): void {
  if (!cfg.enabled) throw new Error('resume-cohort disabled');
  if (!verdict.passed) throw new Error(`resume-cohort not passed: ${verdict.state}`);
}
