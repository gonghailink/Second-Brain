// 意义引擎总线会员降级队列片 · 新功能(liudi-new-s6w124-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员降级队列 downgrade-cohort 口径模型,不真收费、不真开通、
//   不真追踪用户、不碰 D1、不部署。金额不出现不计算,price=null;
//   档位只作标签,档位价/数值不写死,灵活配置在会员系统。
// - 与降级/转化/续费队列/流失队列片分工:降级片管单个会员降档
//   本身与开关;转化片管活动窗内首次付费;续费队列管逐期续上;
//   流失队列管累计流失;本片管多队列逐期首次降级曲线本身——按
//   队列年龄对齐比较逐期降级率、累计降级率、首期降级率、何时
//   累计过半、哪期降级最强。判定备齐≠已真降级≠已收费≠已送达,
//   不产生权益、不触发扣款;再升级/续费/召回不冲抵本片毛曲线,
//   已降级者再降更低档不重复进首次降级分子。
// - 队列身份三对齐:起始档(fromTier)、目标档(toTier)与计费窗类
//   (month/quarter/year)都相同才可比,异起始档/异目标档/异窗类恒判
//   incomparable 点名排除,不拿高档队列比低档队列、不拿
//   月付比年付、不拿老队列第 8 期比新队列第 1 期。
// - 逐期登记在险与降级:每期 eligible=期初尚未首次降级且仍在
//   册人数,downgraded=本期首次降级人数,恒 0<=downgraded<=eligible
//   <=size;首期 eligible 不得超队列规模,其后 eligible 不得超
//   上期 eligible-downgraded(已降级者不再在险,流失只会让在险
//   更少,凭空变多逐期点名)。逐期降级率=downgraded/eligible,
//   eligible 为零恒 null 不垫。声明逐期率与重算对版。
// - 累计降级率=累计首次降级人数/size,逐期单调不减,累计超
//   规模逐期点名;声明累计率与重算对版。censored 期逐期率/
//   累计率恒 null,不拿半期冒充整期。
// - 完整期前缀:period 从 0 连续不跳期;complete 必须构成前缀,
//   一旦某期未走完(censored),其后不得再报 complete。
// - 首期降级率=第 0 期降级率单列;过半年龄=首个完整期累计
//   降级率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推;
//   最强降级期=完整期降级率最大者,并列取最早并点名并列期数,
//   无完整期恒 null。末完整期累计降级人数如实报。
// - 合并曲线按年龄加权:同年龄完整队列 downgraded 合计/eligible
//   合计得合并逐期率,合并累计率=合并累计降级人数/参与队列
//   规模合计,不拿各队列率简单平均冒充;该年龄无完整队列或
//   eligible 合计为零合并逐期率恒 null,参与数如实报。合并
//   队列起始档/目标档/窗类不一致时合并照报但点名 mixed-cohorts,
//   不冒充同口径合并结论(passed 恒 false)。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整
//   且与首队列同起始档同目标档同窗类的队列,未完整/异档/异目标/异窗逐件点名
//   排除;累计降级率低者名次靠前,并列同名次;极差=max-min,
//   参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置
//   不下结论;样本不足 insufficient-sample,完整期不足 immature,
//   曲线照报但 passed 恒 false。末完整期累计降级率上限配置
//   注入,未注入恒 null 不垫判定,超限点名,不四舍五入凑过线。
// - 声明合并累计率/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。原文码/IP/设备号/金额不进账;用户 AI
//   与用户同一用户同一开关,不另设口径。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const DOWNGRADE_COHORT_WINDOW_KINDS = ['month', 'quarter', 'year'] as const;
export type DowngradeCohortWindowKind = (typeof DOWNGRADE_COHORT_WINDOW_KINDS)[number];

export interface DowngradeCohortPeriod {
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
}

