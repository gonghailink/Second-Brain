// 意义引擎许可保留队列片 · 新功能(liudi-new-s4w141-1225)
//
// 定版口径:
// - 本片只定许可保留队列 license-retention-cohort 口径模型,不真收费、
//   不真续期/保留处置、不真联系被许可方、不真追踪用户、不碰 D1、不部署。
//   金额/许可密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可撤回队列/关闭队列分工:撤回队列管进撤回流程后的撤回曲线;
//   关闭队列管进关闭流程后的关闭曲线;本片管多批许可按保留年龄
//   (第几个观察期)对齐的保留确认曲线——逐期保留确认率、逐期退出率、
//   累计保留率、首期保留率、何时累计保留过半、哪期保留最强、末期
//   仍待确认多少。退出(失效/撤回/关闭)单列分账不冒充保留;保留后
//   再退出不冲抵毛保留曲线,也不冒充从未保留;新购许可不进本队列
//   分母。判定备齐≠已真保留≠已收费≠已送达,不产生权益,续期处置
//   与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与保留成因类
//   retentionReasonClass 都相同才可比,异类/异成因逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与成因只作标签不带价格,观察窗长不写死由成因
//   类标签区分。
// - 逐期登记 atRisk(期初仍待保留确认)/retainedConfirmed(该期
//   保留确认)/exited(该期退出):恒 retainedConfirmed+exited<=atRisk;
//   首期 atRisk 不得超规模 size(队列许可总数);其后 atRisk 不得超
//   上期 atRisk-retainedConfirmed-exited(在险链,已确认/已退出者
//   不回流重复计数),超了逐期点名。累计保留+累计退出不得超 size。
//   逐期保留率=retainedConfirmed/atRisk、退出率=exited/atRisk,
//   atRisk 为零恒 null 不垫。声明逐期保留率与重算对版,不对版逐期点名。
// - 累计保留率=累计 retainedConfirmed/size、累计退出率=累计
//   exited/size(首次保留确认事件口径,非连乘);仍待确认=末完整期
//   atRisk-retainedConfirmed-exited 如实报,不冒充保留也不冒充退出。
//   censored 期率与累计恒 null。完整期前缀:period 从 0 连续不
//   跳期,一旦某期未走完(censored,观察期未关),其后不得再报 complete。
// - 首期保留率=第 0 期保留率单列;过半年龄=首个完整期累计保留
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强
//   保留期=完整期保留率最大者,并列取最早并点名并列数;无完整
//   期或保留率全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列 atRisk/retainedConfirmed/
//   exited 合计再算率,不简单平均;合并累计保留与累计退出率=截至
//   该年龄完整队列累计合计/该年龄参与队列规模合计;该年龄无完整
//   队列或 atRisk 合计为零合并逐期率恒 null,参与队列数与合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   双对齐的队列,未完整/异类/异成因逐件点名排除;累计保留率
//   高者靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期保留率下限、末完整期累计保留率下限与累计退出率
//   上限配置注入,未注入恒 null 不垫判定,跌破/超限逐期点名,不凑线。
// - 声明合并累计保留/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。

export interface LicenseRetentionCohortPeriod {
  period: number;
  atRisk: number;
  retainedConfirmed: number;
  exited: number;
  complete: boolean;
  claimedRetentionRate?: number | null;
}

export interface LicenseRetentionCohort {
  cohortId: string;
  licenseKind: string;
  retentionReasonClass: string;
  size: number;
  periods: LicenseRetentionCohortPeriod[];
}

export interface LicenseRetentionCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodRetentionRate?: number;
  minFinalCumulativeRetention?: number;
  maxFinalCumulativeExited?: number;
  compareAge?: number;
  claimedMergedCumulativeRetention?: number | null;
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

export interface LicenseRetentionCohortPeriodView {
  period: number;
  atRisk: number;
  retainedConfirmed: number;
  exited: number;
  stillPending: number;
  complete: boolean;
  retentionRate: number | null;
  exitedRate: number | null;
  cumulativeRetention: number | null;
  cumulativeExited: number | null;
}

export interface LicenseRetentionCohortView {
  cohortId: string;
  licenseKind: string;
  retentionReasonClass: string;
  size: number;
  periods: LicenseRetentionCohortPeriodView[];
  completePeriods: number;
  firstRetentionRate: number | null;
  halfRetentionAge: number | null;
  halfRetentionCensored: boolean;
  strongestRetentionPeriod: number | null;
  strongestRetentionTies: number;
  finalCumulativeRetention: number | null;
  finalCumulativeExited: number | null;
  stillPending: number | null;
}

