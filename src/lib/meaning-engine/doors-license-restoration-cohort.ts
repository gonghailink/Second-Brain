// 意义引擎许可复权队列片 · 新功能(liudi-new-s4w155-1225)
//
// 定版口径:
// - 本片只定许可复权队列 license-restoration-cohort 口径模型,
//   不真收费、不真复权/再撤销处置、不真联系被许可方、不真追踪用户、
//   不碰 D1、不部署。金额/许可密钥原文不出现不计算,price=null。
//   默认关 fail-closed。
// - 与撤销/停职/假释队列分工:撤销管许可被撤销本身;停职管效力
//   暂停待调查;假释管暂停后附条件提前恢复;本片管多批已被
//   复权(撤销/停职后权利恢复、附观察期条件)的许可按复权年龄
//   (第几个复权观察期)对齐的期满确认曲线——逐期解除率(观察
//   期满确认完全复权)、逐期复权再撤销率、累计解除率、首期
//   解除率、何时累计解除过半、哪期解除最强、末期仍在观察
//   多少。复权再撤销单列分账不冒充期满确认;确认后再次被
//   撤销不冲抵毛解除曲线,也不冒充从未确认;观察期内复权
//   不冒充无条件许可、也不冒充原撤销从未存在。部分复权
//   partiallyRestored 单列:仅部分权利恢复者仍在观察、不算
//   期满确认也不算再撤销,恒 partiallyRestored<=仍在观察,
//   累计部分复权率超上限注入才判定(防靠部分复权冒充完全
//   复权还报解除,部分不冲抵毛曲线)。
//   判定备齐≠已真复权/确认≠已收费≠已送达,不产生权益,复权
//   裁定与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与复权成因类
//   restorationReasonClass 都相同才可比,异类/异成因逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与成因只作标签不带价格,复权长不写死由成因类
//   标签区分。
// - 逐期登记 atRisk(期初仍在复权观察期)/discharged(该期解除)/
//   revoked(该期复权再撤销):恒 discharged+revoked<=atRisk;
//   首期 atRisk 不得超规模 size;其后 atRisk 不得超上期剩余(在险链,
//   已解除/已撤销者不回流重复计数),超了逐期点名。累计解除+
//   累计撤销不得超 size。逐期解除率=discharged/atRisk、撤销
//   率=revoked/atRisk,atRisk 为零恒 null 不垫。声明逐期解除率
//   与重算对版,不对版逐期点名。
// - 累计解除率=累计 discharged/size、累计撤销率=累计
//   revoked/size(首次解除事件口径,非连乘);仍在观察=末完整期
//   atRisk-discharged-revoked 如实报,不冒充解除也不冒充撤销。
//   censored 期率与累计恒 null。完整期前缀:period 从 0 连续不跳期,
//   一旦某期未走完(censored),其后不得再报 complete。
// - 首期解除率=第 0 期解除率单列;过半年龄=首个完整期累计解除率
//   >=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强解除期=
//   完整期解除率最大者,并列取最早并点名并列数;无完整期或解除率
//   全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列合计再算率,不简单平均;合并
//   累计率=截至该年龄完整队列累计合计/该年龄参与队列规模合计;该
//   年龄无完整队列或 atRisk 合计为零合并逐期率恒 null。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且双
//   对齐的队列,未完整/异类/异成因逐件点名排除;累计解除率高者靠
//   前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期解除率下限、末完整期累计解除率下限、累计撤销率
//   与累计部分复权率上限配置注入,未注入恒 null 不垫判定,跌破/超限
//   逐期点名,不凑线。
// - 声明合并累计解除/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。
export interface LicenseRestorationCohortPeriod {
  period: number;
  atRisk: number;
  discharged: number;
  revoked: number;
  partiallyRestored?: number;
  complete: boolean;
  claimedDischargeRate?: number | null;
}

export interface LicenseRestorationCohort {
  cohortId: string;
  licenseKind: string;
  restorationReasonClass: string;
  size: number;
  periods: LicenseRestorationCohortPeriod[];
}

export interface LicenseRestorationCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodDischargeRate?: number;
  minFinalCumulativeDischarge?: number;
  maxFinalCumulativeRevoked?: number;
  maxFinalCumulativePartiallyRestored?: number;
  compareAge?: number;
  claimedMergedCumulativeDischarge?: number | null;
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

