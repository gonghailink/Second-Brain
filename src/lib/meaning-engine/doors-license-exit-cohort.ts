// 意义引擎许可退出队列片 · 新功能(liudi-new-s4w142-1225)
//
// 定版口径:
// - 本片只定许可退出队列 license-exit-cohort 口径模型,不真收费、
//   不真退出处置、不真联系被许可方、不真追踪用户、不碰 D1、不部署。
//   金额/许可密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可关闭队列/撤回队列分工:关闭队列管进关闭流程后的关闭/撤回申请曲线;
//   撤回队列管进撤回流程后的撤回/保留曲线;本片管多批已进
//   退出流程许可按退出年龄(第几个观察期)对齐的退出曲线——逐期退出
//   率、逐期留驻率、累计退出率、首期退出率、何时累计退出过半、哪期
//   退出最强、末期仍未退出多少。留驻许可(退出申请撤销/挽留成功)单列分账不冒充退出;退出
//   后回流/重开不冲抵毛退出曲线,也不冒充从未退出;退出后新购/续期不进本
//   曲线。判定备齐≠已真退出≠已收费≠已送达,不产生权益、不消灭争议
//   事实本身,退出处置与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与退出成因类
//   exitReasonClass 都相同才可比,异类/异成因逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与成因只作标签不带价格,观察窗长不写死由成因
//   类标签区分。
// - 逐期登记 atRisk(期初仍在退出流程中)/exited(该期退出)/
//   stayed(该期留驻许可(退出申请撤销/挽留成功)):恒 exited+stayed<=atRisk;
//   首期 atRisk 不得超规模 size(进退出流程总数);其后 atRisk
//   不得超上期 atRisk-exited-stayed(在险链,已退出/已留驻者
//   不回流重复计数),超了逐期点名。累计退出+累计留驻不得超
//   size。逐期退出率=exited/atRisk、留驻率=stayed/atRisk,
//   atRisk 为零恒 null 不垫。声明逐期退出率与重算对版,不对版
//   逐期点名。
// - 累计退出率=累计 exited/size、累计留驻率=累计 stayed/size
//   (首次退出事件口径,非连乘);仍未退出=末完整期
//   atRisk-exited-stayed 如实报,不冒充退出也不冒充留驻。
//   censored 期率与累计恒 null。完整期前缀:period 从 0 连续不
//   跳期,一旦某期未走完(censored,观察期未关),其后不得再报
//   complete。
// - 首期退出率=第 0 期退出率单列;过半年龄=首个完整期累计退出
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强
//   退出期=完整期退出率最大者,并列取最早并点名并列数;无完整
//   期或退出率全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列 atRisk/exited/stayed
//   合计再算率,不简单平均;合并累计退出与累计留驻率=截至该年龄
//   完整队列累计合计/该年龄参与队列规模合计;该年龄无完整队列或
//   atRisk 合计为零合并逐期率恒 null,参与队列数与合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   双对齐的队列,未完整/异类/异成因逐件点名排除;累计退出率
//   高者靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期退出率下限、末完整期累计退出率下限与累计留驻率
//   上限配置注入,未注入恒 null 不垫判定,跌破/超限逐期点名,
//   不凑线。
// - 声明合并累计退出/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。

export interface LicenseExitCohortPeriod {
  period: number;
  atRisk: number;
  exited: number;
  stayed: number;
  complete: boolean;
  claimedExitRate?: number | null;
}

export interface LicenseExitCohort {
  cohortId: string;
  licenseKind: string;
  exitReasonClass: string;
  size: number;
  periods: LicenseExitCohortPeriod[];
}

export interface LicenseExitCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodExitRate?: number;
  minFinalCumulativeExit?: number;
  maxFinalCumulativeStayed?: number;
  compareAge?: number;
  claimedMergedCumulativeExit?: number | null;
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

export interface LicenseExitCohortPeriodView {
  period: number;
  atRisk: number;
  exited: number;
  stayed: number;
  stillPending: number;
  complete: boolean;
  exitRate: number | null;
  stayedRate: number | null;
  cumulativeExit: number | null;
  cumulativeStayed: number | null;
}

export interface LicenseExitCohortView {
  cohortId: string;
  licenseKind: string;
  exitReasonClass: string;
  size: number;
  periods: LicenseExitCohortPeriodView[];
  completePeriods: number;
  firstExitRate: number | null;
  halfExitAge: number | null;
  halfExitCensored: boolean;
  strongestExitPeriod: number | null;
  strongestExitTies: number;
  finalCumulativeExit: number | null;
  finalCumulativeStayed: number | null;
  stillPending: number | null;
}

