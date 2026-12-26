// 意义引擎许可认证队列片 · 新功能(liudi-new-s4w160-1225)
//
// 定版口径:
// - 本片只定许可认证队列 license-certification-cohort 口径模型,不真
//   收费、不真认证/获证/拒证处置、不真联系被许可方、不碰 D1、
//   不部署。金额/许可密钥原文不出现不计算,price=null。默认关。
// - 与检查队列/审计队列分工:检查管现场/技术合格,审计管账目证据结案;本片管多批已进入认证
//   程序(附认证标准与条件整改要求)的许可按认证年龄对齐的获证曲线——逐期获证率、拒证
//   率、累计获证率、首期获证率、过半年龄、最强获证期、末期仍
//   在认证多少。拒证单列不冒充获证;获证后再次申请不冲抵
//   毛获证曲线;认证期内暂未拒证不冒充无条件许可。未满足条件
//   conditionsOpen 单列:仍在认证、不算获证也不算拒证,恒
//   conditionsOpen<=仍在认证,累计未满足率超上限注入才判定(防挂着
//   未满足条件冒充已获证)。判定备齐≠已真认证/获证≠已收费≠
//   已送达,不产生权益。
// - 队列身份双对齐:许可类 licenseKind 与认证成因类
//   certificationReasonClass 都相同才可比,异类/异成因 incomparable
//   排除,合并混口径 mixed-cohorts 点名。标签不带价格,认证长
//   不写死。
// - 逐期 atRisk/certified/denied 在险链:出口不超 atRisk、
//   首期不超规模、其后不超上期剩余(回流点名)、累计出口超规模
//   点名;逐期率 atRisk 零恒 null,声明获证率重算对版。累计率=
//   累计除规模(非连乘),仍在认证单列;censored 前缀率与累计恒
//   null、其后 complete 恒挡;过半未过半 censored null 不外推,
//   最强期并列取最早点名并列数。
// - 合并按年龄加权;同年龄比较累计获证高靠前、并列同名次、极差
//   对版,未完整/异类排除。样本/成熟门未配置不下结论;下限/上限
//   未注入不垫判定。声明合并累计/指纹(FNV-1a 明标不冒充签名)
//   重算全等,空批恒不通过,原文标识/金额/密钥恒挡。默认关
//   fail-closed,关着判定照常、passed 恒 false、断言抛。
export interface LicenseCertificationCohortPeriod {
  period: number;
  atRisk: number;
  certified: number;
  denied: number;
  conditionsOpen?: number;
  complete: boolean;
  claimedCertificationRate?: number | null;
}

export interface LicenseCertificationCohort {
  cohortId: string;
  licenseKind: string;
  certificationReasonClass: string;
  size: number;
  periods: LicenseCertificationCohortPeriod[];
}

export interface LicenseCertificationCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodCertificationRate?: number;
  minFinalCumulativeCertification?: number;
  maxFinalCumulativeDenied?: number;
  maxFinalCumulativeConditionsOpen?: number;
  compareAge?: number;
  claimedMergedCumulativeCertification?: number | null;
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

export interface LicenseCertificationCohortPeriodView {
  period: number;
  atRisk: number;
  certified: number;
  denied: number;
  conditionsOpen: number;
  stillUnderCertification: number;
  complete: boolean;
  certificationRate: number | null;
  deniedRate: number | null;
  conditionsOpenRate: number | null;
  cumulativeCertification: number | null;
  cumulativeDenied: number | null;
  cumulativeConditionsOpen: number | null;
}

export interface LicenseCertificationCohortView {
  cohortId: string;
  licenseKind: string;
  certificationReasonClass: string;
  size: number;
  periods: LicenseCertificationCohortPeriodView[];
  completePeriods: number;
  firstCertificationRate: number | null;
  halfCertificationAge: number | null;
  halfCertificationCensored: boolean;
  strongestCertificationPeriod: number | null;
  strongestCertificationTies: number;
  finalCumulativeCertification: number | null;
  finalCumulativeDenied: number | null;
  finalCumulativeConditionsOpen: number | null;
  stillUnderCertification: number | null;
}

