// 意义引擎总线会员续费队列片 · 新功能(liudi-new-s6w122-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员续费队列 renewal-cohort 口径模型,不真收费、不真开通、
//   不真追踪用户、不碰 D1、不部署。金额不出现不计算,price=null。
// - 与续费/流失队列/留存队列/召回片分工:续费片管单个会员到期
//   续费恢复与宽限顺延;流失队列管多队列累计流失曲线;留存队列
//   管还剩多少;召回管流失后回来;本片管多队列逐期续费曲线本身
//   ——按队列年龄(第几次到期)对齐比较逐期续费率、累计存续率、
//   首续率、何时存续跌破一半、哪期续费最弱。判定备齐≠已真续费
//   ≠已收费≠已送达,不产生权益、不触发扣款,召回/新购不冲抵
//   本片续费曲线(毛口径)。
// - 年龄对齐不按日历对齐:队列间只许同年龄期(period=第几次到期)
//   相比,计费窗类(month/quarter/year)不同恒判 incomparable
//   点名排除,不拿月付队列比年付队列、不拿老队列第 8 次到期比
//   新队列第 1 次到期。数值(窗长/档位价)不写死,窗类只作标签。
// - 逐期登记到期与续上:每期 due=该期到期应续人数,renewed=
//   其中实际续上人数,恒 0<=renewed<=due<=size;首期 due 不得超
//   队列规模,其后 due 不得超上期 renewed(没续上的人不会凭空
//   再到期,回来算召回不进本曲线),超了逐期点名。逐期续费率=
//   renewed/due,due 为零恒 null 不垫。声明逐期续费率与重算
//   对版,不对版逐期点名。
// - 累计存续率=逐期续费率连乘(存续到该期仍付费的估计份额),
//   亦等于末期 renewed/size 的对账露出,两口径不一致逐期点名
//   (due 链断裂的信号);censored 期续费率/存续率恒 null。
// - 完整期前缀:period 从 0 连续不跳期;complete 必须构成前缀,
//   一旦某期未走完(censored,到期窗未关),其后不得再报
//   complete,半期的曲线不冒充整期结论。
// - 首续率=第 0 期续费率,单列露出(第一次到期最关键);存续
//   过半年龄=首个完整期累计存续率<=0.5 的年龄,从未跌破恒
//   null 明标 censored,不外推。最弱续费期=完整期续费率最小者,
//   并列取最早一期并点名并列期数;无完整期恒 null。
// - 合并曲线按年龄加权:同年龄完整队列 renewed 合计/due 合计,
//   合并存续率=合并逐期续费率连乘,不拿各队列率简单平均冒充;
//   该年龄无完整队列或 due 合计为零合并率恒 null,参与队列数、
//   due/renewed 合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整
//   且同窗类的队列,未完整/异窗类逐件点名排除;累计存续率高者
//   名次靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置
//   不下结论;样本不足 insufficient-sample,完整期不足 immature,
//   曲线照报但 passed 恒 false。逐期续费率下限与末完整期存续率
//   下限配置注入,未注入恒 null 不垫判定,跌破逐期点名,
//   不四舍五入凑过线。
// - 声明合并存续率/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。原文码/IP/设备号不进账。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const RENEWAL_COHORT_WINDOW_KINDS = ['month', 'quarter', 'year'] as const;
export type RenewalCohortWindowKind = (typeof RENEWAL_COHORT_WINDOW_KINDS)[number];

export interface RenewalCohortPeriod {
  period: number;
  /** 该期到期应续人数。 */
  due: number;
  /** 其中实际续上人数。 */
  renewed: number;
  complete: boolean;
  /** 可选声明逐期续费率,须与 renewed/due 重算对版。 */
  declaredRate?: number | null;
}