export interface LicenseRestorationCohortPeriodView {
  period: number;
  atRisk: number;
  discharged: number;
  revoked: number;
  partiallyRestored: number;
  stillUnderObservation: number;
  complete: boolean;
  dischargeRate: number | null;
  revokedRate: number | null;
  partiallyRestoredRate: number | null;
  cumulativeDischarge: number | null;
  cumulativeRevoked: number | null;
  cumulativePartiallyRestored: number | null;
}

export interface LicenseRestorationCohortView {
  cohortId: string;
  licenseKind: string;
  restorationReasonClass: string;
  size: number;
  periods: LicenseRestorationCohortPeriodView[];
  completePeriods: number;
  firstDischargeRate: number | null;
  halfDischargeAge: number | null;
  halfDischargeCensored: boolean;
  strongestDischargePeriod: number | null;
  strongestDischargeTies: number;
  finalCumulativeDischarge: number | null;
  finalCumulativeRevoked: number | null;
  finalCumulativePartiallyRestored: number | null;
  stillUnderObservation: number | null;
}

export interface LicenseRestorationCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseRestorationCohortView[];
  merged: {
    period: number; atRisk: number; discharged: number;
    revoked: number; partiallyRestored: number; cohorts: number;
    dischargeRate: number | null; revokedRate: number | null;
    partiallyRestoredRate: number | null;
    cumulativeDischarge: number | null;
    cumulativeRevoked: number | null;
    cumulativePartiallyRestored: number | null;
  }[];
  mergedCumulativeDischarge: number | null;
  ranking: { cohortId: string; cumulativeDischarge: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseRestorationCohorts(
  cohorts: LicenseRestorationCohort[],
  config: LicenseRestorationCohortConfig = {},
): LicenseRestorationCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.restorationReasonClass) {
      throw new Error("cohortId/licenseKind/restorationReasonClass required");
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

  const views: LicenseRestorationCohortView[] = cohorts.map((c) => {
    let cumDischarged = 0;
    let cumRevoked = 0;
    let cumPartiallyRestored = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseRestorationCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["discharged", p.discharged], ["revoked", p.revoked]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.discharged + p.revoked > p.atRisk) {
        problems.push(`${c.cohortId}:restoration-exits-exceed-at-risk@${idx}`);
      }
      const stillUnderObservation = p.atRisk - p.discharged - p.revoked;
      const partiallyRestored = p.partiallyRestored ?? 0;
      if (!Number.isInteger(partiallyRestored) || partiallyRestored < 0) throw new Error(`bad partiallyRestored for ${c.cohortId}@${idx}`);
      if (partiallyRestored > stillUnderObservation) problems.push(`${c.cohortId}:partially-restored-exceed-still-under-observation@${idx}`);
      prevRemaining = stillUnderObservation;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const dischargeRate = p.complete && p.atRisk > 0 ? p.discharged / p.atRisk : null;
      const revokedRate = p.complete && p.atRisk > 0 ? p.revoked / p.atRisk : null;
      const partiallyRestoredRate = p.complete && p.atRisk > 0 ? partiallyRestored / p.atRisk : null;
      if (p.claimedDischargeRate !== undefined && p.claimedDischargeRate !== null) {
        if (dischargeRate === null || Math.abs(p.claimedDischargeRate - dischargeRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-discharge-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodDischargeRate !== undefined && dischargeRate !== null
        && dischargeRate < config.minPeriodDischargeRate - EPS) {
        problems.push(`${c.cohortId}:period-discharge-rate-below-floor@${idx}`);
      }
      let cumulativeDischarge: number | null = null;
      let cumulativeRevoked: number | null = null;
      let cumulativePartiallyRestored: number | null = null;
      if (p.complete) {
        cumDischarged += p.discharged;
        cumRevoked += p.revoked;
        cumPartiallyRestored += partiallyRestored;
        if (cumDischarged + cumRevoked > c.size) {
          problems.push(`${c.cohortId}:cumulative-restoration-exits-exceed-size@${idx}`);
        }
        cumulativeDischarge = cumDischarged / c.size;
        cumulativeRevoked = cumRevoked / c.size;
        cumulativePartiallyRestored = cumPartiallyRestored / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, discharged: p.discharged,
        revoked: p.revoked, partiallyRestored, stillUnderObservation,
        complete: p.complete, dischargeRate, revokedRate, partiallyRestoredRate,
        cumulativeDischarge, cumulativeRevoked, cumulativePartiallyRestored,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstDischargeRate = periods[0]?.dischargeRate ?? null;
    let halfDischargeAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeDischarge !== null && p.cumulativeDischarge >= 0.5 - EPS) { halfDischargeAge = p.period; break; }
    }
    let strongestDischargePeriod: number | null = null;
    let strongestDischargeTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.dischargeRate === null) continue;
      if (p.dischargeRate > strongestRate + EPS) { strongestRate = p.dischargeRate; strongestDischargePeriod = p.period; strongestDischargeTies = 1; }
      else if (Math.abs(p.dischargeRate - strongestRate) <= EPS) strongestDischargeTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeDischarge = lastComplete?.cumulativeDischarge ?? null;
    const finalCumulativeRevoked = lastComplete?.cumulativeRevoked ?? null;
    const finalCumulativePartiallyRestored = lastComplete?.cumulativePartiallyRestored ?? null;
    const stillUnderObservation = lastComplete ? lastComplete.stillUnderObservation : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeDischarge !== undefined && finalCumulativeDischarge !== null
      && finalCumulativeDischarge < config.minFinalCumulativeDischarge - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-discharge-below-floor`);
    }
    if (config.maxFinalCumulativeRevoked !== undefined && finalCumulativeRevoked !== null
      && finalCumulativeRevoked > config.maxFinalCumulativeRevoked + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-restoration-revoked-above-ceiling`);
    }
    if (config.maxFinalCumulativePartiallyRestored !== undefined && finalCumulativePartiallyRestored !== null
      && finalCumulativePartiallyRestored > config.maxFinalCumulativePartiallyRestored + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-partially-restored-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      restorationReasonClass: c.restorationReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstDischargeRate,
      halfDischargeAge, halfDischargeCensored: halfDischargeAge === null,
      strongestDischargePeriod, strongestDischargeTies,
      finalCumulativeDischarge, finalCumulativeRevoked, finalCumulativePartiallyRestored, stillUnderObservation,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.restorationReasonClass === base.restorationReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseRestorationCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, discharged = 0, revoked = 0, partiallyRestored = 0, count = 0;
    let cumDischargedTotal = 0, cumRevokedTotal = 0, cumPartiallyRestoredTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; discharged += p.discharged;
        revoked += p.revoked; partiallyRestored += p.partiallyRestored; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumDischargedTotal += q.discharged;
            cumRevokedTotal += q.revoked;
            cumPartiallyRestoredTotal += q.partiallyRestored;
          }
        }
      }
    }
    const dischargeRate = count > 0 && atRisk > 0 ? discharged / atRisk : null;
    const revokedRate = count > 0 && atRisk > 0 ? revoked / atRisk : null;
    const partiallyRestoredRate = count > 0 && atRisk > 0 ? partiallyRestored / atRisk : null;
    const cumulativeDischarge = count > 0 && sizeTotal > 0 ? cumDischargedTotal / sizeTotal : null;
    const cumulativeRevoked = count > 0 && sizeTotal > 0 ? cumRevokedTotal / sizeTotal : null;
    const cumulativePartiallyRestored = count > 0 && sizeTotal > 0 ? cumPartiallyRestoredTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, discharged, revoked, partiallyRestored, cohorts: count,
      dischargeRate, revokedRate, partiallyRestoredRate, cumulativeDischarge, cumulativeRevoked, cumulativePartiallyRestored,
    });
  }
  const mergedCumulativeDischarge = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeDischarge !== null)?.cumulativeDischarge ?? null
    : null;
  if (config.claimedMergedCumulativeDischarge !== undefined
    && config.claimedMergedCumulativeDischarge !== null) {
    if (mergedCumulativeDischarge === null
      || Math.abs(config.claimedMergedCumulativeDischarge - mergedCumulativeDischarge) > EPS) {
      problems.push("claimed-merged-cumulative-discharge-mismatch");
    }
  }

  const ranking: LicenseRestorationCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeDischarge: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.restorationReasonClass !== base.restorationReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeDischarge === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeDischarge: p.cumulativeDischarge });
    }
    entries.sort((a, b) => b.cumulativeDischarge - a.cumulativeDischarge);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeDischarge - e.cumulativeDischarge) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeDischarge))
        - Math.min(...entries.map((e) => e.cumulativeDischarge));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.restorationReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.discharged, p.revoked, p.partiallyRestored, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeDischarge, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseRestorationCohortsPassed(
  cohorts: LicenseRestorationCohort[],
  config: LicenseRestorationCohortConfig = {},
): LicenseRestorationCohortSummary {
  const summary = summarizeLicenseRestorationCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-restoration-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
