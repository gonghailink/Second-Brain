// 意义引擎总线会员升级队列片 · 新功能(liudi-new-s6w123-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员升级队列 upgrade-cohort 口径模型,不真收费、不真开通、
//   不真追踪用户、不碰 D1、不部署。金额不出现不计算,price=null;
//   档位只作标签,档位价/数值不写死,灵活配置在会员系统。
// - 与升级/转化/续费队列/流失队列片分工:升级片管单个会员升档
//   本身与开关;转化片管活动窗内首次付费;续费队列管逐期续上;
//   流失队列管累计流失;本片管多队列逐期首次升级曲线本身——按
//   队列年龄对齐比较逐期升级率、累计升级率、首期升级率、何时
//   累计过半、哪期升级最强。判定备齐≠已真升级≠已收费≠已送达,
//   不产生权益、不触发扣款;降级/续费/召回不冲抵本片毛曲线,
//   已升级者再升更高档不重复进首次升级分子。
// - 队列身份双对齐:起始档(fromTier 标签)与计费窗类
//   (month/quarter/year)都相同才可比,异起始档/异窗类恒判
//   incomparable 点名排除,不拿免费档队列比付费档队列、不拿
//   月付比年付、不拿老队列第 8 期比新队列第 1 期。
// - 逐期登记在险与升级:每期 eligible=期初尚未首次升级且仍在
//   册人数,upgraded=本期首次升级人数,恒 0<=upgraded<=eligible
//   <=size;首期 eligible 不得超队列规模,其后 eligible 不得超
//   上期 eligible-upgraded(已升级者不再在险,流失只会让在险
//   更少,凭空变多逐期点名)。逐期升级率=upgraded/eligible,
//   eligible 为零恒 null 不垫。声明逐期率与重算对版。
// - 累计升级率=累计首次升级人数/size,逐期单调不减,累计超
//   规模逐期点名;声明累计率与重算对版。censored 期逐期率/
//   累计率恒 null,不拿半期冒充整期。
// - 完整期前缀:period 从 0 连续不跳期;complete 必须构成前缀,
//   一旦某期未走完(censored),其后不得再报 complete。
// - 首期升级率=第 0 期升级率单列;过半年龄=首个完整期累计
//   升级率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推;
//   最强升级期=完整期升级率最大者,并列取最早并点名并列期数,
//   无完整期恒 null。末完整期累计升级人数如实报。
// - 合并曲线按年龄加权:同年龄完整队列 upgraded 合计/eligible
//   合计得合并逐期率,合并累计率=合并累计升级人数/参与队列
//   规模合计,不拿各队列率简单平均冒充;该年龄无完整队列或
//   eligible 合计为零合并逐期率恒 null,参与数如实报。合并
//   队列起始档/窗类不一致时合并照报但点名 mixed-cohorts,
//   不冒充同口径合并结论(passed 恒 false)。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整
//   且与首队列同起始档同窗类的队列,未完整/异档/异窗逐件点名
//   排除;累计升级率高者名次靠前,并列同名次;极差=max-min,
//   参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置
//   不下结论;样本不足 insufficient-sample,完整期不足 immature,
//   曲线照报但 passed 恒 false。末完整期累计升级率下限配置
//   注入,未注入恒 null 不垫判定,跌破点名,不四舍五入凑过线。
// - 声明合并累计率/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。原文码/IP/设备号/金额不进账;用户 AI
//   与用户同一用户同一开关,不另设口径。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const UPGRADE_COHORT_WINDOW_KINDS = ['month', 'quarter', 'year'] as const;
export type UpgradeCohortWindowKind = (typeof UPGRADE_COHORT_WINDOW_KINDS)[number];

export interface UpgradeCohortPeriod {
  period: number;
  /** 期初尚未首次升级且仍在册人数。 */
  eligible: number;
  /** 本期首次升级人数。 */
  upgraded: number;
  complete: boolean;
  /** 可选声明逐期升级率,须与 upgraded/eligible 重算对版。 */
  declaredRate?: number | null;
  /** 可选声明累计升级率,须与累计升级人数/size 重算对版。 */
  declaredCumulativeRate?: number | null;
}