export interface RenewalCohort {
  cohortId: string;
  windowKind: RenewalCohortWindowKind;
  windowStartAt: string;
  size: number;
  periods: RenewalCohortPeriod[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
}

export interface RenewalCohortConfig {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  minRenewalRatePerPeriod?: number | null;
  compareAge?: number | null;
  minLastPeriodSurvivalRate?: number | null;
}

export type RenewalCohortState = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface RenewalCohortVerdict {
  cohortId: string;
  state: RenewalCohortState;
  size: number;
  completePeriods: number;
  /** 逐期续费率=renewed/due,due 零或 censored 恒 null。 */
  renewalRates: (number | null)[];
  /** 逐期累计存续率=续费率连乘,censored 恒 null。 */
  survivalRates: (number | null)[];
  /** 首续率=第 0 期续费率,无完整首期恒 null。 */
  firstRenewalRate: number | null;
  /** 末完整期仍付费人数=末期 renewed,无完整期恒 null。 */
  stillPaid: number | null;
  halfSurvivalAge: number | null;
  halfSurvivalCensored: boolean;
  weakestRenewalAge: number | null;
  weakestRenewalRate: number | null;
  weakestRenewalTies: number;
  lastCompleteSurvivalRate: number | null;
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledRenewalAge {
  age: number;
  cohorts: number;
  due: number;
  renewed: number;
  renewalRate: number | null;
  survivalRate: number | null;
}

export interface RenewalCohortSummary {
  cohorts: number;
  judged: number;
  pooled: PooledRenewalAge[];
  compareAge: number | null;
  ranking: { cohortId: string; survivalRate: number; rank: number }[];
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

function checkConfig(cfg: RenewalCohortConfig): void {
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
    [cfg.minRenewalRatePerPeriod, 'minRenewalRatePerPeriod'],
    [cfg.minLastPeriodSurvivalRate, 'minLastPeriodSurvivalRate'],
  ] as const) {
    if (v != null && (!Number.isFinite(v) || v < 0 || v > 1)) throw new Error(`bad config ${name}`);
  }
}

export function judgeRenewalCohort(
  cohort: RenewalCohort,
  cfg: RenewalCohortConfig,
  nowIso: string,
): RenewalCohortVerdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!RENEWAL_COHORT_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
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
    const dueOk = Number.isInteger(p.due) && p.due >= 0;
    const renewedOk = Number.isInteger(p.renewed) && p.renewed >= 0;
    if (!dueOk) problems.push(`due-out-of-range:${p.period}`);
    if (!renewedOk) problems.push(`renewed-out-of-range:${p.period}`);
    if (dueOk && renewedOk && p.renewed > p.due) problems.push(`renewed-over-due:${p.period}`);
    if (dueOk && sizeOk && p.due > cohort.size) problems.push(`due-over-size:${p.period}`);
    if (i === 0 && dueOk && sizeOk && p.due > cohort.size) {
      // due-over-size 已点名,不重复
    } else if (i > 0 && dueOk) {
      const prev = periods[i - 1];
      if (Number.isInteger(prev.renewed) && prev.renewed >= 0 && p.due > prev.renewed) {
        problems.push(`due-exceeds-prior-renewed:${p.period}`);
      }
    }
    if (p.declaredRate != null) {
      const actual = dueOk && renewedOk && p.due > 0 ? p.renewed / p.due : null;
      if (actual == null || Math.abs(actual - p.declaredRate) > 1e-9) {
        problems.push(`declared-rate-mismatch:${p.period}`);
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

  const renewalRates: (number | null)[] = [];
  const survivalRates: (number | null)[] = [];
  let survival = 1;
  let survivalBroken = false;
  periods.forEach((p, i) => {
    const valid =
      Number.isInteger(p.due) && p.due >= 0 &&
      Number.isInteger(p.renewed) && p.renewed >= 0 && p.renewed <= p.due;
    const rate = i < completePeriods && valid && p.due > 0 ? p.renewed / p.due : null;
    renewalRates.push(rate);
    if (rate == null) survivalBroken = true;
    if (!survivalBroken && rate != null) {
      survival *= rate;
      // 对账:连乘存续须与 renewed/size 一致(due 链完整时),
      // 仅首期 due=size 时恒等;due 链有缺口时只露出不判错。
      survivalRates.push(survival);
    } else {
      survivalRates.push(null);
    }
  });
  // due 链对账:若首期 due=size 且每期 due=上期 renewed,
  // 连乘存续与末期 renewed/size 应全等,不等点名。
  if (completePeriods > 0 && sizeOk && periods[0].due === cohort.size) {
    let chainIntact = true;
    for (let i = 1; i < completePeriods; i++) {
      if (periods[i].due !== periods[i - 1].renewed) chainIntact = false;
    }
    const lastSurvival = survivalRates[completePeriods - 1];
    if (chainIntact && lastSurvival != null) {
      const direct = periods[completePeriods - 1].renewed / cohort.size;
      if (Math.abs(lastSurvival - direct) > 1e-9) problems.push('survival-reconcile-mismatch');
    }
  }

  if (cfg.minRenewalRatePerPeriod != null) {
    renewalRates.forEach((r, i) => {
      if (r != null && r < cfg.minRenewalRatePerPeriod!) problems.push(`renewal-rate-below-limit:${i}`);
    });
  }

  let halfSurvivalAge: number | null = null;
  for (let i = 0; i < completePeriods; i++) {
    if (survivalRates[i] != null && survivalRates[i]! <= 0.5) { halfSurvivalAge = i; break; }
  }
  const halfSurvivalCensored = halfSurvivalAge == null && completePeriods > 0;

  let weakestRenewalAge: number | null = null;
  let weakestRenewalRate: number | null = null;
  let weakestRenewalTies = 0;
  renewalRates.forEach((r, i) => {
    if (r == null) return;
    if (weakestRenewalRate == null || r < weakestRenewalRate) {
      weakestRenewalRate = r; weakestRenewalAge = i; weakestRenewalTies = 1;
    } else if (r === weakestRenewalRate) weakestRenewalTies++;
  });

  const firstRenewalRate = completePeriods > 0 ? renewalRates[0] : null;
  const stillPaid = completePeriods > 0 ? periods[completePeriods - 1].renewed : null;
  const lastCompleteSurvivalRate =
    completePeriods > 0 ? survivalRates[completePeriods - 1] : null;

  if (
    cfg.minLastPeriodSurvivalRate != null && lastCompleteSurvivalRate != null &&
    lastCompleteSurvivalRate < cfg.minLastPeriodSurvivalRate
  ) {
    problems.push('last-period-survival-below-limit');
  }

  let state: RenewalCohortState = 'judged';
  if (problems.some((p) =>
    !p.startsWith('renewal-rate-below-limit') && p !== 'last-period-survival-below-limit')) {
    state = 'invalid';
  } else if (cfg.minCohortSize == null || cfg.minCompletePeriods == null) {
    state = 'invalid';
    problems.push('gate-not-configured');
  } else if (cohort.size < cfg.minCohortSize) state = 'insufficient-sample';
  else if (completePeriods < cfg.minCompletePeriods) state = 'immature';

  const passed = cfg.enabled && state === 'judged' && problems.length === 0;
  return {
    cohortId: cohort.cohortId, state, size: cohort.size, completePeriods,
    renewalRates, survivalRates, firstRenewalRate, stillPaid,
    halfSurvivalAge, halfSurvivalCensored,
    weakestRenewalAge, weakestRenewalRate, weakestRenewalTies,
    lastCompleteSurvivalRate, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeRenewalCohorts(
  cohorts: RenewalCohort[],
  cfg: RenewalCohortConfig,
  nowIso: string,
  declared?: { pooledSurvivalRates?: Record<number, number> | null; fingerprint?: string | null },
): RenewalCohortSummary {
  checkConfig(cfg);
  const problems: string[] = [];
  if (!cohorts.length) problems.push('empty-batch');
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (seen.has(c.cohortId)) problems.push(`duplicate-cohort:${c.cohortId}`);
    seen.add(c.cohortId);
  }
  const verdicts = cohorts.map((c) => judgeRenewalCohort(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledRenewalAge[] = [];
  let pooledSurvival = 1;
  let pooledBroken = false;
  for (let age = 0; age < maxAge; age++) {
    let due = 0; let renewed = 0; let n = 0;
    cohorts.forEach((c, i) => {
      const p = c.periods.find((x) => x.period === age);
      if (p?.complete && verdicts[i].state !== 'invalid' && age < verdicts[i].completePeriods) {
        due += p.due;
        renewed += p.renewed;
        n++;
      }
    });
    const renewalRate = due > 0 ? renewed / due : null;
    if (renewalRate == null) pooledBroken = true;
    let survivalRate: number | null = null;
    if (!pooledBroken && renewalRate != null) {
      pooledSurvival *= renewalRate;
      survivalRate = pooledSurvival;
    }
    pooled.push({ age, cohorts: n, due, renewed, renewalRate, survivalRate });
  }
  if (declared?.pooledSurvivalRates) {
    for (const [age, rate] of Object.entries(declared.pooledSurvivalRates)) {
      const actual = pooled[Number(age)]?.survivalRate;
      if (actual == null || Math.abs(actual - rate) > 1e-9) {
        problems.push(`declared-pooled-mismatch:${age}`);
      }
    }
  }

  const compareAge = cfg.compareAge ?? null;
  const ranking: RenewalCohortSummary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null && cohorts.length) {
    const baseKind = cohorts[0].windowKind;
    const entries: { cohortId: string; survivalRate: number }[] = [];
    cohorts.forEach((c, i) => {
      if (c.windowKind !== baseKind) { excludedFromCompare.push(`${c.cohortId}:incomparable-window`); return; }
      const rate = verdicts[i].survivalRates[compareAge];
      if (rate == null || compareAge >= verdicts[i].completePeriods) {
        excludedFromCompare.push(`${c.cohortId}:age-not-complete`); return;
      }
      entries.push({ cohortId: c.cohortId, survivalRate: rate });
    });
    entries.sort((a, b) => b.survivalRate - a.survivalRate || a.cohortId.localeCompare(b.cohortId));
    entries.forEach((e, i) => {
      const rank = i > 0 && entries[i - 1].survivalRate === e.survivalRate
        ? ranking[i - 1].rank : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      spread = entries[0].survivalRate - entries[entries.length - 1].survivalRate;
    }
  }

  const fingerprint = fnv1a(JSON.stringify(
    cohorts.map((c) => [c.cohortId, c.windowKind, c.size, c.periods.map((p) => [p.period, p.due, p.renewed, p.complete])]),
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

export function assertRenewalCohortUsable(verdict: RenewalCohortVerdict, cfg: RenewalCohortConfig): void {
  if (!cfg.enabled) throw new Error('renewal-cohort disabled');
  if (!verdict.passed) throw new Error(`renewal-cohort not passed: ${verdict.state}`);
}
