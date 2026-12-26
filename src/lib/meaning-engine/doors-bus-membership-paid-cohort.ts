// 意义引擎总线会员付费队列片 · 新功能(liudi-new-s6w136-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员付费队列 paid-cohort 口径模型,不真收费、不真开通、不真
//   追踪用户、不碰 D1、不部署。金额不出现不计算,price=null;档位
//   只作标签,档位价/数值不写死,灵活配置在会员系统。用户 AI 与
//   用户同一用户同一开关,不另设口径。
// - 与转化/试用/留存队列片分工:转化队列管首次付费转化曲线,试用
//   队列管试用转化曲线,留存队列管在册留存曲线;本片只管已首次
//   付费会员多队列逐期付费存续曲线本身——按队列年龄对齐比较逐期
//   流失率、退费率、累计付费留存率、首期流失率、何时留存过半
//   跌破(半衰年龄)、哪期流失最强,并单列主动流失/退费分账。
//   判定备齐≠已真收费≠已送达,不产生权益、不触发扣款;流失后
//   回流/召回不冲抵本片毛曲线,已流失/已退费者不重复进在险,
//   升级/降级不冒充流失,老会员不进本片分母。
// - 队列身份三对齐:起始档位(tier)、计费窗类(month/quarter/year)
//   与渠道(channel)都相同才可比,异档/异窗/异渠道恒判
//   incomparable 点名排除,不拿老队列第 8 期比新队列第 1 期。合
//   并混口径照报但点名 mixed-cohorts,不冒充同口径合并结论
//   (passed 恒 false)。
// - 逐期登记在险、流失与退费:每期 eligible=期初仍付费在册人数,
//   churned=本期主动流失(到期未续/取消)人数,refunded=本期退费
//   退出人数;恒 0<=churned+refunded<=eligible<=size;首期 eligible
//   不得超队列规模,其后 eligible 不得超上期 eligible-churned-
//   refunded(已退出者不再在险,凭空变多逐期点名)。当前仍付费=
//   size-累计流失-累计退费逐期对账。逐期流失率=churned/eligible,
//   退费率=refunded/eligible,eligible 为零恒 null 不垫。声明逐期
//   流失率/累计留存率与重算对版。
// - 退出分账:churned 与 refunded 分开报不混报,退费累计率单列
//   露出;退费不冒充主动流失,主动流失不藏进退费。
// - 累计付费留存率=(size-累计流失-累计退费)/size,逐期单调不增,
//   累计退出超规模逐期点名;censored 期逐期率/留存率恒 null,不
//   拿半期冒充整期。完整期前缀:period 从 0 连续不跳期;complete
//   必须构成前缀,一旦某期未走完(censored),其后不得再报 complete。
// - 首期流失率=第 0 期流失率单列;半衰年龄=首个完整期累计留存率
//   <=0.5 的年龄,从未跌破恒 null 明标 censored 不外推;最强流失
//   期=完整期流失率最大者,并列取最早并点名并列期数,无完整期恒
//   null。末完整期累计流失/累计退费/当前仍付费如实报。
// - 合并曲线按年龄加权:同年龄完整队列 churned 合计/eligible 合计
//   得合并流失率,refunded 合计/eligible 合计得合并退费率,合并
//   留存率=(参与规模合计-合并累计退出)/参与规模合计,不拿各队列
//   率简单平均冒充;该年龄无完整队列或分母为零合并率恒 null,
//   参与数如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   与首队列同档同窗同渠道的队列,未完整/异档/异窗/异渠道逐件
//   点名排除;累计留存率高者名次靠前,并列同名次;极差=max-min,
//   参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不
//   下结论;样本不足 insufficient-sample,完整期不足 immature,曲线
//   照报但 passed 恒 false。末完整期累计留存率下限配置注入,未注
//   入恒 null 不垫判定,跌破点名,不四舍五入凑过线。
// - 声明合并留存率/指纹重算全等,空批恒不通过。指纹 FNV-1a 轻
//   哈希,不冒充签名。原文码/IP/设备号/金额不进账。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

export const PAID_COHORT_WINDOW_KINDS = ['month', 'quarter', 'year'] as const;
export type PaidCohortWindowKind = (typeof PAID_COHORT_WINDOW_KINDS)[number];

