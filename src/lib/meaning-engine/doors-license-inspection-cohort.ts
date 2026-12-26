// 意义引擎许可检查队列片 · 新功能(liudi-new-s4w159-1225)
//
// 定版口径:
// - 本片只定许可检查队列 license-inspection-cohort 口径模型,不真
//   收费、不真检查/合格/不合格处置、不真联系被许可方、不碰 D1、
//   不部署。金额/许可密钥原文不出现不计算,price=null。默认关。
// - 与审计队列/监测队列分工:审计管账目证据结案,监测管持续盯守
//   解除;本片管多批已进入现场/技术检查(附检查标准与缺陷整改
//   条件)的许可按检查年龄对齐的合格曲线——逐期合格率、不合格
//   率、累计合格率、首期合格率、过半年龄、最强合格期、末期仍
//   在检查多少。不合格单列不冒充合格;合格后再次被检查不冲抵
//   毛合格曲线;检查期内无缺陷不冒充无条件许可。未整改缺陷
//   defectsOpen 单列:仍在检查、不算合格也不算不合格,恒
//   defectsOpen<=仍在检查,累计未整改率超上限注入才判定(防挂着
//   未整改缺陷冒充已合格)。判定备齐≠已真检查/合格≠已收费≠
//   已送达,不产生权益。
// - 队列身份双对齐:许可类 licenseKind 与检查成因类
//   inspectionReasonClass 都相同才可比,异类/异成因 incomparable
//   排除,合并混口径 mixed-cohorts 点名。标签不带价格,检查长
//   不写死。
// - 逐期 atRisk/conformed/nonconforming 在险链:出口不超 atRisk、
//   首期不超规模、其后不超上期剩余(回流点名)、累计出口超规模
//   点名;逐期率 atRisk 零恒 null,声明合格率重算对版。累计率=
//   累计除规模(非连乘),仍在检查单列;censored 前缀率与累计恒
//   null、其后 complete 恒挡;过半未过半 censored null 不外推,
//   最强期并列取最早点名并列数。
// - 合并按年龄加权;同年龄比较累计合格高靠前、并列同名次、极差
//   对版,未完整/异类排除。样本/成熟门未配置不下结论;下限/上限
//   未注入不垫判定。声明合并累计/指纹(FNV-1a 明标不冒充签名)
//   重算全等,空批恒不通过,原文标识/金额/密钥恒挡。默认关
//   fail-closed,关着判定照常、passed 恒 false、断言抛。
export interface LicenseInspectionCohortPeriod {
  period: number;
  atRisk: number;
  conformed: number;
  nonconforming: number;
  defectsOpen?: number;
  complete: boolean;
  claimedConformanceRate?: number | null;
}

export interface LicenseInspectionCohort {
  cohortId: string;
  licenseKind: string;
  inspectionReasonClass: string;
  size: number;
  periods: LicenseInspectionCohortPeriod[];
}

export interface LicenseInspectionCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodConformanceRate?: number;
  minFinalCumulativeConformance?: number;
  maxFinalCumulativeNonconforming?: number;
  maxFinalCumulativeDefectsOpen?: number;
  compareAge?: number;
  claimedMergedCumulativeConformance?: number | null;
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

export interface LicenseInspectionCohortPeriodView {
  period: number;
  atRisk: number;
  conformed: number;
  nonconforming: number;
  defectsOpen: number;
  stillUnderInspection: number;
  complete: boolean;
  conformanceRate: number | null;
  nonconformingRate: number | null;
  defectsOpenRate: number | null;
  cumulativeConformance: number | null;
  cumulativeNonconforming: number | null;
  cumulativeDefectsOpen: number | null;
}

export interface LicenseInspectionCohortView {
  cohortId: string;
  licenseKind: string;
  inspectionReasonClass: string;
  size: number;
  periods: LicenseInspectionCohortPeriodView[];
  completePeriods: number;
  firstConformanceRate: number | null;
  halfConformanceAge: number | null;
  halfConformanceCensored: boolean;
  strongestConformancePeriod: number | null;
  strongestConformanceTies: number;
  finalCumulativeConformance: number | null;
  finalCumulativeNonconforming: number | null;
  finalCumulativeDefectsOpen: number | null;
  stillUnderInspection: number | null;
}

