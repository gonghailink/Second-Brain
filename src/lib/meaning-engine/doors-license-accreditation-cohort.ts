// 意义引擎许可认可队列片 · 新功能(liudi-new-s4w161-1225)
//
// 定版口径:
// - 本片只定许可认可队列 license-accreditation-cohort 口径模型,不真
//   收费、不真认可/获认可/拒认可处置、不真联系被许可方、不碰 D1、
//   不部署。金额/许可密钥原文不出现不计算,price=null。默认关。
// - 与认证队列/检查队列分工:认证管标准获证,检查管现场合格;本片管多批已进入认可
//   程序(附认可标准与整改要求)的许可按认可年龄对齐的获认可曲线——逐期获认可率、拒认可
//   率、累计获认可率、首期获认可率、过半年龄、最强获认可期、末期仍
//   在认可多少。拒认可单列不冒充获认可;获认可后再次申请不冲抵
//   毛获认可曲线;认可期内暂未拒认可不冒充无条件许可。未满足认可要求
//   requirementsOpen 单列:仍在认可、不算获认可也不算拒认可,恒
//   requirementsOpen<=仍在认可,累计未满足率超上限注入才判定(防挂着
//   未满足认可要求冒充已获认可)。判定备齐≠已真认可/获认可≠已收费≠
//   已送达,不产生权益。
// - 队列身份双对齐:许可类 licenseKind 与认可成因类
//   accreditationReasonClass 都相同才可比,异类/异成因 incomparable
//   排除,合并混口径 mixed-cohorts 点名。标签不带价格,认可长
//   不写死。
// - 逐期 atRisk/accredited/declined 在险链:出口不超 atRisk、
//   首期不超规模、其后不超上期剩余(回流点名)、累计出口超规模
//   点名;逐期率 atRisk 零恒 null,声明获认可率重算对版。累计率=
//   累计除规模(非连乘),仍在认可单列;censored 前缀率与累计恒
//   null、其后 complete 恒挡;过半未过半 censored null 不外推,
//   最强期并列取最早点名并列数。
// - 合并按年龄加权;同年龄比较累计获认可高靠前、并列同名次、极差
//   对版,未完整/异类排除。样本/成熟门未配置不下结论;下限/上限
//   未注入不垫判定。声明合并累计/指纹(FNV-1a 明标不冒充签名)
//   重算全等,空批恒不通过,原文标识/金额/密钥恒挡。默认关
//   fail-closed,关着判定照常、passed 恒 false、断言抛。
export interface LicenseAccreditationCohortPeriod {
  period: number;
  atRisk: number;
  accredited: number;
  declined: number;
  requirementsOpen?: number;
  complete: boolean;
  claimedAccreditationRate?: number | null;
}

export interface LicenseAccreditationCohort {
  cohortId: string;
  licenseKind: string;
  accreditationReasonClass: string;
  size: number;
  periods: LicenseAccreditationCohortPeriod[];
}

export interface LicenseAccreditationCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodAccreditationRate?: number;
  minFinalCumulativeAccreditation?: number;
  maxFinalCumulativeDeclined?: number;
  maxFinalCumulativeRequirementsOpen?: number;
  compareAge?: number;
  claimedMergedCumulativeAccreditation?: number | null;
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

export interface LicenseAccreditationCohortPeriodView {
  period: number;
  atRisk: number;
  accredited: number;
  declined: number;
  requirementsOpen: number;
  stillUnderAccreditation: number;
  complete: boolean;
  accreditationRate: number | null;
  declinedRate: number | null;
  requirementsOpenRate: number | null;
  cumulativeAccreditation: number | null;
  cumulativeDeclined: number | null;
  cumulativeRequirementsOpen: number | null;
}

export interface LicenseAccreditationCohortView {
  cohortId: string;
  licenseKind: string;
  accreditationReasonClass: string;
  size: number;
  periods: LicenseAccreditationCohortPeriodView[];
  completePeriods: number;
  firstAccreditationRate: number | null;
  halfAccreditationAge: number | null;
  halfAccreditationCensored: boolean;
  strongestAccreditationPeriod: number | null;
  strongestAccreditationTies: number;
  finalCumulativeAccreditation: number | null;
  finalCumulativeDeclined: number | null;
  finalCumulativeRequirementsOpen: number | null;
  stillUnderAccreditation: number | null;
}