export interface PaidCohortPeriod {
  period: number;
  /** 期初仍付费在册人数。 */
  eligible: number;
  /** 本期主动流失人数。 */
  churned: number;
  /** 本期退费退出人数,与流失分开报不混报。 */
  refunded: number;
  complete: boolean;
  declaredChurnRate?: number | null;
  declaredRetainedRate?: number | null;
}

export interface PaidCohort {
  cohortId: string;
  tier: string;
  windowKind: PaidCohortWindowKind;
  channel: string;
  windowStartAt: string;
  size: number;
  periods: PaidCohortPeriod[];
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  amount?: number | null;
}

export interface PaidCohortConfig {
  enabled: boolean;
  minCohortSize?: number | null;
  minCompletePeriods?: number | null;
  compareAge?: number | null;
  minLastRetainedRate?: number | null;
}

export type PaidCohortState = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface PaidCohortVerdict {
  cohortId: string;
  state: PaidCohortState;
  size: number;
  completePeriods: number;
  churnRates: (number | null)[];
  refundRates: (number | null)[];
  retainedRates: (number | null)[];
  firstPeriodChurnRate: number | null;
  cumulativeChurned: number | null;
  cumulativeRefunded: number | null;
  stillPaid: number | null;
  halfLifeAge: number | null;
  halfLifeCensored: boolean;
  peakChurnAge: number | null;
  peakChurnRate: number | null;
  peakChurnTies: number;
  lastCompleteRetainedRate: number | null;
  problems: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PooledPaidAge {
  age: number;
  cohorts: number;
  eligible: number;
  churned: number;
  refunded: number;
  churnRate: number | null;
  refundRate: number | null;
  retainedRate: number | null;
}

export interface PaidCohortSummary {
  cohorts: number;
  judged: number;
  pooled: PooledPaidAge[];
  compareAge: number | null;
  ranking: { cohortId: string; retainedRate: number; rank: number }[];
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

function checkConfig(cfg: PaidCohortConfig): void {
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
    cfg.minLastRetainedRate != null &&
    (!Number.isFinite(cfg.minLastRetainedRate) ||
      cfg.minLastRetainedRate < 0 || cfg.minLastRetainedRate > 1)
  ) {
    throw new Error('bad config minLastRetainedRate');
  }
}

const isCount = (v: number) => Number.isInteger(v) && v >= 0;

export function judgePaidCohort(
  cohort: PaidCohort,
  cfg: PaidCohortConfig,
  nowIso: string,
): PaidCohortVerdict {
  checkConfig(cfg);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const problems: string[] = [];
  if (!cohort.cohortId) problems.push('missing-cohort-id');
  if (!cohort.tier) problems.push('missing-tier');
  if (!cohort.channel) problems.push('missing-channel');
  if (!PAID_COHORT_WINDOW_KINDS.includes(cohort.windowKind)) problems.push('bad-window-kind');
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
  let cumExits = 0;
  periods.forEach((p, i) => {
    if (p.period !== i) problems.push(`period-gap:${p.period}`);
    const eligibleOk = isCount(p.eligible);
    const churnedOk = isCount(p.churned);
    const refundedOk = isCount(p.refunded);
    if (!eligibleOk) problems.push(`eligible-out-of-range:${p.period}`);
    if (!churnedOk) problems.push(`churned-out-of-range:${p.period}`);
    if (!refundedOk) problems.push(`refunded-out-of-range:${p.period}`);
    if (eligibleOk && churnedOk && refundedOk && p.churned + p.refunded > p.eligible) {
      problems.push(`exits-over-eligible:${p.period}`);
    }
    if (eligibleOk && sizeOk && p.eligible > cohort.size) {
      problems.push(`eligible-over-size:${p.period}`);
    }
    if (i > 0 && eligibleOk) {
      const prev = periods[i - 1];
      if (
        isCount(prev.eligible) && isCount(prev.churned) && isCount(prev.refunded) &&
        p.eligible > prev.eligible - prev.churned - prev.refunded
      ) {
        problems.push(`eligible-exceeds-prior-at-risk:${p.period}`);
      }
    }
    if (churnedOk) cumExits += p.churned;
    if (refundedOk) cumExits += p.refunded;
    if (sizeOk && cumExits > cohort.size) {
      problems.push(`cumulative-exits-over-size:${p.period}`);
    }
    if (p.declaredChurnRate != null) {
      const actual = eligibleOk && churnedOk && p.eligible > 0 ? p.churned / p.eligible : null;
      if (actual == null || Math.abs(actual - p.declaredChurnRate) > 1e-9) {
        problems.push(`declared-churn-mismatch:${p.period}`);
      }
    }
    if (p.declaredRetainedRate != null) {
      const actual = sizeOk ? (cohort.size - cumExits) / cohort.size : null;
      if (actual == null || Math.abs(actual - p.declaredRetainedRate) > 1e-9) {
        problems.push(`declared-retained-mismatch:${p.period}`);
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

  const churnRates: (number | null)[] = [];
  const refundRates: (number | null)[] = [];
  const retainedRates: (number | null)[] = [];
  let runningChurned = 0;
  let runningRefunded = 0;
  periods.forEach((p, i) => {
    const valid =
      isCount(p.eligible) && isCount(p.churned) && isCount(p.refunded) &&
      p.churned + p.refunded <= p.eligible;
    const inComplete = i < completePeriods && valid;
    if (inComplete) {
      runningChurned += p.churned;
      runningRefunded += p.refunded;
    }
    churnRates.push(inComplete && p.eligible > 0 ? p.churned / p.eligible : null);
    refundRates.push(inComplete && p.eligible > 0 ? p.refunded / p.eligible : null);
    retainedRates.push(
      inComplete && sizeOk
        ? (cohort.size - runningChurned - runningRefunded) / cohort.size
        : null,
    );
  });

  let halfLifeAge: number | null = null;
  for (let i = 0; i < completePeriods; i++) {
    if (retainedRates[i] != null && retainedRates[i]! <= 0.5) { halfLifeAge = i; break; }
  }
  const halfLifeCensored = halfLifeAge == null && completePeriods > 0;

  let peakChurnAge: number | null = null;
  let peakChurnRate: number | null = null;
  let peakChurnTies = 0;
  churnRates.forEach((r, i) => {
    if (r == null) return;
    if (peakChurnRate == null || r > peakChurnRate) {
      peakChurnRate = r; peakChurnAge = i; peakChurnTies = 1;
    } else if (r === peakChurnRate) peakChurnTies++;
  });

  const firstPeriodChurnRate = completePeriods > 0 ? churnRates[0] : null;
  const cumulativeChurned = completePeriods > 0 ? runningChurned : null;
  const cumulativeRefunded = completePeriods > 0 ? runningRefunded : null;
  const stillPaid =
    completePeriods > 0 && sizeOk ? cohort.size - runningChurned - runningRefunded : null;
  const lastCompleteRetainedRate =
    completePeriods > 0 ? retainedRates[completePeriods - 1] : null;

  if (
    cfg.minLastRetainedRate != null && lastCompleteRetainedRate != null &&
    lastCompleteRetainedRate < cfg.minLastRetainedRate
  ) {
    problems.push('last-retained-under-limit');
  }

  let state: PaidCohortState = 'judged';
  if (problems.some((p) => p !== 'last-retained-under-limit')) {
    state = 'invalid';
  } else if (cfg.minCohortSize == null || cfg.minCompletePeriods == null) {
    state = 'invalid';
    problems.push('gate-not-configured');
  } else if (cohort.size < cfg.minCohortSize) state = 'insufficient-sample';
  else if (completePeriods < cfg.minCompletePeriods) state = 'immature';

  const passed = cfg.enabled && state === 'judged' && problems.length === 0;
  return {
    cohortId: cohort.cohortId, state, size: cohort.size, completePeriods,
    churnRates, refundRates, retainedRates, firstPeriodChurnRate,
    cumulativeChurned, cumulativeRefunded, stillPaid,
    halfLifeAge, halfLifeCensored,
    peakChurnAge, peakChurnRate, peakChurnTies,
    lastCompleteRetainedRate, problems,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizePaidCohorts(
  cohorts: PaidCohort[],
  cfg: PaidCohortConfig,
  nowIso: string,
  declared?: { pooledRetainedRates?: Record<number, number> | null; fingerprint?: string | null },
): PaidCohortSummary {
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
      (c) => c.tier !== first.tier || c.windowKind !== first.windowKind || c.channel !== first.channel,
    )) {
      problems.push('mixed-cohorts');
    }
  }
  const verdicts = cohorts.map((c) => judgePaidCohort(c, cfg, nowIso));
  verdicts.forEach((v) => v.problems.forEach((p) => problems.push(`${v.cohortId}:${p}`)));

  const maxAge = Math.max(0, ...cohorts.map((c) => c.periods.length));
  const pooled: PooledPaidAge[] = [];
  for (let age = 0; age < maxAge; age++) {
    let eligible = 0; let churned = 0; let refunded = 0; let n = 0;
    let cumulativeExits = 0; let cumulativeSize = 0;
    cohorts.forEach((c, i) => {
      if (verdicts[i].state === 'invalid' || age >= verdicts[i].completePeriods) return;
      const p = c.periods.find((x) => x.period === age);
      if (!p?.complete) return;
      eligible += p.eligible;
      churned += p.churned;
      refunded += p.refunded;
      n++;
      cumulativeSize += c.size;
      for (const q of c.periods) {
        if (q.period <= age && q.period < verdicts[i].completePeriods) {
          cumulativeExits += q.churned + q.refunded;
        }
      }
    });
    pooled.push({
      age, cohorts: n, eligible, churned, refunded,
      churnRate: eligible > 0 ? churned / eligible : null,
      refundRate: eligible > 0 ? refunded / eligible : null,
      retainedRate: cumulativeSize > 0 ? (cumulativeSize - cumulativeExits) / cumulativeSize : null,
    });
  }
  if (declared?.pooledRetainedRates) {
    for (const [age, rate] of Object.entries(declared.pooledRetainedRates)) {
      const actual = pooled[Number(age)]?.retainedRate;
      if (actual == null || Math.abs(actual - rate) > 1e-9) {
        problems.push(`declared-pooled-mismatch:${age}`);
      }
    }
  }

  const compareAge = cfg.compareAge ?? null;
  const ranking: PaidCohortSummary['ranking'] = [];
  const excludedFromCompare: string[] = [];
  let spread: number | null = null;
  if (compareAge != null && cohorts.length) {
    const base = cohorts[0];
    const entries: { cohortId: string; retainedRate: number }[] = [];
    cohorts.forEach((c, i) => {
      if (c.tier !== base.tier) { excludedFromCompare.push(`${c.cohortId}:incomparable-tier`); return; }
      if (c.windowKind !== base.windowKind) { excludedFromCompare.push(`${c.cohortId}:incomparable-window`); return; }
      if (c.channel !== base.channel) { excludedFromCompare.push(`${c.cohortId}:incomparable-channel`); return; }
      const rate = verdicts[i].retainedRates[compareAge];
      if (rate == null || compareAge >= verdicts[i].completePeriods) {
        excludedFromCompare.push(`${c.cohortId}:age-not-complete`); return;
      }
      entries.push({ cohortId: c.cohortId, retainedRate: rate });
    });
    entries.sort((a, b) => b.retainedRate - a.retainedRate || a.cohortId.localeCompare(b.cohortId));
    entries.forEach((e, i) => {
      const rank = i > 0 && entries[i - 1].retainedRate === e.retainedRate
        ? ranking[i - 1].rank : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      spread = entries[0].retainedRate - entries[entries.length - 1].retainedRate;
    }
  }

  const fingerprint = fnv1a(JSON.stringify(
    cohorts.map((c) => [c.cohortId, c.tier, c.windowKind, c.channel, c.size,
      c.periods.map((p) => [p.period, p.eligible, p.churned, p.refunded, p.complete])]),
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

export function assertPaidCohortUsable(
  verdict: PaidCohortVerdict,
  cfg: PaidCohortConfig,
): void {
  if (!cfg.enabled) throw new Error('paid-cohort disabled');
  if (!verdict.passed) throw new Error(`paid-cohort not passed: ${verdict.state}`);
}
