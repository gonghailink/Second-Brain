// 意义引擎许可恢复队列片 · 新功能(liudi-new-s4w132-1225)
//
// 定版口径:
// - 本片只定许可恢复队列 license-reinstatement-cohort 口径模型,不真
//   收费、不真恢复任何许可、不真追踪被许可方、不碰 D1、不部署。
//   金额/许可密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可失效队列/宽限队列/恢复单片分工:失效队列管首次失效曲线;
//   宽限队列管宽限内治愈/失效;恢复单片管单份许可恢复本身;本片管
//   多批已失效许可按失效后年龄(第几个恢复期)对齐的恢复曲线——逐期
//   恢复率、逐期核销(永久关闭不再恢复)率、累计恢复率、累计核销率、
//   首期恢复率、何时累计恢复过半、哪期恢复最强、末期仍失效多少。
//   新购不进本曲线,恢复不抹掉曾失效的事实,恢复后再失效不重复进
//   首次恢复分子。判定备齐≠已真恢复≠已收费≠已送达,不产生权益。
// - 队列身份双对齐:许可类 licenseKind 与失效成因类 lapseReasonClass
//   都相同才可比,异类/异成因逐件点名 incomparable 排除,合并混
//   口径 mixed-cohorts 点名不冒充同口径结论。类与成因只作标签不带
//   价格,恢复窗天数不写死由成因类标签区分。
// - 逐期登记 atRisk(期初仍失效待恢复)/reinstated(该期恢复)/
//   writtenOff(该期核销永久关闭):恒 reinstated+writtenOff<=atRisk;
//   首期 atRisk 不得超规模 size(已失效总数);其后 atRisk 不得超上期
//   atRisk-reinstated-writtenOff(在险链,恢复/核销者不回流重复计数),
//   超了逐期点名。累计 reinstated+writtenOff 不得超 size。逐期恢复
//   率=reinstated/atRisk、核销率=writtenOff/atRisk,atRisk 为零恒
//   null 不垫。声明逐期恢复率与重算对版,不对版逐期点名。
// - 累计恢复率=累计 reinstated/size、累计核销率=累计 writtenOff/size
//   (首次失效事件口径,非连乘);仍失效=末完整期 atRisk-reinstated-
//   writtenOff 如实报,不冒充恢复也不冒充核销。censored 期率与累计
//   恒 null。完整期前缀:period 从 0 连续不跳期,一旦某期未走完
//   (censored,恢复期未关),其后不得再报 complete。
// - 首期恢复率=第 0 期恢复率单列;过半年龄=首个完整期累计恢复
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强恢复
//   期=完整期恢复率最大者,并列取最早并点名并列数;无完整期或恢复
//   率全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列 atRisk/reinstated/writtenOff
//   合计再算率,不简单平均;合并累计恢复/核销率=截至该年龄完整队列
//   累计合计/该年龄参与队列规模合计;该年龄无完整队列或 atRisk 合计
//   为零合并逐期率恒 null,参与队列数与合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且双
//   对齐的队列,未完整/异类/异成因逐件点名排除;累计核销率低者靠
//   前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期核销率上限与末完整期累计核销率上限配置注入,未注入
//   恒 null 不垫判定,超限逐期点名,不四舍五入凑线。
// - 声明合并累计核销/指纹重算全等,空批恒不通过。指纹 FNV-1a 轻
//   哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。

export interface LicenseReinstatementCohortPeriod {
  period: number;
  atRisk: number;
  reinstated: number;
  writtenOff: number;
  complete: boolean;
  claimedReinstatementRate?: number | null;
}

export interface LicenseReinstatementCohort {
  cohortId: string;
  licenseKind: string;
  lapseReasonClass: string;
  size: number;
  periods: LicenseReinstatementCohortPeriod[];
}

export interface LicenseReinstatementCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodWriteOffRate?: number;
  maxFinalCumulativeWriteOff?: number;
  compareAge?: number;
  claimedMergedCumulativeWriteOff?: number | null;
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

export interface LicenseReinstatementCohortPeriodView {
  period: number;
  atRisk: number;
  reinstated: number;
  writtenOff: number;
  stillWrittenOff: number;
  complete: boolean;
  reinstatementRate: number | null;
  writeOffRate: number | null;
  cumulativeReinstatement: number | null;
  cumulativeWriteOff: number | null;
}

export interface LicenseReinstatementCohortView {
  cohortId: string;
  licenseKind: string;
  lapseReasonClass: string;
  size: number;
  periods: LicenseReinstatementCohortPeriodView[];
  completePeriods: number;
  firstReinstatementRate: number | null;
  halfReinstatementAge: number | null;
  halfReinstatementCensored: boolean;
  strongestReinstatementPeriod: number | null;
  strongestReinstatementTies: number;
  finalCumulativeReinstatement: number | null;
  finalCumulativeWriteOff: number | null;
  stillWrittenOff: number | null;
}

