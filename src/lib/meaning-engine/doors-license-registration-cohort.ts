// 意义引擎许可注册队列片 · 新功能(liudi-new-s4w162-1225)
//
// 定版口径:
// - 本片只定许可注册队列 license-registration-cohort 口径模型,不真
//   收费、不真注册/获注册/拒注册处置、不真联系被许可方、不碰 D1、
//   不部署。金额/许可密钥原文不出现不计算,price=null。默认关。
// - 与认可队列/认证队列分工:认可管标准获认可,认证管标准获证;本片管多批已进入注册
//   程序(附注册文件与登记要求)的许可按注册年龄对齐的获注册曲线——逐期获注册率、拒注册
//   率、累计获注册率、首期获注册率、过半年龄、最强获注册期、末期仍
//   在注册多少。拒注册单列不冒充获注册;获注册后再次登记不冲抵
//   毛获注册曲线;注册期内暂未拒注册不冒充无条件许可。未齐注册文件
//   documentsOpen 单列:仍在注册、不算获注册也不算拒注册,恒
//   documentsOpen<=仍在注册,累计未齐率超上限注入才判定(防挂着
//   未齐注册文件冒充已获注册)。判定备齐≠已真注册/获注册≠已收费≠
//   已送达,不产生权益。
// - 队列身份双对齐:许可类 licenseKind 与注册成因类
//   registrationReasonClass 都相同才可比,异类/异成因 incomparable
//   排除,合并混口径 mixed-cohorts 点名。标签不带价格,注册长
//   不写死。
// - 逐期 atRisk/registered/rejected 在险链:出口不超 atRisk、
//   首期不超规模、其后不超上期剩余(回流点名)、累计出口超规模
//   点名;逐期率 atRisk 零恒 null,声明获注册率重算对版。累计率=
//   累计除规模(非连乘),仍在注册单列;censored 前缀率与累计恒
//   null、其后 complete 恒挡;过半未过半 censored null 不外推,
//   最强期并列取最早点名并列数。
// - 合并按年龄加权;同年龄比较累计获注册高靠前、并列同名次、极差
//   对版,未完整/异类排除。样本/成熟门未配置不下结论;下限/上限
//   未注入不垫判定。声明合并累计/指纹(FNV-1a 明标不冒充签名)
//   重算全等,空批恒不通过,原文标识/金额/密钥恒挡。默认关
//   fail-closed,关着判定照常、passed 恒 false、断言抛。
export interface LicenseRegistrationCohortPeriod {
  period: number;
  atRisk: number;
  registered: number;
  rejected: number;
  documentsOpen?: number;
  complete: boolean;
  claimedRegistrationRate?: number | null;
}

export interface LicenseRegistrationCohort {
  cohortId: string;
  licenseKind: string;
  registrationReasonClass: string;
  size: number;
  periods: LicenseRegistrationCohortPeriod[];
}

export interface LicenseRegistrationCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodRegistrationRate?: number;
  minFinalCumulativeRegistration?: number;
  maxFinalCumulativeRejected?: number;
  maxFinalCumulativeDocumentsOpen?: number;
  compareAge?: number;
  claimedMergedCumulativeRegistration?: number | null;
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

export interface LicenseRegistrationCohortPeriodView {
  period: number;
  atRisk: number;
  registered: number;
  rejected: number;
  documentsOpen: number;
  stillInRegistration: number;
  complete: boolean;
  registrationRate: number | null;
  rejectedRate: number | null;
  documentsOpenRate: number | null;
  cumulativeRegistration: number | null;
  cumulativeRejected: number | null;
  cumulativeDocumentsOpen: number | null;
}

export interface LicenseRegistrationCohortView {
  cohortId: string;
  licenseKind: string;
  registrationReasonClass: string;
  size: number;
  periods: LicenseRegistrationCohortPeriodView[];
  completePeriods: number;
  firstRegistrationRate: number | null;
  halfRegistrationAge: number | null;
  halfRegistrationCensored: boolean;
  strongestRegistrationPeriod: number | null;
  strongestRegistrationTies: number;
  finalCumulativeRegistration: number | null;
  finalCumulativeRejected: number | null;
  finalCumulativeDocumentsOpen: number | null;
  stillInRegistration: number | null;
}