export interface LicenseAccreditationCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseAccreditationCohortView[];
  merged: {
    period: number; atRisk: number; accredited: number;
    declined: number; requirementsOpen: number; cohorts: number;
    accreditationRate: number | null; declinedRate: number | null;
    requirementsOpenRate: number | null;
    cumulativeAccreditation: number | null;
    cumulativeDeclined: number | null;
    cumulativeRequirementsOpen: number | null;
  }[];
  mergedCumulativeAccreditation: number | null;
  ranking: { cohortId: string; cumulativeAccreditation: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseAccreditationCohorts(
  cohorts: LicenseAccreditationCohort[],
  config: LicenseAccreditationCohortConfig = {},
): LicenseAccreditationCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.accreditationReasonClass) {
      throw new Error("cohortId/licenseKind/accreditationReasonClass required");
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

  const views: LicenseAccreditationCohortView[] = cohorts.map((c) => {
    let cumAccredited = 0;
    let cumDeclined = 0;
    let cumRequirementsOpen = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseAccreditationCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["accredited", p.accredited], ["declined", p.declined]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.accredited + p.declined > p.atRisk) {
        problems.push(`${c.cohortId}:accreditation-exits-exceed-at-risk@${idx}`);
      }
      const stillUnderAccreditation = p.atRisk - p.accredited - p.declined;
      const requirementsOpen = p.requirementsOpen ?? 0;
      if (!Number.isInteger(requirementsOpen) || requirementsOpen < 0) throw new Error(`bad requirementsOpen for ${c.cohortId}@${idx}`);
      if (requirementsOpen > stillUnderAccreditation) problems.push(`${c.cohortId}:requirements-open-exceed-still-under-accreditation@${idx}`);
      prevRemaining = stillUnderAccreditation;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const accreditationRate = p.complete && p.atRisk > 0 ? p.accredited / p.atRisk : null;
      const declinedRate = p.complete && p.atRisk > 0 ? p.declined / p.atRisk : null;
      const requirementsOpenRate = p.complete && p.atRisk > 0 ? requirementsOpen / p.atRisk : null;
      if (p.claimedAccreditationRate !== undefined && p.claimedAccreditationRate !== null) {
        if (accreditationRate === null || Math.abs(p.claimedAccreditationRate - accreditationRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-accreditation-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodAccreditationRate !== undefined && accreditationRate !== null
        && accreditationRate < config.minPeriodAccreditationRate - EPS) {
        problems.push(`${c.cohortId}:period-accreditation-rate-below-floor@${idx}`);
      }
      let cumulativeAccreditation: number | null = null;
      let cumulativeDeclined: number | null = null;
      let cumulativeRequirementsOpen: number | null = null;
      if (p.complete) {
        cumAccredited += p.accredited;
        cumDeclined += p.declined;
        cumRequirementsOpen += requirementsOpen;
        if (cumAccredited + cumDeclined > c.size) {
          problems.push(`${c.cohortId}:cumulative-accreditation-exits-exceed-size@${idx}`);
        }
        cumulativeAccreditation = cumAccredited / c.size;
        cumulativeDeclined = cumDeclined / c.size;
        cumulativeRequirementsOpen = cumRequirementsOpen / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, accredited: p.accredited,
        declined: p.declined, requirementsOpen, stillUnderAccreditation,
        complete: p.complete, accreditationRate, declinedRate, requirementsOpenRate,
        cumulativeAccreditation, cumulativeDeclined, cumulativeRequirementsOpen,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstAccreditationRate = periods[0]?.accreditationRate ?? null;
    let halfAccreditationAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeAccreditation !== null && p.cumulativeAccreditation >= 0.5 - EPS) { halfAccreditationAge = p.period; break; }
    }
    let strongestAccreditationPeriod: number | null = null;
    let strongestAccreditationTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.accreditationRate === null) continue;
      if (p.accreditationRate > strongestRate + EPS) { strongestRate = p.accreditationRate; strongestAccreditationPeriod = p.period; strongestAccreditationTies = 1; }
      else if (Math.abs(p.accreditationRate - strongestRate) <= EPS) strongestAccreditationTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeAccreditation = lastComplete?.cumulativeAccreditation ?? null;
    const finalCumulativeDeclined = lastComplete?.cumulativeDeclined ?? null;
    const finalCumulativeRequirementsOpen = lastComplete?.cumulativeRequirementsOpen ?? null;
    const stillUnderAccreditation = lastComplete ? lastComplete.stillUnderAccreditation : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeAccreditation !== undefined && finalCumulativeAccreditation !== null
      && finalCumulativeAccreditation < config.minFinalCumulativeAccreditation - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-accreditation-below-floor`);
    }
    if (config.maxFinalCumulativeDeclined !== undefined && finalCumulativeDeclined !== null
      && finalCumulativeDeclined > config.maxFinalCumulativeDeclined + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-accreditation-declined-above-ceiling`);
    }
    if (config.maxFinalCumulativeRequirementsOpen !== undefined && finalCumulativeRequirementsOpen !== null
      && finalCumulativeRequirementsOpen > config.maxFinalCumulativeRequirementsOpen + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-requirements-open-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      accreditationReasonClass: c.accreditationReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstAccreditationRate,
      halfAccreditationAge, halfAccreditationCensored: halfAccreditationAge === null,
      strongestAccreditationPeriod, strongestAccreditationTies,
      finalCumulativeAccreditation, finalCumulativeDeclined, finalCumulativeRequirementsOpen, stillUnderAccreditation,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.accreditationReasonClass === base.accreditationReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseAccreditationCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, accredited = 0, declined = 0, requirementsOpen = 0, count = 0;
    let cumAccreditedTotal = 0, cumDeclinedTotal = 0, cumRequirementsOpenTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; accredited += p.accredited;
        declined += p.declined; requirementsOpen += p.requirementsOpen; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumAccreditedTotal += q.accredited;
            cumDeclinedTotal += q.declined;
            cumRequirementsOpenTotal += q.requirementsOpen;
          }
        }
      }
    }
    const accreditationRate = count > 0 && atRisk > 0 ? accredited / atRisk : null;
    const declinedRate = count > 0 && atRisk > 0 ? declined / atRisk : null;
    const requirementsOpenRate = count > 0 && atRisk > 0 ? requirementsOpen / atRisk : null;
    const cumulativeAccreditation = count > 0 && sizeTotal > 0 ? cumAccreditedTotal / sizeTotal : null;
    const cumulativeDeclined = count > 0 && sizeTotal > 0 ? cumDeclinedTotal / sizeTotal : null;
    const cumulativeRequirementsOpen = count > 0 && sizeTotal > 0 ? cumRequirementsOpenTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, accredited, declined, requirementsOpen, cohorts: count,
      accreditationRate, declinedRate, requirementsOpenRate, cumulativeAccreditation, cumulativeDeclined, cumulativeRequirementsOpen,
    });
  }
  const mergedCumulativeAccreditation = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeAccreditation !== null)?.cumulativeAccreditation ?? null
    : null;
  if (config.claimedMergedCumulativeAccreditation !== undefined
    && config.claimedMergedCumulativeAccreditation !== null) {
    if (mergedCumulativeAccreditation === null
      || Math.abs(config.claimedMergedCumulativeAccreditation - mergedCumulativeAccreditation) > EPS) {
      problems.push("claimed-merged-cumulative-accreditation-mismatch");
    }
  }

  const ranking: LicenseAccreditationCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeAccreditation: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.accreditationReasonClass !== base.accreditationReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeAccreditation === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeAccreditation: p.cumulativeAccreditation });
    }
    entries.sort((a, b) => b.cumulativeAccreditation - a.cumulativeAccreditation);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeAccreditation - e.cumulativeAccreditation) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeAccreditation))
        - Math.min(...entries.map((e) => e.cumulativeAccreditation));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.accreditationReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.accredited, p.declined, p.requirementsOpen, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeAccreditation, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseAccreditationCohortsPassed(
  cohorts: LicenseAccreditationCohort[],
  config: LicenseAccreditationCohortConfig = {},
): LicenseAccreditationCohortSummary {
  const summary = summarizeLicenseAccreditationCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-accreditation-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
