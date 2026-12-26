// 意义引擎总线会员召回队列片 · 新功能(liudi-new-s6w128-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员召回队列 winback-cohort 口径模型,不真收费、不真开通、不真
//   召回/联系任何会员、不真追踪用户、不碰 D1、不部署。金额不出现
//   不计算,price=null;档位只作标签,档位价/数值不写死,灵活配置
//   在会员系统。用户 AI 与用户同一用户同一开关,不另设口径。
// - 与召回/流失队列/暂停队列/恢复队列片分工:召回片管单个流失
//   会员召回本身;流失队列管累计真走;暂停/恢复队列管暂停与恢复
//   曲线;本片管多队列逐期首次召回曲线本身——流失后按年龄对齐
//   比较逐期召回率、累计召回率、首期召回率、何时累计过半、哪期
//   召回最强,并单列再流失分账。判定备齐≠已真召回≠已收费≠已
//   送达,不产生权益、不触发扣款;再流失/续费不冲抵本片毛曲线,
//   已召回者再流失后再召回不重复进首次召回分子。
// - 队列身份三对齐:流失前档位(tier)、流失成因(churnReason)与
//   计费窗类(month/quarter/year)都相同才可比,异档/异成因/异窗
//   恒判 incomparable 点名排除,不拿价格流失比服务流失、不拿月付
//   比年付、不拿老队列第 8 期比新队列第 1 期。合并混口径照报但
//   点名 mixed-cohorts,不冒充同口径合并结论(passed 恒 false)。
// - 逐期登记在险、召回与再流失:每期 eligible=期初尚未首次召回
//   且仍可触达人数,wonBack=本期首次召回人数,reChurned=本期召回
//   后再流失人数;恒 0<=wonBack<=eligible<=size;首期 eligible 不得
//   超队列规模,其后 eligible 不得超上期 eligible-wonBack(已召回
//   者不再在险,失联只会让在险更少,凭空变多逐期点名)。再流失
//   不得超期初在册回返人数+本期新召回,当前回返=累计召回-累计
//   再流失恒不为负,逐期对账点名。逐期召回率=wonBack/eligible,
//   eligible 为零恒 null 不垫;逐期再流失率=reChurned/(期初回返+
//   本期召回),分母为零恒 null。声明逐期率/累计率与重算对版。
// - 累计召回率=累计首次召回人数/size,逐期单调不减,累计超规模
//   逐期点名;censored 期逐期率/累计率/再流失率恒 null,不拿半期
//   冒充整期。完整期前缀:period 从 0 连续不跳期;complete 必须
//   构成前缀,一旦某期未走完(censored),其后不得再报 complete。
// - 首期召回率=第 0 期召回率单列;过半年龄=首个完整期累计召回
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推;最强
//   召回期=完整期召回率最大者,并列取最早并点名并列期数,无
//   完整期恒 null。末完整期累计召回/累计再流失/当前回返如实报,
//   再流失只分账露出不冲抵毛累计。
// - 合并曲线按年龄加权:同年龄完整队列 wonBack 合计/eligible 合计
//   得合并逐期率,合并累计率=合并累计召回人数/参与队列规模合计,
//   合并再流失率=reChurned 合计/(期初回返合计+wonBack 合计),不拿
//   各队列率简单平均冒充;该年龄无完整队列或分母为零合并率恒
//   null,参与数如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整
//   且与首队列同档同成因同窗的队列,未完整/异档/异成因/异窗逐件
//   点名排除;累计召回率高者名次靠前,并列同名次;极差=max-min,
//   参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不
//   下结论;样本不足 insufficient-sample,完整期不足 immature,
//   曲线照报但 passed 恒 false。末完整期累计召回率下限配置注入,
//   未注入恒 null 不垫判定,跌破点名,不四舍五入凑过线。
// - 声明合并累计率/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。原文码/IP/设备号/金额不进账。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const WINBACK_COHORT_WINDOW_KINDS = ['month', 'quarter', 'year'] as const;
export type WinbackCohortWindowKind = (typeof WINBACK_COHORT_WINDOW_KINDS)[number];

export interface WinbackCohortPeriod {
  period: number;
  /** 期初尚未首次召回且仍可触达人数。 */
  eligible: number;
  /** 本期首次召回人数。 */
  wonBack: number;
  /** 本期召回后再流失人数,只分账不冲抵毛曲线。 */
  reChurned: number;
  complete: boolean;
  declaredRate?: number | null;
  declaredCumulativeRate?: number | null;
}