export interface UpgradeCohort {
  cohortId: string;
  /** 起始档标签,只作标签不带价格。 */
  fromTier: string;
  windowKind: UpgradeCohortWindowKind;
  windowStartAt: string;
  size: number;
  periods: UpgradeCohortPeriod[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  amount?: number | null;
}

export interface UpgradeCohortConfig {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  compareAge?: number | null;
  minLastCumulativeUpgradeRate?: number | null;
}

export type UpgradeCohortState = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface UpgradeCohortVerdict {
  cohortId: string;
  state: UpgradeCohortState;
  size: number;
  completePeriods: number;
  /** 逐期升级率=upgraded/eligible,eligible 零或 censored 恒 null。 */
  upgradeRates: (number | null)[];
  /** 逐期累计升级率=累计升级人数/size,censored 恒 null。 */
  cumulativeRates: (number | null)[];
  firstPeriodUpgradeRate: number | null;
  /** 末完整期累计首次升级人数,无完整期恒 null。 */
  cumulativeUpgraded: number | null;
  halfUpgradeAge: number | null;
  halfUpgradeCensored: boolean;
  peakUpgradeAge: number | null;
  peakUpgradeRate: number | null;
  peakUpgradeTies: number;
  lastCompleteCumulativeRate: number | null;
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledUpgradeAge {
  age: number;
  cohorts: number;
  eligible: number;
  upgraded: number;
  upgradeRate: number | null;
  cumulativeRate: number | null;
}

export interface UpgradeCohortSummary {
  cohorts: number;
  judged: number;
  pooled: PooledUpgradeAge[];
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

function checkConfig(cfg: UpgradeCohortConfig): void {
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
    cfg.minLastCumulativeUpgradeRate != null &&
    (!Number.isFinite(cfg.minLastCumulativeUpgradeRate) ||
      cfg.minLastCumulativeUpgradeRate < 0 || cfg.minLastCumulativeUpgradeRate > 1)
  ) {
    throw new Error('bad config minLastCumulativeUpgradeRate');
  }
}

export function judgeUpgradeCohort(
  cohort: UpgradeCohort,
  cfg: UpgradeCohortConfig,
  nowIso: string,
): UpgradeCohortVerdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.fromTier) problems.push('missing-from-tier');
  if (!UPGRADE_COHORT_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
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
    const upgradedOk = Number.isInteger(p.upgraded) && p.upgraded >= 0;
    if (!eligibleOk) problems.push(`eligible-out-of-range:${p.period}`);
    if (!upgradedOk) problems.push(`upgraded-out-of-range:${p.period}`);
    if (eligibleOk && upgradedOk && p.upgraded > p.eligible) {
      problems.push(`upgraded-over-eligible:${p.period}`);
    }
    if (eligibleOk && sizeOk && p.eligible > cohort.size) {
      problems.push(`eligible-over-size:${p.period}`);
    }
    if (i > 0 && eligibleOk) {
      const prev = periods[i - 1];
      if (
        Number.isInteger(prev.eligible) && Number.isInteger(prev.upgraded) &&
        p.eligible > prev.eligible - prev.upgraded
      ) {
        problems.push(`eligible-exceeds-prior-at-risk:${p.period}`);
      }
    }
    if (upgradedOk) cumulative += p.upgraded;
    if (sizeOk && cumulative > cohort.size) problems.push(`cumulative-over-size:${p.period}`);
    if (p.declaredRate != null) {
      const actual = eligibleOk && upgradedOk && p.eligible > 0 ? p.upgraded / p.eligible : null;
      if (actual == null || Math.abs(actual - p.declaredRate) > 1e-9) {
        problems.push(`declared-rate-mismatch:${p.period}`);
      }
    }
    if (p.declaredCumulativeRate != null) {
      const actual = sizeOk && upgradedOk ? cumulative / cohort.size : null;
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

  const upgradeRates: (number | null)[] = [];
  const cumulativeRates: (number | null)[] = [];
  let running = 0;
  periods.forEach((p, i) => {
    const valid =
      Number.isInteger(p.eligible) && p.eligible >= 0 &&
      Number.isInteger(p.upgraded) && p.upgraded >= 0 && p.upgraded <= p.eligible;
    if (i < completePeriods && valid) running += p.upgraded;
    upgradeRates.push(i < completePeriods && valid && p.eligible > 0 ? p.upgraded / p.eligible : null);
    cumulativeRates.push(i < completePeriods && valid && sizeOk ? running / cohort.size : null);
  });

  let halfUpgradeAge: number | null = null;
  for (let i = 0; i < completePeriods; i++) {
    if (cumulativeRates[i] != null && cumulativeRates[i]! >= 0.5) { halfUpgradeAge = i; break; }
  }
  const halfUpgradeCensored = halfUpgradeAge == null && completePeriods > 0;

  let peakUpgradeAge: number | null = null;
  let peakUpgradeRate: number | null = null;
  let peakUpgradeTies = 0;
  upgradeRates.forEach((r, i) => {
    if (r == null) return;
    if (peakUpgradeRate == null || r > peakUpgradeRate) {
      peakUpgradeRate = r; peakUpgradeAge = i; peakUpgradeTies = 1;
    } else if (r === peakUpgradeRate) peakUpgradeTies++;
  });

  const firstPeriodUpgradeRate = completePeriods > 0 ? upgradeRates[0] : null;
  const cumulativeUpgraded = completePeriods > 0 ? running : null;
  const lastCompleteCumulativeRate =
    completePeriods > 0 ? cumulativeRates[completePeriods - 1] : null;

  if (
    cfg.minLastCumulativeUpgradeRate != null && lastCompleteCumulativeRate != null &&
    lastCompleteCumulativeRate < cfg.minLastCumulativeUpgradeRate
  ) {
    problems.push('last-cumulative-below-limit');
  }

  let state: UpgradeCohortState = 'judged';
  if (problems.some((p) => p !== 'last-cumulative-below-limit')) {
    state = 'invalid';
  } else if (cfg.minCohortSize == null || cfg.minCompletePeriods == null) {
    state = 'invalid';
    problems.push('gate-not-configured');
  } else if (cohort.size < cfg.minCohortSize) state = 'insufficient-sample';
  else if (completePeriods < cfg.minCompletePeriods) state = 'immature';

  const passed = cfg.enabled && state === 'judged' && problems.length === 0;
  return {
    cohortId: cohort.cohortId, state, size: cohort.size, completePeriods,
    upgradeRates, cumulativeRates, firstPeriodUpgradeRate, cumulativeUpgraded,
    halfUpgradeAge, halfUpgradeCensored,
    peakUpgradeAge, peakUpgradeRate, peakUpgradeTies,
    lastCompleteCumulativeRate, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeUpgradeCohorts(
  cohorts: UpgradeCohort[],
  cfg: UpgradeCohortConfig,
  nowIso: string,
  declared?: { pooledCumulativeRates?: Record<number, number> | null; fingerprint?: string | null },
): UpgradeCohortSummary {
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
    if (cohorts.some((c) => c.fromTier !== first.fromTier || c.windowKind !== first.windowKind)) {
      problems.push('mixed-cohorts');
    }
  }
  const verdicts = cohorts.map((c) => judgeUpgradeCohort(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledUpgradeAge[] = [];
  for (let age = 0; age < maxAge; age++) {
    let eligible = 0; let upgraded = 0; let n = 0;
    let cumulativeUpgraded = 0; let cumulativeSize = 0;
    cohorts.forEach((c, i) => {
      if (verdicts[i].state === 'invalid' || age >= verdicts[i].completePeriods) return;
      const p = c.periods.find((x) => x.period === age);
      if (!p?.complete) return;
      eligible += p.eligible;
      upgraded += p.upgraded;
      n++;
      cumulativeSize += c.size;
      for (const q of c.periods) {
        if (q.period <= age && q.period < verdicts[i].completePeriods) cumulativeUpgraded += q.upgraded;
      }
    });
    pooled.push({
      age, cohorts: n, eligible, upgraded,
      upgradeRate: eligible > 0 ? upgraded / eligible : null,
      cumulativeRate: cumulativeSize > 0 ? cumulativeUpgraded / cumulativeSize : null,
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
  const ranking: UpgradeCohortSummary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null && cohorts.length) {
    const base = cohorts[0];
    const entries: { cohortId: string; cumulativeRate: number }[] = [];
    cohorts.forEach((c, i) => {
      if (c.fromTier !== base.fromTier) { excludedFromCompare.push(`${c.cohortId}:incomparable-tier`); return; }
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
    cohorts.map((c) => [c.cohortId, c.fromTier, c.windowKind, c.size,
      c.periods.map((p) => [p.period, p.eligible, p.upgraded, p.complete])]),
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

export function assertUpgradeCohortUsable(verdict: UpgradeCohortVerdict, cfg: UpgradeCohortConfig): void {
  if (!cfg.enabled) throw new Error('upgrade-cohort disabled');
  if (!verdict.passed) throw new Error(`upgrade-cohort not passed: ${verdict.state}`);
}