export interface LicenseCertificationCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseCertificationCohortView[];
  merged: {
    period: number; atRisk: number; certified: number;
    denied: number; conditionsOpen: number; cohorts: number;
    certificationRate: number | null; deniedRate: number | null;
    conditionsOpenRate: number | null;
    cumulativeCertification: number | null;
    cumulativeDenied: number | null;
    cumulativeConditionsOpen: number | null;
  }[];
  mergedCumulativeCertification: number | null;
  ranking: { cohortId: string; cumulativeCertification: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseCertificationCohorts(
  cohorts: LicenseCertificationCohort[],
  config: LicenseCertificationCohortConfig = {},
): LicenseCertificationCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.certificationReasonClass) {
      throw new Error("cohortId/licenseKind/certificationReasonClass required");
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

  const views: LicenseCertificationCohortView[] = cohorts.map((c) => {
    let cumCertified = 0;
    let cumDenied = 0;
    let cumConditionsOpen = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseCertificationCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["certified", p.certified], ["denied", p.denied]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.certified + p.denied > p.atRisk) {
        problems.push(`${c.cohortId}:certification-exits-exceed-at-risk@${idx}`);
      }
      const stillUnderCertification = p.atRisk - p.certified - p.denied;
      const conditionsOpen = p.conditionsOpen ?? 0;
      if (!Number.isInteger(conditionsOpen) || conditionsOpen < 0) throw new Error(`bad conditionsOpen for ${c.cohortId}@${idx}`);
      if (conditionsOpen > stillUnderCertification) problems.push(`${c.cohortId}:defects-open-exceed-still-under-certification@${idx}`);
      prevRemaining = stillUnderCertification;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const certificationRate = p.complete && p.atRisk > 0 ? p.certified / p.atRisk : null;
      const deniedRate = p.complete && p.atRisk > 0 ? p.denied / p.atRisk : null;
      const conditionsOpenRate = p.complete && p.atRisk > 0 ? conditionsOpen / p.atRisk : null;
      if (p.claimedCertificationRate !== undefined && p.claimedCertificationRate !== null) {
        if (certificationRate === null || Math.abs(p.claimedCertificationRate - certificationRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-certification-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodCertificationRate !== undefined && certificationRate !== null
        && certificationRate < config.minPeriodCertificationRate - EPS) {
        problems.push(`${c.cohortId}:period-certification-rate-below-floor@${idx}`);
      }
      let cumulativeCertification: number | null = null;
      let cumulativeDenied: number | null = null;
      let cumulativeConditionsOpen: number | null = null;
      if (p.complete) {
        cumCertified += p.certified;
        cumDenied += p.denied;
        cumConditionsOpen += conditionsOpen;
        if (cumCertified + cumDenied > c.size) {
          problems.push(`${c.cohortId}:cumulative-certification-exits-exceed-size@${idx}`);
        }
        cumulativeCertification = cumCertified / c.size;
        cumulativeDenied = cumDenied / c.size;
        cumulativeConditionsOpen = cumConditionsOpen / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, certified: p.certified,
        denied: p.denied, conditionsOpen, stillUnderCertification,
        complete: p.complete, certificationRate, deniedRate, conditionsOpenRate,
        cumulativeCertification, cumulativeDenied, cumulativeConditionsOpen,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstCertificationRate = periods[0]?.certificationRate ?? null;
    let halfCertificationAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeCertification !== null && p.cumulativeCertification >= 0.5 - EPS) { halfCertificationAge = p.period; break; }
    }
    let strongestCertificationPeriod: number | null = null;
    let strongestCertificationTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.certificationRate === null) continue;
      if (p.certificationRate > strongestRate + EPS) { strongestRate = p.certificationRate; strongestCertificationPeriod = p.period; strongestCertificationTies = 1; }
      else if (Math.abs(p.certificationRate - strongestRate) <= EPS) strongestCertificationTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeCertification = lastComplete?.cumulativeCertification ?? null;
    const finalCumulativeDenied = lastComplete?.cumulativeDenied ?? null;
    const finalCumulativeConditionsOpen = lastComplete?.cumulativeConditionsOpen ?? null;
    const stillUnderCertification = lastComplete ? lastComplete.stillUnderCertification : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeCertification !== undefined && finalCumulativeCertification !== null
      && finalCumulativeCertification < config.minFinalCumulativeCertification - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-certification-below-floor`);
    }
    if (config.maxFinalCumulativeDenied !== undefined && finalCumulativeDenied !== null
      && finalCumulativeDenied > config.maxFinalCumulativeDenied + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-certification-denied-above-ceiling`);
    }
    if (config.maxFinalCumulativeConditionsOpen !== undefined && finalCumulativeConditionsOpen !== null
      && finalCumulativeConditionsOpen > config.maxFinalCumulativeConditionsOpen + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-defects-open-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      certificationReasonClass: c.certificationReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstCertificationRate,
      halfCertificationAge, halfCertificationCensored: halfCertificationAge === null,
      strongestCertificationPeriod, strongestCertificationTies,
      finalCumulativeCertification, finalCumulativeDenied, finalCumulativeConditionsOpen, stillUnderCertification,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.certificationReasonClass === base.certificationReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseCertificationCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, certified = 0, denied = 0, conditionsOpen = 0, count = 0;
    let cumCertifiedTotal = 0, cumDeniedTotal = 0, cumConditionsOpenTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; certified += p.certified;
        denied += p.denied; conditionsOpen += p.conditionsOpen; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumCertifiedTotal += q.certified;
            cumDeniedTotal += q.denied;
            cumConditionsOpenTotal += q.conditionsOpen;
          }
        }
      }
    }
    const certificationRate = count > 0 && atRisk > 0 ? certified / atRisk : null;
    const deniedRate = count > 0 && atRisk > 0 ? denied / atRisk : null;
    const conditionsOpenRate = count > 0 && atRisk > 0 ? conditionsOpen / atRisk : null;
    const cumulativeCertification = count > 0 && sizeTotal > 0 ? cumCertifiedTotal / sizeTotal : null;
    const cumulativeDenied = count > 0 && sizeTotal > 0 ? cumDeniedTotal / sizeTotal : null;
    const cumulativeConditionsOpen = count > 0 && sizeTotal > 0 ? cumConditionsOpenTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, certified, denied, conditionsOpen, cohorts: count,
      certificationRate, deniedRate, conditionsOpenRate, cumulativeCertification, cumulativeDenied, cumulativeConditionsOpen,
    });
  }
  const mergedCumulativeCertification = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeCertification !== null)?.cumulativeCertification ?? null
    : null;
  if (config.claimedMergedCumulativeCertification !== undefined
    && config.claimedMergedCumulativeCertification !== null) {
    if (mergedCumulativeCertification === null
      || Math.abs(config.claimedMergedCumulativeCertification - mergedCumulativeCertification) > EPS) {
      problems.push("claimed-merged-cumulative-certification-mismatch");
    }
  }

  const ranking: LicenseCertificationCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeCertification: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.certificationReasonClass !== base.certificationReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeCertification === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeCertification: p.cumulativeCertification });
    }
    entries.sort((a, b) => b.cumulativeCertification - a.cumulativeCertification);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeCertification - e.cumulativeCertification) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeCertification))
        - Math.min(...entries.map((e) => e.cumulativeCertification));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.certificationReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.certified, p.denied, p.conditionsOpen, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeCertification, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseCertificationCohortsPassed(
  cohorts: LicenseCertificationCohort[],
  config: LicenseCertificationCohortConfig = {},
): LicenseCertificationCohortSummary {
  const summary = summarizeLicenseCertificationCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-certification-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