export interface LicenseExitCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseExitCohortView[];
  merged: {
    period: number; atRisk: number; exited: number;
    stayed: number; cohorts: number;
    exitRate: number | null; stayedRate: number | null;
    cumulativeExit: number | null;
    cumulativeStayed: number | null;
  }[];
  mergedCumulativeExit: number | null;
  ranking: { cohortId: string; cumulativeExit: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseExitCohorts(
  cohorts: LicenseExitCohort[],
  config: LicenseExitCohortConfig = {},
): LicenseExitCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.exitReasonClass) {
      throw new Error("cohortId/licenseKind/exitReasonClass required");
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

  const views: LicenseExitCohortView[] = cohorts.map((c) => {
    let cumWithdrawn = 0;
    let cumStayed = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseExitCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["exited", p.exited], ["stayed", p.stayed]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.exited + p.stayed > p.atRisk) {
        problems.push(`${c.cohortId}:exits-exceed-at-risk@${idx}`);
      }
      const stillPending = p.atRisk - p.exited - p.stayed;
      prevRemaining = stillPending;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const exitRate = p.complete && p.atRisk > 0 ? p.exited / p.atRisk : null;
      const stayedRate = p.complete && p.atRisk > 0 ? p.stayed / p.atRisk : null;
      if (p.claimedExitRate !== undefined && p.claimedExitRate !== null) {
        if (exitRate === null || Math.abs(p.claimedExitRate - exitRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-exit-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodExitRate !== undefined && exitRate !== null
        && exitRate < config.minPeriodExitRate - EPS) {
        problems.push(`${c.cohortId}:period-exit-rate-below-floor@${idx}`);
      }
      let cumulativeExit: number | null = null;
      let cumulativeStayed: number | null = null;
      if (p.complete) {
        cumWithdrawn += p.exited;
        cumStayed += p.stayed;
        if (cumWithdrawn + cumStayed > c.size) {
          problems.push(`${c.cohortId}:cumulative-exits-exceed-size@${idx}`);
        }
        cumulativeExit = cumWithdrawn / c.size;
        cumulativeStayed = cumStayed / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, exited: p.exited,
        stayed: p.stayed, stillPending,
        complete: p.complete, exitRate, stayedRate,
        cumulativeExit, cumulativeStayed,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstExitRate = periods[0]?.exitRate ?? null;
    let halfExitAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeExit !== null && p.cumulativeExit >= 0.5 - EPS) { halfExitAge = p.period; break; }
    }
    let strongestExitPeriod: number | null = null;
    let strongestExitTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.exitRate === null) continue;
      if (p.exitRate > strongestRate + EPS) { strongestRate = p.exitRate; strongestExitPeriod = p.period; strongestExitTies = 1; }
      else if (Math.abs(p.exitRate - strongestRate) <= EPS) strongestExitTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeExit = lastComplete?.cumulativeExit ?? null;
    const finalCumulativeStayed = lastComplete?.cumulativeStayed ?? null;
    const stillPending = lastComplete ? lastComplete.stillPending : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeExit !== undefined && finalCumulativeExit !== null
      && finalCumulativeExit < config.minFinalCumulativeExit - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-exit-below-floor`);
    }
    if (config.maxFinalCumulativeStayed !== undefined && finalCumulativeStayed !== null
      && finalCumulativeStayed > config.maxFinalCumulativeStayed + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-stayed-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      exitReasonClass: c.exitReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstExitRate,
      halfExitAge, halfExitCensored: halfExitAge === null,
      strongestExitPeriod, strongestExitTies,
      finalCumulativeExit, finalCumulativeStayed, stillPending,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.exitReasonClass === base.exitReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseExitCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, exited = 0, stayed = 0, count = 0;
    let cumWithdrawnTotal = 0, cumStayedTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; exited += p.exited;
        stayed += p.stayed; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumWithdrawnTotal += q.exited;
            cumStayedTotal += q.stayed;
          }
        }
      }
    }
    const exitRate = count > 0 && atRisk > 0 ? exited / atRisk : null;
    const stayedRate = count > 0 && atRisk > 0 ? stayed / atRisk : null;
    const cumulativeExit = count > 0 && sizeTotal > 0 ? cumWithdrawnTotal / sizeTotal : null;
    const cumulativeStayed = count > 0 && sizeTotal > 0 ? cumStayedTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, exited, stayed, cohorts: count,
      exitRate, stayedRate, cumulativeExit, cumulativeStayed,
    });
  }
  const mergedCumulativeExit = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeExit !== null)?.cumulativeExit ?? null
    : null;
  if (config.claimedMergedCumulativeExit !== undefined
    && config.claimedMergedCumulativeExit !== null) {
    if (mergedCumulativeExit === null
      || Math.abs(config.claimedMergedCumulativeExit - mergedCumulativeExit) > EPS) {
      problems.push("claimed-merged-cumulative-exit-mismatch");
    }
  }

  const ranking: LicenseExitCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeExit: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.exitReasonClass !== base.exitReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeExit === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeExit: p.cumulativeExit });
    }
    entries.sort((a, b) => b.cumulativeExit - a.cumulativeExit);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeExit - e.cumulativeExit) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeExit))
        - Math.min(...entries.map((e) => e.cumulativeExit));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.exitReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.exited, p.stayed, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeExit, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseExitCohortsPassed(
  cohorts: LicenseExitCohort[],
  config: LicenseExitCohortConfig = {},
): LicenseExitCohortSummary {
  const summary = summarizeLicenseExitCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-exit-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