export interface LicenseRetentionCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseRetentionCohortView[];
  merged: {
    period: number; atRisk: number; retainedConfirmed: number;
    exited: number; cohorts: number;
    retentionRate: number | null; exitedRate: number | null;
    cumulativeRetention: number | null;
    cumulativeExited: number | null;
  }[];
  mergedCumulativeRetention: number | null;
  ranking: { cohortId: string; cumulativeRetention: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseRetentionCohorts(
  cohorts: LicenseRetentionCohort[],
  config: LicenseRetentionCohortConfig = {},
): LicenseRetentionCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.retentionReasonClass) {
      throw new Error("cohortId/licenseKind/retentionReasonClass required");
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

  const views: LicenseRetentionCohortView[] = cohorts.map((c) => {
    let cumRetainedConfirmed = 0;
    let cumExited = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseRetentionCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["retainedConfirmed", p.retainedConfirmed], ["exited", p.exited]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.retainedConfirmed + p.exited > p.atRisk) {
        problems.push(`${c.cohortId}:exits-exceed-at-risk@${idx}`);
      }
      const stillPending = p.atRisk - p.retainedConfirmed - p.exited;
      prevRemaining = stillPending;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const retentionRate = p.complete && p.atRisk > 0 ? p.retainedConfirmed / p.atRisk : null;
      const exitedRate = p.complete && p.atRisk > 0 ? p.exited / p.atRisk : null;
      if (p.claimedRetentionRate !== undefined && p.claimedRetentionRate !== null) {
        if (retentionRate === null || Math.abs(p.claimedRetentionRate - retentionRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-retention-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodRetentionRate !== undefined && retentionRate !== null
        && retentionRate < config.minPeriodRetentionRate - EPS) {
        problems.push(`${c.cohortId}:period-retention-rate-below-floor@${idx}`);
      }
      let cumulativeRetention: number | null = null;
      let cumulativeExited: number | null = null;
      if (p.complete) {
        cumRetainedConfirmed += p.retainedConfirmed;
        cumExited += p.exited;
        if (cumRetainedConfirmed + cumExited > c.size) {
          problems.push(`${c.cohortId}:cumulative-exits-exceed-size@${idx}`);
        }
        cumulativeRetention = cumRetainedConfirmed / c.size;
        cumulativeExited = cumExited / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, retainedConfirmed: p.retainedConfirmed,
        exited: p.exited, stillPending,
        complete: p.complete, retentionRate, exitedRate,
        cumulativeRetention, cumulativeExited,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstRetentionRate = periods[0]?.retentionRate ?? null;
    let halfRetentionAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeRetention !== null && p.cumulativeRetention >= 0.5 - EPS) { halfRetentionAge = p.period; break; }
    }
    let strongestRetentionPeriod: number | null = null;
    let strongestRetentionTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.retentionRate === null) continue;
      if (p.retentionRate > strongestRate + EPS) { strongestRate = p.retentionRate; strongestRetentionPeriod = p.period; strongestRetentionTies = 1; }
      else if (Math.abs(p.retentionRate - strongestRate) <= EPS) strongestRetentionTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeRetention = lastComplete?.cumulativeRetention ?? null;
    const finalCumulativeExited = lastComplete?.cumulativeExited ?? null;
    const stillPending = lastComplete ? lastComplete.stillPending : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeRetention !== undefined && finalCumulativeRetention !== null
      && finalCumulativeRetention < config.minFinalCumulativeRetention - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-retention-below-floor`);
    }
    if (config.maxFinalCumulativeExited !== undefined && finalCumulativeExited !== null
      && finalCumulativeExited > config.maxFinalCumulativeExited + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-exited-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      retentionReasonClass: c.retentionReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstRetentionRate,
      halfRetentionAge, halfRetentionCensored: halfRetentionAge === null,
      strongestRetentionPeriod, strongestRetentionTies,
      finalCumulativeRetention, finalCumulativeExited, stillPending,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.retentionReasonClass === base.retentionReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseRetentionCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, retainedConfirmed = 0, exited = 0, count = 0;
    let cumRetainedConfirmedTotal = 0, cumExitedTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; retainedConfirmed += p.retainedConfirmed;
        exited += p.exited; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumRetainedConfirmedTotal += q.retainedConfirmed;
            cumExitedTotal += q.exited;
          }
        }
      }
    }
    const retentionRate = count > 0 && atRisk > 0 ? retainedConfirmed / atRisk : null;
    const exitedRate = count > 0 && atRisk > 0 ? exited / atRisk : null;
    const cumulativeRetention = count > 0 && sizeTotal > 0 ? cumRetainedConfirmedTotal / sizeTotal : null;
    const cumulativeExited = count > 0 && sizeTotal > 0 ? cumExitedTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, retainedConfirmed, exited, cohorts: count,
      retentionRate, exitedRate, cumulativeRetention, cumulativeExited,
    });
  }
  const mergedCumulativeRetention = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeRetention !== null)?.cumulativeRetention ?? null
    : null;
  if (config.claimedMergedCumulativeRetention !== undefined
    && config.claimedMergedCumulativeRetention !== null) {
    if (mergedCumulativeRetention === null
      || Math.abs(config.claimedMergedCumulativeRetention - mergedCumulativeRetention) > EPS) {
      problems.push("claimed-merged-cumulative-retention-mismatch");
    }
  }

  const ranking: LicenseRetentionCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeRetention: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.retentionReasonClass !== base.retentionReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeRetention === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeRetention: p.cumulativeRetention });
    }
    entries.sort((a, b) => b.cumulativeRetention - a.cumulativeRetention);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeRetention - e.cumulativeRetention) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeRetention))
        - Math.min(...entries.map((e) => e.cumulativeRetention));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.retentionReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.retainedConfirmed, p.exited, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeRetention, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseRetentionCohortsPassed(
  cohorts: LicenseRetentionCohort[],
  config: LicenseRetentionCohortConfig = {},
): LicenseRetentionCohortSummary {
  const summary = summarizeLicenseRetentionCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-retention-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