export interface LicenseRegistrationCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseRegistrationCohortView[];
  merged: {
    period: number; atRisk: number; registered: number;
    rejected: number; documentsOpen: number; cohorts: number;
    registrationRate: number | null; rejectedRate: number | null;
    documentsOpenRate: number | null;
    cumulativeRegistration: number | null;
    cumulativeRejected: number | null;
    cumulativeDocumentsOpen: number | null;
  }[];
  mergedCumulativeRegistration: number | null;
  ranking: { cohortId: string; cumulativeRegistration: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseRegistrationCohorts(
  cohorts: LicenseRegistrationCohort[],
  config: LicenseRegistrationCohortConfig = {},
): LicenseRegistrationCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.registrationReasonClass) {
      throw new Error("cohortId/licenseKind/registrationReasonClass required");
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

  const views: LicenseRegistrationCohortView[] = cohorts.map((c) => {
    let cumAccredited = 0;
    let cumRejected = 0;
    let cumDocumentsOpen = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseRegistrationCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["registered", p.registered], ["rejected", p.rejected]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.registered + p.rejected > p.atRisk) {
        problems.push(`${c.cohortId}:registration-exits-exceed-at-risk@${idx}`);
      }
      const stillInRegistration = p.atRisk - p.registered - p.rejected;
      const documentsOpen = p.documentsOpen ?? 0;
      if (!Number.isInteger(documentsOpen) || documentsOpen < 0) throw new Error(`bad documentsOpen for ${c.cohortId}@${idx}`);
      if (documentsOpen > stillInRegistration) problems.push(`${c.cohortId}:documents-open-exceed-still-in-registration@${idx}`);
      prevRemaining = stillInRegistration;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const registrationRate = p.complete && p.atRisk > 0 ? p.registered / p.atRisk : null;
      const rejectedRate = p.complete && p.atRisk > 0 ? p.rejected / p.atRisk : null;
      const documentsOpenRate = p.complete && p.atRisk > 0 ? documentsOpen / p.atRisk : null;
      if (p.claimedRegistrationRate !== undefined && p.claimedRegistrationRate !== null) {
        if (registrationRate === null || Math.abs(p.claimedRegistrationRate - registrationRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-registration-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodRegistrationRate !== undefined && registrationRate !== null
        && registrationRate < config.minPeriodRegistrationRate - EPS) {
        problems.push(`${c.cohortId}:period-registration-rate-below-floor@${idx}`);
      }
      let cumulativeRegistration: number | null = null;
      let cumulativeRejected: number | null = null;
      let cumulativeDocumentsOpen: number | null = null;
      if (p.complete) {
        cumAccredited += p.registered;
        cumRejected += p.rejected;
        cumDocumentsOpen += documentsOpen;
        if (cumAccredited + cumRejected > c.size) {
          problems.push(`${c.cohortId}:cumulative-registration-exits-exceed-size@${idx}`);
        }
        cumulativeRegistration = cumAccredited / c.size;
        cumulativeRejected = cumRejected / c.size;
        cumulativeDocumentsOpen = cumDocumentsOpen / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, registered: p.registered,
        rejected: p.rejected, documentsOpen, stillInRegistration,
        complete: p.complete, registrationRate, rejectedRate, documentsOpenRate,
        cumulativeRegistration, cumulativeRejected, cumulativeDocumentsOpen,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstRegistrationRate = periods[0]?.registrationRate ?? null;
    let halfRegistrationAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeRegistration !== null && p.cumulativeRegistration >= 0.5 - EPS) { halfRegistrationAge = p.period; break; }
    }
    let strongestRegistrationPeriod: number | null = null;
    let strongestRegistrationTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.registrationRate === null) continue;
      if (p.registrationRate > strongestRate + EPS) { strongestRate = p.registrationRate; strongestRegistrationPeriod = p.period; strongestRegistrationTies = 1; }
      else if (Math.abs(p.registrationRate - strongestRate) <= EPS) strongestRegistrationTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeRegistration = lastComplete?.cumulativeRegistration ?? null;
    const finalCumulativeRejected = lastComplete?.cumulativeRejected ?? null;
    const finalCumulativeDocumentsOpen = lastComplete?.cumulativeDocumentsOpen ?? null;
    const stillInRegistration = lastComplete ? lastComplete.stillInRegistration : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeRegistration !== undefined && finalCumulativeRegistration !== null
      && finalCumulativeRegistration < config.minFinalCumulativeRegistration - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-registration-below-floor`);
    }
    if (config.maxFinalCumulativeRejected !== undefined && finalCumulativeRejected !== null
      && finalCumulativeRejected > config.maxFinalCumulativeRejected + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-registration-rejected-above-ceiling`);
    }
    if (config.maxFinalCumulativeDocumentsOpen !== undefined && finalCumulativeDocumentsOpen !== null
      && finalCumulativeDocumentsOpen > config.maxFinalCumulativeDocumentsOpen + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-documents-open-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      registrationReasonClass: c.registrationReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstRegistrationRate,
      halfRegistrationAge, halfRegistrationCensored: halfRegistrationAge === null,
      strongestRegistrationPeriod, strongestRegistrationTies,
      finalCumulativeRegistration, finalCumulativeRejected, finalCumulativeDocumentsOpen, stillInRegistration,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.registrationReasonClass === base.registrationReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseRegistrationCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, registered = 0, rejected = 0, documentsOpen = 0, count = 0;
    let cumAccreditedTotal = 0, cumRejectedTotal = 0, cumDocumentsOpenTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; registered += p.registered;
        rejected += p.rejected; documentsOpen += p.documentsOpen; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumAccreditedTotal += q.registered;
            cumRejectedTotal += q.rejected;
            cumDocumentsOpenTotal += q.documentsOpen;
          }
        }
      }
    }
    const registrationRate = count > 0 && atRisk > 0 ? registered / atRisk : null;
    const rejectedRate = count > 0 && atRisk > 0 ? rejected / atRisk : null;
    const documentsOpenRate = count > 0 && atRisk > 0 ? documentsOpen / atRisk : null;
    const cumulativeRegistration = count > 0 && sizeTotal > 0 ? cumAccreditedTotal / sizeTotal : null;
    const cumulativeRejected = count > 0 && sizeTotal > 0 ? cumRejectedTotal / sizeTotal : null;
    const cumulativeDocumentsOpen = count > 0 && sizeTotal > 0 ? cumDocumentsOpenTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, registered, rejected, documentsOpen, cohorts: count,
      registrationRate, rejectedRate, documentsOpenRate, cumulativeRegistration, cumulativeRejected, cumulativeDocumentsOpen,
    });
  }
  const mergedCumulativeRegistration = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeRegistration !== null)?.cumulativeRegistration ?? null
    : null;
  if (config.claimedMergedCumulativeRegistration !== undefined
    && config.claimedMergedCumulativeRegistration !== null) {
    if (mergedCumulativeRegistration === null
      || Math.abs(config.claimedMergedCumulativeRegistration - mergedCumulativeRegistration) > EPS) {
      problems.push("claimed-merged-cumulative-registration-mismatch");
    }
  }

  const ranking: LicenseRegistrationCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeRegistration: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.registrationReasonClass !== base.registrationReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeRegistration === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeRegistration: p.cumulativeRegistration });
    }
    entries.sort((a, b) => b.cumulativeRegistration - a.cumulativeRegistration);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeRegistration - e.cumulativeRegistration) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeRegistration))
        - Math.min(...entries.map((e) => e.cumulativeRegistration));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.registrationReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.registered, p.rejected, p.documentsOpen, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeRegistration, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseRegistrationCohortsPassed(
  cohorts: LicenseRegistrationCohort[],
  config: LicenseRegistrationCohortConfig = {},
): LicenseRegistrationCohortSummary {
  const summary = summarizeLicenseRegistrationCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-registration-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