export interface WinbackCohort {
  cohortId: string;
  /** 档位标签,只作标签不带价格。 */
  tier: string;
  /** 流失成因标签,只作标签。 */
  churnReason: string;
  windowKind: WinbackCohortWindowKind;
  windowStartAt: string;
  size: number;
  periods: WinbackCohortPeriod[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  amount?: number | null;
}

export interface WinbackCohortConfig {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  compareAge?: number | null;
  minLastCumulativeWinbackRate?: number | null;
}

export type WinbackCohortState = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface WinbackCohortVerdict {
  cohortId: string;
  state: WinbackCohortState;
  size: number;
  completePeriods: number;
  winbackRates: (number | null)[];
  cumulativeRates: (number | null)[];
  reChurnRates: (number | null)[];
  firstPeriodWinbackRate: number | null;
  cumulativeWonBack: number | null;
  cumulativeReChurned: number | null;
  currentlyBack: number | null;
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

export interface PooledWinbackAge {
  age: number;
  cohorts: number;
  eligible: number;
  wonBack: number;
  reChurned: number;
  winbackRate: number | null;
  cumulativeRate: number | null;
  reChurnRate: number | null;
}

export interface WinbackCohortSummary {
  cohorts: number;
  judged: number;
  pooled: PooledWinbackAge[];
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

function checkConfig(cfg: WinbackCohortConfig): void {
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
    cfg.minLastCumulativeWinbackRate != null &&
    (!Number.isFinite(cfg.minLastCumulativeWinbackRate) ||
      cfg.minLastCumulativeWinbackRate < 0 || cfg.minLastCumulativeWinbackRate > 1)
  ) {
    throw new Error('bad config minLastCumulativeWinbackRate');
  }
}

export function judgeWinbackCohort(
  cohort: WinbackCohort,
  cfg: WinbackCohortConfig,
  nowIso: string,
): WinbackCohortVerdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.tier) problems.push('missing-tier');
  if (!cohort.churnReason) problems.push('missing-churn-reason');
  if (!WINBACK_COHORT_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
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
  let cumulativeReChurnedAll = 0;
  periods.forEach((p, i) => {
    if (p.period !== i) problems.push(`period-gap:${p.period}`);
    const eligibleOk = Number.isInteger(p.eligible) && p.eligible >= 0;
    const wonBackOk = Number.isInteger(p.wonBack) && p.wonBack >= 0;
    const reChurnedOk = Number.isInteger(p.reChurned) && p.reChurned >= 0;
    if (!eligibleOk) problems.push(`eligible-out-of-range:${p.period}`);
    if (!wonBackOk) problems.push(`wonback-out-of-range:${p.period}`);
    if (!reChurnedOk) problems.push(`rechurned-out-of-range:${p.period}`);
    if (eligibleOk && wonBackOk && p.wonBack > p.eligible) {
      problems.push(`wonback-over-eligible:${p.period}`);
    }
    if (eligibleOk && sizeOk && p.eligible > cohort.size) {
      problems.push(`eligible-over-size:${p.period}`);
    }
    if (i > 0 && eligibleOk) {
      const prev = periods[i - 1];
      if (
        Number.isInteger(prev.eligible) && Number.isInteger(prev.wonBack) &&
        p.eligible > prev.eligible - prev.wonBack
      ) {
        problems.push(`eligible-exceeds-prior-at-risk:${p.period}`);
      }
    }
    const wonBackBefore = cumulative;
    if (wonBackOk) cumulative += p.wonBack;
    if (reChurnedOk) {
      if (p.reChurned > wonBackBefore - cumulativeReChurnedAll + (wonBackOk ? p.wonBack : 0)) {
        problems.push(`rechurned-over-currently-back:${p.period}`);
      }
      cumulativeReChurnedAll += p.reChurned;
    }
    if (sizeOk && cumulative > cohort.size) problems.push(`cumulative-over-size:${p.period}`);
    if (p.declaredRate != null) {
      const actual = eligibleOk && wonBackOk && p.eligible > 0 ? p.wonBack / p.eligible : null;
      if (actual == null || Math.abs(actual - p.declaredRate) > 1e-9) {
        problems.push(`declared-rate-mismatch:${p.period}`);
      }
    }
    if (p.declaredCumulativeRate != null) {
      const actual = sizeOk && wonBackOk ? cumulative / cohort.size : null;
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
  const reChurnRates: (number | null)[] = [];
  let running = 0;
  let runningReChurned = 0;
  periods.forEach((p, i) => {
    const valid =
      Number.isInteger(p.eligible) && p.eligible >= 0 &&
      Number.isInteger(p.wonBack) && p.wonBack >= 0 && p.wonBack <= p.eligible &&
      Number.isInteger(p.reChurned) && p.reChurned >= 0;
    const inComplete = i < completePeriods && valid;
    const wonBackBefore = running;
    if (inComplete) { running += p.wonBack; runningReChurned += p.reChurned; }
    winbackRates.push(inComplete && p.eligible > 0 ? p.wonBack / p.eligible : null);
    cumulativeRates.push(inComplete && sizeOk ? running / cohort.size : null);
    const reChurnDenom = wonBackBefore - (runningReChurned - (inComplete ? p.reChurned : 0)) + (inComplete ? p.wonBack : 0);
    reChurnRates.push(inComplete && reChurnDenom > 0 ? p.reChurned / reChurnDenom : null);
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

  const firstPeriodWinbackRate = completePeriods > 0 ? winbackRates[0] : null;
  const cumulativeWonBack = completePeriods > 0 ? running : null;
  const cumulativeReChurned = completePeriods > 0 ? runningReChurned : null;
  const currentlyBack = completePeriods > 0 ? running - runningReChurned : null;
  const lastCompleteCumulativeRate =
    completePeriods > 0 ? cumulativeRates[completePeriods - 1] : null;

  if (
    cfg.minLastCumulativeWinbackRate != null && lastCompleteCumulativeRate != null &&
    lastCompleteCumulativeRate < cfg.minLastCumulativeWinbackRate
  ) {
    problems.push('last-cumulative-under-floor');
  }

  let state: WinbackCohortState = 'judged';
  if (problems.some((p) => p !== 'last-cumulative-under-floor')) {
    state = 'invalid';
  } else if (cfg.minCohortSize == null || cfg.minCompletePeriods == null) {
    state = 'invalid';
    problems.push('gate-not-configured');
  } else if (cohort.size < cfg.minCohortSize) state = 'insufficient-sample';
  else if (completePeriods < cfg.minCompletePeriods) state = 'immature';

  const passed = cfg.enabled && state === 'judged' && problems.length === 0;
  return {
    cohortId: cohort.cohortId, state, size: cohort.size, completePeriods,
    winbackRates, cumulativeRates, reChurnRates, firstPeriodWinbackRate,
    cumulativeWonBack, cumulativeReChurned, currentlyBack,
    halfWinbackAge, halfWinbackCensored,
    peakWinbackAge, peakWinbackRate, peakWinbackTies,
    lastCompleteCumulativeRate, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeWinbackCohorts(
  cohorts: WinbackCohort[],
  cfg: WinbackCohortConfig,
  nowIso: string,
  declared?: { pooledCumulativeRates?: Record<number, number> | null; fingerprint?: string | null },
): WinbackCohortSummary {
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
    if (cohorts.some((c) => c.tier !== first.tier || c.windowKind !== first.windowKind || c.churnReason !== first.churnReason)) {
      problems.push('mixed-cohorts');
    }
  }
  const verdicts = cohorts.map((c) => judgeWinbackCohort(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledWinbackAge[] = [];
  for (let age = 0; age < maxAge; age++) {
    let eligible = 0; let wonBack = 0; let reChurned = 0; let n = 0;
    let cumulativeWonBack = 0; let cumulativeSize = 0; let reChurnDenom = 0;
    cohorts.forEach((c, i) => {
      if (verdicts[i].state === 'invalid' || age >= verdicts[i].completePeriods) return;
      const p = c.periods.find((x) => x.period === age);
      if (!p?.complete) return;
      eligible += p.eligible;
      wonBack += p.wonBack;
      reChurned += p.reChurned;
      n++;
      cumulativeSize += c.size;
      let wonBackBefore = 0; let reChurnedBefore = 0;
      for (const q of c.periods) {
        if (q.period < age && q.period < verdicts[i].completePeriods) {
          wonBackBefore += q.wonBack; reChurnedBefore += q.reChurned;
        }
        if (q.period <= age && q.period < verdicts[i].completePeriods) cumulativeWonBack += q.wonBack;
      }
      reChurnDenom += wonBackBefore - reChurnedBefore + p.wonBack;
    });
    pooled.push({
      age, cohorts: n, eligible, wonBack, reChurned,
      winbackRate: eligible > 0 ? wonBack / eligible : null,
      cumulativeRate: cumulativeSize > 0 ? cumulativeWonBack / cumulativeSize : null,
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
  const ranking: WinbackCohortSummary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null && cohorts.length) {
    const base = cohorts[0];
    const entries: { cohortId: string; cumulativeRate: number }[] = [];
    cohorts.forEach((c, i) => {
      if (c.tier !== base.tier) { excludedFromCompare.push(`${c.cohortId}:incomparable-tier`); return; }
      if (c.windowKind !== base.windowKind) { excludedFromCompare.push(`${c.cohortId}:incomparable-window`); return; }
      if (c.churnReason !== base.churnReason) { excludedFromCompare.push(`${c.cohortId}:incomparable-churn-reason`); return; }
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
    cohorts.map((c) => [c.cohortId, c.tier, c.churnReason, c.windowKind, c.size,
      c.periods.map((p) => [p.period, p.eligible, p.wonBack, p.reChurned, p.complete])]),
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

export function assertWinbackCohortUsable(verdict: WinbackCohortVerdict, cfg: WinbackCohortConfig): void {
  if (!cfg.enabled) throw new Error('winback-cohort disabled');
  if (!verdict.passed) throw new Error(`winback-cohort not passed: ${verdict.state}`);
}