export interface LicenseInspectionCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseInspectionCohortView[];
  merged: {
    period: number; atRisk: number; conformed: number;
    nonconforming: number; defectsOpen: number; cohorts: number;
    conformanceRate: number | null; nonconformingRate: number | null;
    defectsOpenRate: number | null;
    cumulativeConformance: number | null;
    cumulativeNonconforming: number | null;
    cumulativeDefectsOpen: number | null;
  }[];
  mergedCumulativeConformance: number | null;
  ranking: { cohortId: string; cumulativeConformance: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseInspectionCohorts(
  cohorts: LicenseInspectionCohort[],
  config: LicenseInspectionCohortConfig = {},
): LicenseInspectionCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.inspectionReasonClass) {
      throw new Error("cohortId/licenseKind/inspectionReasonClass required");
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

  const views: LicenseInspectionCohortView[] = cohorts.map((c) => {
    let cumConformed = 0;
    let cumNonconforming = 0;
    let cumDefectsOpen = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseInspectionCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["conformed", p.conformed], ["nonconforming", p.nonconforming]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.conformed + p.nonconforming > p.atRisk) {
        problems.push(`${c.cohortId}:inspection-exits-exceed-at-risk@${idx}`);
      }
      const stillUnderInspection = p.atRisk - p.conformed - p.nonconforming;
      const defectsOpen = p.defectsOpen ?? 0;
      if (!Number.isInteger(defectsOpen) || defectsOpen < 0) throw new Error(`bad defectsOpen for ${c.cohortId}@${idx}`);
      if (defectsOpen > stillUnderInspection) problems.push(`${c.cohortId}:defects-open-exceed-still-under-inspection@${idx}`);
      prevRemaining = stillUnderInspection;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const conformanceRate = p.complete && p.atRisk > 0 ? p.conformed / p.atRisk : null;
      const nonconformingRate = p.complete && p.atRisk > 0 ? p.nonconforming / p.atRisk : null;
      const defectsOpenRate = p.complete && p.atRisk > 0 ? defectsOpen / p.atRisk : null;
      if (p.claimedConformanceRate !== undefined && p.claimedConformanceRate !== null) {
        if (conformanceRate === null || Math.abs(p.claimedConformanceRate - conformanceRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-conformance-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodConformanceRate !== undefined && conformanceRate !== null
        && conformanceRate < config.minPeriodConformanceRate - EPS) {
        problems.push(`${c.cohortId}:period-conformance-rate-below-floor@${idx}`);
      }
      let cumulativeConformance: number | null = null;
      let cumulativeNonconforming: number | null = null;
      let cumulativeDefectsOpen: number | null = null;
      if (p.complete) {
        cumConformed += p.conformed;
        cumNonconforming += p.nonconforming;
        cumDefectsOpen += defectsOpen;
        if (cumConformed + cumNonconforming > c.size) {
          problems.push(`${c.cohortId}:cumulative-inspection-exits-exceed-size@${idx}`);
        }
        cumulativeConformance = cumConformed / c.size;
        cumulativeNonconforming = cumNonconforming / c.size;
        cumulativeDefectsOpen = cumDefectsOpen / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, conformed: p.conformed,
        nonconforming: p.nonconforming, defectsOpen, stillUnderInspection,
        complete: p.complete, conformanceRate, nonconformingRate, defectsOpenRate,
        cumulativeConformance, cumulativeNonconforming, cumulativeDefectsOpen,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstConformanceRate = periods[0]?.conformanceRate ?? null;
    let halfConformanceAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeConformance !== null && p.cumulativeConformance >= 0.5 - EPS) { halfConformanceAge = p.period; break; }
    }
    let strongestConformancePeriod: number | null = null;
    let strongestConformanceTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.conformanceRate === null) continue;
      if (p.conformanceRate > strongestRate + EPS) { strongestRate = p.conformanceRate; strongestConformancePeriod = p.period; strongestConformanceTies = 1; }
      else if (Math.abs(p.conformanceRate - strongestRate) <= EPS) strongestConformanceTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeConformance = lastComplete?.cumulativeConformance ?? null;
    const finalCumulativeNonconforming = lastComplete?.cumulativeNonconforming ?? null;
    const finalCumulativeDefectsOpen = lastComplete?.cumulativeDefectsOpen ?? null;
    const stillUnderInspection = lastComplete ? lastComplete.stillUnderInspection : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeConformance !== undefined && finalCumulativeConformance !== null
      && finalCumulativeConformance < config.minFinalCumulativeConformance - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-conformance-below-floor`);
    }
    if (config.maxFinalCumulativeNonconforming !== undefined && finalCumulativeNonconforming !== null
      && finalCumulativeNonconforming > config.maxFinalCumulativeNonconforming + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-inspection-nonconforming-above-ceiling`);
    }
    if (config.maxFinalCumulativeDefectsOpen !== undefined && finalCumulativeDefectsOpen !== null
      && finalCumulativeDefectsOpen > config.maxFinalCumulativeDefectsOpen + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-defects-open-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      inspectionReasonClass: c.inspectionReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstConformanceRate,
      halfConformanceAge, halfConformanceCensored: halfConformanceAge === null,
      strongestConformancePeriod, strongestConformanceTies,
      finalCumulativeConformance, finalCumulativeNonconforming, finalCumulativeDefectsOpen, stillUnderInspection,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.inspectionReasonClass === base.inspectionReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseInspectionCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, conformed = 0, nonconforming = 0, defectsOpen = 0, count = 0;
    let cumConformedTotal = 0, cumNonconformingTotal = 0, cumDefectsOpenTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; conformed += p.conformed;
        nonconforming += p.nonconforming; defectsOpen += p.defectsOpen; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumConformedTotal += q.conformed;
            cumNonconformingTotal += q.nonconforming;
            cumDefectsOpenTotal += q.defectsOpen;
          }
        }
      }
    }
    const conformanceRate = count > 0 && atRisk > 0 ? conformed / atRisk : null;
    const nonconformingRate = count > 0 && atRisk > 0 ? nonconforming / atRisk : null;
    const defectsOpenRate = count > 0 && atRisk > 0 ? defectsOpen / atRisk : null;
    const cumulativeConformance = count > 0 && sizeTotal > 0 ? cumConformedTotal / sizeTotal : null;
    const cumulativeNonconforming = count > 0 && sizeTotal > 0 ? cumNonconformingTotal / sizeTotal : null;
    const cumulativeDefectsOpen = count > 0 && sizeTotal > 0 ? cumDefectsOpenTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, conformed, nonconforming, defectsOpen, cohorts: count,
      conformanceRate, nonconformingRate, defectsOpenRate, cumulativeConformance, cumulativeNonconforming, cumulativeDefectsOpen,
    });
  }
  const mergedCumulativeConformance = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeConformance !== null)?.cumulativeConformance ?? null
    : null;
  if (config.claimedMergedCumulativeConformance !== undefined
    && config.claimedMergedCumulativeConformance !== null) {
    if (mergedCumulativeConformance === null
      || Math.abs(config.claimedMergedCumulativeConformance - mergedCumulativeConformance) > EPS) {
      problems.push("claimed-merged-cumulative-conformance-mismatch");
    }
  }

  const ranking: LicenseInspectionCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeConformance: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.inspectionReasonClass !== base.inspectionReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeConformance === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeConformance: p.cumulativeConformance });
    }
    entries.sort((a, b) => b.cumulativeConformance - a.cumulativeConformance);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeConformance - e.cumulativeConformance) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeConformance))
        - Math.min(...entries.map((e) => e.cumulativeConformance));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.inspectionReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.conformed, p.nonconforming, p.defectsOpen, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeConformance, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseInspectionCohortsPassed(
  cohorts: LicenseInspectionCohort[],
  config: LicenseInspectionCohortConfig = {},
): LicenseInspectionCohortSummary {
  const summary = summarizeLicenseInspectionCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-inspection-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
