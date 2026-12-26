// 意义引擎许可留用队列片 · 新功能(liudi-new-s4w144-1225)
//
// 定版口径:
// - 本片只定许可留用队列 license-probation-cohort 口径模型,不真收费、
//   不真留用/转正处置、不真联系被许可方、不真追踪用户、不碰 D1、不部署。
//   金额/许可密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可留驻队列/宽限队列/保留队列分工:留驻队列管失效进程暂停后
//   解除曲线;宽限队列管宽限窗内治愈/失效;保留队列管保留确认;
//   本片管多批已获留用观察(附条件继续使用)的
//   许可按留用年龄(第几个观察期)对齐的转正曲线——逐期转正率、
//   逐期留用失败率、累计转正率、首期转正率、何时累计转正过半、
//   哪期转正最强、末期仍在留用多少。留用失败转失效/撤销单列分账
//   不冒充转正;转正后再次进入留用不冲抵毛转正曲线,也不冒充从未
//   转正;未获留用许可不进本队列分母,留用期内附条件使用不冒充
//   无条件许可。留用延期 extended 单列:延期者仍在留用、不算转正
//   也不算失败,恒 extended<=仍在留用,累计延期率超上限注入才判定。
//   判定备齐≠已真留用/转正≠已收费
//   ≠已送达,不产生权益,留用裁定与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与留用成因类
//   probationReasonClass 都相同才可比,异类/异成因逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与成因只作标签不带价格,观察窗长不写死由成因
//   类标签区分。
// - 逐期登记 atRisk(期初仍在留用)/graduated(该期通过转正)/
//   failed(该期留用失败转失效):恒 graduated+failed<=atRisk;
//   首期 atRisk 不得超规模 size(队列许可总数);其后 atRisk 不得超
//   上期 atRisk-graduated-failed(在险链,已转正/已失败者
//   不回流重复计数),超了逐期点名。累计转正+累计失败不得超 size。
//   逐期转正率=graduated/atRisk、失败率=failed/atRisk,
//   atRisk 为零恒 null 不垫。声明逐期转正率与重算对版,不对版逐期点名。
// - 累计转正率=累计 graduated/size、累计失败率=累计
//   failed/size(首次转正事件口径,非连乘);仍在留用=末完整期
//   atRisk-graduated-failed 如实报,不冒充转正也不冒充失败。
//   censored 期率与累计恒 null。完整期前缀:period 从 0 连续不
//   跳期,一旦某期未走完(censored,观察期未关),其后不得再报 complete。
// - 首期转正率=第 0 期转正率单列;过半年龄=首个完整期累计转正
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强
//   转正期=完整期转正率最大者,并列取最早并点名并列数;无完整
//   期或转正率全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列 atRisk/graduated/
//   failed 合计再算率,不简单平均;合并累计转正与累计失败率=截至
//   该年龄完整队列累计合计/该年龄参与队列规模合计;该年龄无完整
//   队列或 atRisk 合计为零合并逐期率恒 null,参与队列数与合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   双对齐的队列,未完整/异类/异成因逐件点名排除;累计转正率
//   高者靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期转正率下限、末完整期累计转正率下限与累计失败率
//   上限配置注入,未注入恒 null 不垫判定,跌破/超限逐期点名,不凑线。
// - 声明合并累计转正/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。
export interface LicenseProbationCohortPeriod {
  period: number;
  atRisk: number;
  graduated: number;
  failed: number;
  extended?: number;
  complete: boolean;
  claimedGraduationRate?: number | null;
}

export interface LicenseProbationCohort {
  cohortId: string;
  licenseKind: string;
  probationReasonClass: string;
  size: number;
  periods: LicenseProbationCohortPeriod[];
}

export interface LicenseProbationCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodGraduationRate?: number;
  minFinalCumulativeGraduation?: number;
  maxFinalCumulativeFailed?: number;
  maxFinalCumulativeExtension?: number;
  compareAge?: number;
  claimedMergedCumulativeGraduation?: number | null;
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