export interface LicenseReinstatementCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseReinstatementCohortView[];
  merged: {
    period: number; atRisk: number; reinstated: number; writtenOff: number;
    cohorts: number; reinstatementRate: number | null; writeOffRate: number | null;
    cumulativeReinstatement: number | null; cumulativeWriteOff: number | null;
  }[];
  mergedCumulativeWriteOff: number | null;
  ranking: { cohortId: string; cumulativeWriteOff: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseReinstatementCohorts(
  cohorts: LicenseReinstatementCohort[],
  config: LicenseReinstatementCohortConfig = {},
): LicenseReinstatementCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.lapseReasonClass) {
      throw new Error("cohortId/licenseKind/lapseReasonClass required");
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

  const views: LicenseReinstatementCohortView[] = cohorts.map((c) => {
    let cumReinstated = 0;
    let cumWrittenOff = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseReinstatementCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["reinstated", p.reinstated], ["writtenOff", p.writtenOff]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.reinstated + p.writtenOff > p.atRisk) {
        problems.push(`${c.cohortId}:exits-exceed-at-risk@${idx}`);
      }
      const stillWrittenOff = p.atRisk - p.reinstated - p.writtenOff;
      prevRemaining = stillWrittenOff;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const reinstatementRate = p.complete && p.atRisk > 0 ? p.reinstated / p.atRisk : null;
      const writeOffRate = p.complete && p.atRisk > 0 ? p.writtenOff / p.atRisk : null;
      if (p.claimedReinstatementRate !== undefined && p.claimedReinstatementRate !== null) {
        if (reinstatementRate === null || Math.abs(p.claimedReinstatementRate - reinstatementRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-reinstatement-rate-mismatch@${idx}`);
        }
      }
      if (config.maxPeriodWriteOffRate !== undefined && writeOffRate !== null
        && writeOffRate > config.maxPeriodWriteOffRate + EPS) {
        problems.push(`${c.cohortId}:period-writeOff-rate-above-cap@${idx}`);
      }
      let cumulativeReinstatement: number | null = null;
      let cumulativeWriteOff: number | null = null;
      if (p.complete) {
        cumReinstated += p.reinstated;
        cumWrittenOff += p.writtenOff;
        if (cumReinstated + cumWrittenOff > c.size) {
          problems.push(`${c.cohortId}:cumulative-exits-exceed-size@${idx}`);
        }
        cumulativeReinstatement = cumReinstated / c.size;
        cumulativeWriteOff = cumWrittenOff / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, reinstated: p.reinstated,
        writtenOff: p.writtenOff, stillWrittenOff, complete: p.complete,
        reinstatementRate, writeOffRate, cumulativeReinstatement, cumulativeWriteOff,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstReinstatementRate = periods[0]?.reinstatementRate ?? null;
    let halfReinstatementAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeReinstatement !== null && p.cumulativeReinstatement >= 0.5 - EPS) { halfReinstatementAge = p.period; break; }
    }
    let strongestReinstatementPeriod: number | null = null;
    let strongestReinstatementTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.reinstatementRate === null) continue;
      if (p.reinstatementRate > strongestRate + EPS) { strongestRate = p.reinstatementRate; strongestReinstatementPeriod = p.period; strongestReinstatementTies = 1; }
      else if (Math.abs(p.reinstatementRate - strongestRate) <= EPS) strongestReinstatementTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeReinstatement = lastComplete?.cumulativeReinstatement ?? null;
    const finalCumulativeWriteOff = lastComplete?.cumulativeWriteOff ?? null;
    const stillWrittenOff = lastComplete ? lastComplete.stillWrittenOff : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.maxFinalCumulativeWriteOff !== undefined && finalCumulativeWriteOff !== null
      && finalCumulativeWriteOff > config.maxFinalCumulativeWriteOff + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-writeOff-above-cap`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      lapseReasonClass: c.lapseReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstReinstatementRate,
      halfReinstatementAge, halfReinstatementCensored: halfReinstatementAge === null,
      strongestReinstatementPeriod, strongestReinstatementTies,
      finalCumulativeReinstatement, finalCumulativeWriteOff, stillWrittenOff,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.lapseReasonClass === base.lapseReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseReinstatementCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, reinstated = 0, writtenOff = 0, count = 0;
    let cumReinstatedTotal = 0, cumWrittenOffTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; reinstated += p.reinstated; writtenOff += p.writtenOff; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) { cumReinstatedTotal += q.reinstated; cumWrittenOffTotal += q.writtenOff; }
        }
      }
    }
    const reinstatementRate = count > 0 && atRisk > 0 ? reinstated / atRisk : null;
    const writeOffRate = count > 0 && atRisk > 0 ? writtenOff / atRisk : null;
    const cumulativeReinstatement = count > 0 && sizeTotal > 0 ? cumReinstatedTotal / sizeTotal : null;
    const cumulativeWriteOff = count > 0 && sizeTotal > 0 ? cumWrittenOffTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, reinstated, writtenOff, cohorts: count,
      reinstatementRate, writeOffRate, cumulativeReinstatement, cumulativeWriteOff,
    });
  }
  const mergedCumulativeWriteOff = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeWriteOff !== null)?.cumulativeWriteOff ?? null
    : null;
  if (config.claimedMergedCumulativeWriteOff !== undefined
    && config.claimedMergedCumulativeWriteOff !== null) {
    if (mergedCumulativeWriteOff === null
      || Math.abs(config.claimedMergedCumulativeWriteOff - mergedCumulativeWriteOff) > EPS) {
      problems.push("claimed-merged-cumulative-writeOff-mismatch");
    }
  }

  const ranking: LicenseReinstatementCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeWriteOff: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.lapseReasonClass !== base.lapseReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeWriteOff === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeWriteOff: p.cumulativeWriteOff });
    }
    entries.sort((a, b) => a.cumulativeWriteOff - b.cumulativeWriteOff);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeWriteOff - e.cumulativeWriteOff) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeWriteOff))
        - Math.min(...entries.map((e) => e.cumulativeWriteOff));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.lapseReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.reinstated, p.writtenOff, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeWriteOff, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseReinstatementCohortsPassed(
  cohorts: LicenseReinstatementCohort[],
  config: LicenseReinstatementCohortConfig = {},
): LicenseReinstatementCohortSummary {
  const summary = summarizeLicenseReinstatementCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-reinstatement-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
