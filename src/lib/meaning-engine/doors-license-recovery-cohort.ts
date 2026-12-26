// 意义引擎许可追回队列片 · 新功能(liudi-new-s4w134-1225)
//
// 定版口径:
// - 本片只定许可追回队列 license-recovery-cohort 口径模型,不真收费、
//   不真追回、不真催收、不真追踪被许可方、不碰 D1、不部署。金额/
//   许可密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可核销队列/恢复队列分工:核销队列管待核销池的核销曲线;
//   恢复队列管已失效许可的恢复曲线;本片管多批已失效/欠费、进入
//   追回池的许可按追回年龄(第几个追回期)对齐的追回/放弃曲线——
//   逐期追回率、逐期放弃(确认无法追回/时效届满)率、累计追回率、
//   累计放弃率、首期追回率、何时累计追回过半、哪期追回最强、
//   末期仍待追回多少。放弃单列分账,不抹掉曾进追回池的事实;
//   追回后新购/续期不进本曲线。判定备齐≠已真追回≠已收费≠
//   已送达,不产生权益、不消灭债权事实本身,催收与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与追回渠道类
//   recoveryChannelClass 都相同才可比,异类/异渠道逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与渠道只作标签不带价格,追回门槛不写死由渠道
//   类标签区分。
// - 逐期登记 atRisk(期初仍待追回)/recovered(该期追回)/
//   abandoned(该期放弃):恒 recovered+abandoned<=atRisk;首期
//   atRisk 不得超规模 size(进追回池总数);其后 atRisk 不得超
//   上期 atRisk-recovered-abandoned(在险链,已追回/已放弃者不
//   回流重复计数),超了逐期点名。累计 recovered+abandoned 不得
//   超 size。逐期追回率=recovered/atRisk、放弃率=abandoned/
//   atRisk,atRisk 为零恒 null 不垫。声明逐期追回率与重算对版,
//   不对版逐期点名。
// - 累计追回率=累计 recovered/size、累计放弃率=累计 abandoned/
//   size(首次进追回池事件口径,非连乘);仍待追回=末完整期
//   atRisk-recovered-abandoned 如实报,不冒充追回也不冒充放弃。
//   censored 期率与累计恒 null。完整期前缀:period 从 0 连续不
//   跳期,一旦某期未走完(censored,追回期未关),其后不得再报
//   complete。
// - 首期追回率=第 0 期追回率单列;过半年龄=首个完整期累计追回
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强
//   追回期=完整期追回率最大者,并列取最早并点名并列数;无完整
//   期或追回率全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列 atRisk/recovered/
//   abandoned 合计再算率,不简单平均;合并累计追回/放弃率=截至
//   该年龄完整队列累计合计/该年龄参与队列规模合计;该年龄无
//   完整队列或 atRisk 合计为零合并逐期率恒 null,参与队列数与
//   合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   双对齐的队列,未完整/异类/异渠道逐件点名排除;累计追回率
//   高者靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期追回率下限与末完整期累计追回率下限配置注入,未
//   注入恒 null 不垫判定,跌破逐期点名,不四舍五入凑线。
// - 声明合并累计追回/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。

export interface LicenseRecoveryCohortPeriod {
  period: number;
  atRisk: number;
  recovered: number;
  abandoned: number;
  complete: boolean;
  claimedRecoveryRate?: number | null;
}

export interface LicenseRecoveryCohort {
  cohortId: string;
  licenseKind: string;
  recoveryChannelClass: string;
  size: number;
  periods: LicenseRecoveryCohortPeriod[];
}

export interface LicenseRecoveryCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodRecoveryRate?: number;
  minFinalCumulativeRecovery?: number;
  compareAge?: number;
  claimedMergedCumulativeRecovery?: number | null;
  claimedFingerprint?: string;
}

const FORBIDDEN_KEYS = [
  "amount", "price", "credential", "licenseKey", "secret",
  "rawLicensee", "licenseeName", "email", "token",
];