export interface LicenseProbationCohortPeriodView {
  period: number;
  atRisk: number;
  graduated: number;
  failed: number;
  extended: number;
  stillOnProbation: number;
  complete: boolean;
  graduationRate: number | null;
  failedRate: number | null;
  extensionRate: number | null;
  cumulativeGraduation: number | null;
  cumulativeFailed: number | null;
  cumulativeExtension: number | null;
}

export interface LicenseProbationCohortView {
  cohortId: string;
  licenseKind: string;
  probationReasonClass: string;
  size: number;
  periods: LicenseProbationCohortPeriodView[];
  completePeriods: number;
  firstGraduationRate: number | null;
  halfGraduationAge: number | null;
  halfGraduationCensored: boolean;
  strongestGraduationPeriod: number | null;
  strongestGraduationTies: number;
  finalCumulativeGraduation: number | null;
  finalCumulativeFailed: number | null;
  finalCumulativeExtension: number | null;
  stillOnProbation: number | null;
}

export interface LicenseProbationCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseProbationCohortView[];
  merged: {
    period: number; atRisk: number; graduated: number;
    failed: number; extended: number; cohorts: number;
    graduationRate: number | null; failedRate: number | null;
    extensionRate: number | null;
    cumulativeGraduation: number | null;
    cumulativeFailed: number | null;
    cumulativeExtension: number | null;
  }[];
  mergedCumulativeGraduation: number | null;
  ranking: { cohortId: string; cumulativeGraduation: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseProbationCohorts(
  cohorts: LicenseProbationCohort[],
  config: LicenseProbationCohortConfig = {},
): LicenseProbationCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.probationReasonClass) {
      throw new Error("cohortId/licenseKind/probationReasonClass required");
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

  const views: LicenseProbationCohortView[] = cohorts.map((c) => {
    let cumGraduated = 0;
    let cumFailed = 0;
    let cumExtended = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseProbationCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["graduated", p.graduated], ["failed", p.failed]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.graduated + p.failed > p.atRisk) {
        problems.push(`${c.cohortId}:probation-exits-exceed-at-risk@${idx}`);
      }
      const stillOnProbation = p.atRisk - p.graduated - p.failed;
      const extended = p.extended ?? 0;
      if (!Number.isInteger(extended) || extended < 0) throw new Error(`bad extended for ${c.cohortId}@${idx}`);
      if (extended > stillOnProbation) problems.push(`${c.cohortId}:extended-exceeds-still-on-probation@${idx}`);
      prevRemaining = stillOnProbation;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const graduationRate = p.complete && p.atRisk > 0 ? p.graduated / p.atRisk : null;
      const failedRate = p.complete && p.atRisk > 0 ? p.failed / p.atRisk : null;
      const extensionRate = p.complete && p.atRisk > 0 ? extended / p.atRisk : null;
      if (p.claimedGraduationRate !== undefined && p.claimedGraduationRate !== null) {
        if (graduationRate === null || Math.abs(p.claimedGraduationRate - graduationRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-graduation-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodGraduationRate !== undefined && graduationRate !== null
        && graduationRate < config.minPeriodGraduationRate - EPS) {
        problems.push(`${c.cohortId}:period-graduation-rate-below-floor@${idx}`);
      }
      let cumulativeGraduation: number | null = null;
      let cumulativeFailed: number | null = null;
      let cumulativeExtension: number | null = null;
      if (p.complete) {
        cumGraduated += p.graduated;
        cumFailed += p.failed;
        cumExtended += extended;
        if (cumGraduated + cumFailed > c.size) {
          problems.push(`${c.cohortId}:cumulative-probation-exits-exceed-size@${idx}`);
        }
        cumulativeGraduation = cumGraduated / c.size;
        cumulativeFailed = cumFailed / c.size;
        cumulativeExtension = cumExtended / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, graduated: p.graduated,
        failed: p.failed, extended, stillOnProbation,
        complete: p.complete, graduationRate, failedRate, extensionRate,
        cumulativeGraduation, cumulativeFailed, cumulativeExtension,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstGraduationRate = periods[0]?.graduationRate ?? null;
    let halfGraduationAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeGraduation !== null && p.cumulativeGraduation >= 0.5 - EPS) { halfGraduationAge = p.period; break; }
    }
    let strongestGraduationPeriod: number | null = null;
    let strongestGraduationTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.graduationRate === null) continue;
      if (p.graduationRate > strongestRate + EPS) { strongestRate = p.graduationRate; strongestGraduationPeriod = p.period; strongestGraduationTies = 1; }
      else if (Math.abs(p.graduationRate - strongestRate) <= EPS) strongestGraduationTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeGraduation = lastComplete?.cumulativeGraduation ?? null;
    const finalCumulativeFailed = lastComplete?.cumulativeFailed ?? null;
    const finalCumulativeExtension = lastComplete?.cumulativeExtension ?? null;
    const stillOnProbation = lastComplete ? lastComplete.stillOnProbation : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeGraduation !== undefined && finalCumulativeGraduation !== null
      && finalCumulativeGraduation < config.minFinalCumulativeGraduation - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-graduation-below-floor`);
    }
    if (config.maxFinalCumulativeFailed !== undefined && finalCumulativeFailed !== null
      && finalCumulativeFailed > config.maxFinalCumulativeFailed + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-probation-failed-above-ceiling`);
    }
    if (config.maxFinalCumulativeExtension !== undefined && finalCumulativeExtension !== null
      && finalCumulativeExtension > config.maxFinalCumulativeExtension + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-extension-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      probationReasonClass: c.probationReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstGraduationRate,
      halfGraduationAge, halfGraduationCensored: halfGraduationAge === null,
      strongestGraduationPeriod, strongestGraduationTies,
      finalCumulativeGraduation, finalCumulativeFailed, finalCumulativeExtension, stillOnProbation,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.probationReasonClass === base.probationReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseProbationCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, graduated = 0, failed = 0, extended = 0, count = 0;
    let cumGraduatedTotal = 0, cumFailedTotal = 0, cumExtendedTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; graduated += p.graduated;
        failed += p.failed; extended += p.extended; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumGraduatedTotal += q.graduated;
            cumFailedTotal += q.failed;
            cumExtendedTotal += q.extended;
          }
        }
      }
    }
    const graduationRate = count > 0 && atRisk > 0 ? graduated / atRisk : null;
    const failedRate = count > 0 && atRisk > 0 ? failed / atRisk : null;
    const extensionRate = count > 0 && atRisk > 0 ? extended / atRisk : null;
    const cumulativeGraduation = count > 0 && sizeTotal > 0 ? cumGraduatedTotal / sizeTotal : null;
    const cumulativeFailed = count > 0 && sizeTotal > 0 ? cumFailedTotal / sizeTotal : null;
    const cumulativeExtension = count > 0 && sizeTotal > 0 ? cumExtendedTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, graduated, failed, extended, cohorts: count,
      graduationRate, failedRate, extensionRate, cumulativeGraduation, cumulativeFailed, cumulativeExtension,
    });
  }
  const mergedCumulativeGraduation = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeGraduation !== null)?.cumulativeGraduation ?? null
    : null;
  if (config.claimedMergedCumulativeGraduation !== undefined
    && config.claimedMergedCumulativeGraduation !== null) {
    if (mergedCumulativeGraduation === null
      || Math.abs(config.claimedMergedCumulativeGraduation - mergedCumulativeGraduation) > EPS) {
      problems.push("claimed-merged-cumulative-graduation-mismatch");
    }
  }

  const ranking: LicenseProbationCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeGraduation: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.probationReasonClass !== base.probationReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeGraduation === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeGraduation: p.cumulativeGraduation });
    }
    entries.sort((a, b) => b.cumulativeGraduation - a.cumulativeGraduation);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeGraduation - e.cumulativeGraduation) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeGraduation))
        - Math.min(...entries.map((e) => e.cumulativeGraduation));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.probationReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.graduated, p.failed, p.extended, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeGraduation, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseProbationCohortsPassed(
  cohorts: LicenseProbationCohort[],
  config: LicenseProbationCohortConfig = {},
): LicenseProbationCohortSummary {
  const summary = summarizeLicenseProbationCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-probation-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