export interface DowngradeCohort {
  cohortId: string;
  /** 起始档标签,只作标签不带价格。 */
  fromTier: string;
  /** 降级目标档标签,只作标签不带价格,须与起始档不同。 */
  toTier: string;
  windowKind: DowngradeCohortWindowKind;
  windowStartAt: string;
  size: number;
  periods: DowngradeCohortPeriod[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  amount?: number | null;
}

export interface DowngradeCohortConfig {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  compareAge?: number | null;
  maxLastCumulativeDowngradeRate?: number | null;
}

export type DowngradeCohortState = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface DowngradeCohortVerdict {
  cohortId: string;
  state: DowngradeCohortState;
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
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledDowngradeAge {
  age: number;
  cohorts: number;
  eligible: number;
  downgraded: number;
  downgradeRate: number | null;
  cumulativeRate: number | null;
}

export interface DowngradeCohortSummary {
  cohorts: number;
  judged: number;
  pooled: PooledDowngradeAge[];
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

function checkConfig(cfg: DowngradeCohortConfig): void {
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
}

export function judgeDowngradeCohort(
  cohort: DowngradeCohort,
  cfg: DowngradeCohortConfig,
  nowIso: string,
): DowngradeCohortVerdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.fromTier) problems.push('missing-from-tier');
  if (!cohort.toTier) problems.push('missing-to-tier');
  else if (cohort.fromTier && cohort.toTier === cohort.fromTier) problems.push('to-tier-same-as-from');
  if (!DOWNGRADE_COHORT_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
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

  if (
    cfg.maxLastCumulativeDowngradeRate != null && lastCompleteCumulativeRate != null &&
    lastCompleteCumulativeRate > cfg.maxLastCumulativeDowngradeRate
  ) {
    problems.push('last-cumulative-over-limit');
  }

  let state: DowngradeCohortState = 'judged';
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
    downgradeRates, cumulativeRates, firstPeriodDowngradeRate, cumulativeDowngraded,
    halfDowngradeAge, halfDowngradeCensored,
    peakDowngradeAge, peakDowngradeRate, peakDowngradeTies,
    lastCompleteCumulativeRate, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeDowngradeCohorts(
  cohorts: DowngradeCohort[],
  cfg: DowngradeCohortConfig,
  nowIso: string,
  declared?: { pooledCumulativeRates?: Record<number, number> | null; fingerprint?: string | null },
): DowngradeCohortSummary {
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
    if (cohorts.some((c) => c.fromTier !== first.fromTier || c.toTier !== first.toTier || c.windowKind !== first.windowKind)) {
      problems.push('mixed-cohorts');
    }
  }
  const verdicts = cohorts.map((c) => judgeDowngradeCohort(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledDowngradeAge[] = [];
  for (let age = 0; age < maxAge; age++) {
    let eligible = 0; let downgraded = 0; let n = 0;
    let cumulativeDowngraded = 0; let cumulativeSize = 0;
    cohorts.forEach((c, i) => {
      if (verdicts[i].state === 'invalid' || age >= verdicts[i].completePeriods) return;
      const p = c.periods.find((x) => x.period === age);
      if (!p?.complete) return;
      eligible += p.eligible;
      downgraded += p.downgraded;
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
  const ranking: DowngradeCohortSummary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null && cohorts.length) {
    const base = cohorts[0];
    const entries: { cohortId: string; cumulativeRate: number }[] = [];
    cohorts.forEach((c, i) => {
      if (c.fromTier !== base.fromTier) { excludedFromCompare.push(`${c.cohortId}:incomparable-tier`); return; }
      if (c.toTier !== base.toTier) { excludedFromCompare.push(`${c.cohortId}:incomparable-target`); return; }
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
    cohorts.map((c) => [c.cohortId, c.fromTier, c.toTier, c.windowKind, c.size,
      c.periods.map((p) => [p.period, p.eligible, p.downgraded, p.complete])]),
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

export function assertDowngradeCohortUsable(verdict: DowngradeCohortVerdict, cfg: DowngradeCohortConfig): void {
  if (!cfg.enabled) throw new Error('downgrade-cohort disabled');
  if (!verdict.passed) throw new Error(`downgrade-cohort not passed: ${verdict.state}`);
}