function assertNoForbidden(value: unknown, path: string): void {
  if (Array.isArray(value)) {
    value.forEach((v, i) => assertNoForbidden(v, `${path}[${i}]`));
    return;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.includes(k)) {
        throw new Error(`forbidden field ${k} at ${path}`);
      }
      assertNoForbidden(v, `${path}.${k}`);
    }
  }
}

function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

const EPS = 1e-9;

export interface LicenseRecoveryCohortPeriodView {
  period: number;
  atRisk: number;
  recovered: number;
  abandoned: number;
  stillOutstanding: number;
  complete: boolean;
  recoveryRate: number | null;
  abandonedRate: number | null;
  cumulativeRecovery: number | null;
  cumulativeAbandoned: number | null;
}

export interface LicenseRecoveryCohortView {
  cohortId: string;
  licenseKind: string;
  recoveryChannelClass: string;
  size: number;
  periods: LicenseRecoveryCohortPeriodView[];
  completePeriods: number;
  firstRecoveryRate: number | null;
  halfRecoveryAge: number | null;
  halfRecoveryCensored: boolean;
  strongestRecoveryPeriod: number | null;
  strongestRecoveryTies: number;
  finalCumulativeRecovery: number | null;
  finalCumulativeAbandoned: number | null;
  stillOutstanding: number | null;
}

export interface LicenseRecoveryCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseRecoveryCohortView[];
  merged: {
    period: number; atRisk: number; recovered: number; abandoned: number;
    cohorts: number; recoveryRate: number | null; abandonedRate: number | null;
    cumulativeRecovery: number | null; cumulativeAbandoned: number | null;
  }[];
  mergedCumulativeRecovery: number | null;
  ranking: { cohortId: string; cumulativeRecovery: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseRecoveryCohorts(
  cohorts: LicenseRecoveryCohort[],
  config: LicenseRecoveryCohortConfig = {},
): LicenseRecoveryCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.recoveryChannelClass) {
      throw new Error("cohortId/licenseKind/recoveryChannelClass required");
    }
    if (seen.has(c.cohortId)) throw new Error(`duplicate cohort ${c.cohortId}`);
    seen.add(c.cohortId);
    if (!Number.isInteger(c.size) || c.size <= 0) {
      throw new Error(`bad size for ${c.cohortId}`);
    }
    if (!Array.isArray(c.periods) || c.periods.length === 0) {
      throw new Error(`periods required for ${c.cohortId}`);
    }
  }
  if (cohorts.length === 0) problems.push("empty-batch");

  const views: LicenseRecoveryCohortView[] = cohorts.map((c) => {
    let cumRecovered = 0;
    let cumAbandoned = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseRecoveryCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["recovered", p.recovered], ["abandoned", p.abandoned]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.recovered + p.abandoned > p.atRisk) {
        problems.push(`${c.cohortId}:exits-exceed-at-risk@${idx}`);
      }
      const stillOutstanding = p.atRisk - p.recovered - p.abandoned;
      prevRemaining = stillOutstanding;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const recoveryRate = p.complete && p.atRisk > 0 ? p.recovered / p.atRisk : null;
      const abandonedRate = p.complete && p.atRisk > 0 ? p.abandoned / p.atRisk : null;
      if (p.claimedRecoveryRate !== undefined && p.claimedRecoveryRate !== null) {
        if (recoveryRate === null || Math.abs(p.claimedRecoveryRate - recoveryRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-recovery-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodRecoveryRate !== undefined && recoveryRate !== null
        && recoveryRate < config.minPeriodRecoveryRate - EPS) {
        problems.push(`${c.cohortId}:period-recovery-rate-below-floor@${idx}`);
      }
      let cumulativeRecovery: number | null = null;
      let cumulativeAbandoned: number | null = null;
      if (p.complete) {
        cumRecovered += p.recovered;
        cumAbandoned += p.abandoned;
        if (cumRecovered + cumAbandoned > c.size) {
          problems.push(`${c.cohortId}:cumulative-exits-exceed-size@${idx}`);
        }
        cumulativeRecovery = cumRecovered / c.size;
        cumulativeAbandoned = cumAbandoned / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, recovered: p.recovered,
        abandoned: p.abandoned, stillOutstanding, complete: p.complete,
        recoveryRate, abandonedRate, cumulativeRecovery, cumulativeAbandoned,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstRecoveryRate = periods[0]?.recoveryRate ?? null;
    let halfRecoveryAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeRecovery !== null && p.cumulativeRecovery >= 0.5 - EPS) { halfRecoveryAge = p.period; break; }
    }
    let strongestRecoveryPeriod: number | null = null;
    let strongestRecoveryTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.recoveryRate === null) continue;
      if (p.recoveryRate > strongestRate + EPS) { strongestRate = p.recoveryRate; strongestRecoveryPeriod = p.period; strongestRecoveryTies = 1; }
      else if (Math.abs(p.recoveryRate - strongestRate) <= EPS) strongestRecoveryTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeRecovery = lastComplete?.cumulativeRecovery ?? null;
    const finalCumulativeAbandoned = lastComplete?.cumulativeAbandoned ?? null;
    const stillOutstanding = lastComplete ? lastComplete.stillOutstanding : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeRecovery !== undefined && finalCumulativeRecovery !== null
      && finalCumulativeRecovery < config.minFinalCumulativeRecovery - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-recovery-below-floor`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      recoveryChannelClass: c.recoveryChannelClass, size: c.size, periods,
      completePeriods: completeViews.length, firstRecoveryRate,
      halfRecoveryAge, halfRecoveryCensored: halfRecoveryAge === null,
      strongestRecoveryPeriod, strongestRecoveryTies,
      finalCumulativeRecovery, finalCumulativeAbandoned, stillOutstanding,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.recoveryChannelClass === base.recoveryChannelClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseRecoveryCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, recovered = 0, abandoned = 0, count = 0;
    let cumRecoveredTotal = 0, cumAbandonedTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; recovered += p.recovered; abandoned += p.abandoned; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) { cumRecoveredTotal += q.recovered; cumAbandonedTotal += q.abandoned; }
        }
      }
    }
    const recoveryRate = count > 0 && atRisk > 0 ? recovered / atRisk : null;
    const abandonedRate = count > 0 && atRisk > 0 ? abandoned / atRisk : null;
    const cumulativeRecovery = count > 0 && sizeTotal > 0 ? cumRecoveredTotal / sizeTotal : null;
    const cumulativeAbandoned = count > 0 && sizeTotal > 0 ? cumAbandonedTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, recovered, abandoned, cohorts: count,
      recoveryRate, abandonedRate, cumulativeRecovery, cumulativeAbandoned,
    });
  }
  const mergedCumulativeRecovery = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeRecovery !== null)?.cumulativeRecovery ?? null
    : null;
  if (config.claimedMergedCumulativeRecovery !== undefined
    && config.claimedMergedCumulativeRecovery !== null) {
    if (mergedCumulativeRecovery === null
      || Math.abs(config.claimedMergedCumulativeRecovery - mergedCumulativeRecovery) > EPS) {
      problems.push("claimed-merged-cumulative-recovery-mismatch");
    }
  }

  const ranking: LicenseRecoveryCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeRecovery: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.recoveryChannelClass !== base.recoveryChannelClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeRecovery === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeRecovery: p.cumulativeRecovery });
    }
    entries.sort((a, b) => b.cumulativeRecovery - a.cumulativeRecovery);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeRecovery - e.cumulativeRecovery) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeRecovery))
        - Math.min(...entries.map((e) => e.cumulativeRecovery));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.recoveryChannelClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.recovered, p.abandoned, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeRecovery, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseRecoveryCohortsPassed(
  cohorts: LicenseRecoveryCohort[],
  config: LicenseRecoveryCohortConfig = {},
): LicenseRecoveryCohortSummary {
  const summary = summarizeLicenseRecoveryCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-recovery-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
