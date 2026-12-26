// 意义引擎许可停职队列片 · 新功能(liudi-new-s4w152-1225)
//
// 定版口径:
// - 本片只定许可停职队列 license-suspension-cohort 口径模型,
//   不真收费、不真停职/复职处置、不真联系被许可方、不真追踪用户、
//   不碰 D1、不部署。金额/许可密钥原文不出现不计算,price=null。
//   默认关 fail-closed。
// - 与暂缓执行/缓期/假释队列分工:暂缓执行管有权机关命令暂停执行
//   原罚待复核;缓期管原罚执行暂缓时钟暂停;假释管暂停后附条件
//   提前恢复;本片管多批已被停职(许可效力被暂停、不得执业、
//   待调查/听证结论,许可未撤销也未恢复)的许可按停职年龄
//   (第几个停职观察期)对齐的解除曲线——逐期停职解除率(调查
//   结清/期满后解除复职)、逐期撤销停职转撤销许可率、累计解除率、
//   首期解除率、何时累计解除过半、哪期解除最强、末期仍在停职
//   多少。撤销停职转撤销许可单列分账不冒充解除;解除后再次被
//   停职不冲抵毛解除曲线,也不冒充从未解除;停职不冒充无条件
//   许可、也不冒充许可已撤销或从未存在。调查待决
//   investigationPending 单列:待决者仍在停职、不算解除也不算
//   撤销转撤销许可,恒 investigationPending<=仍在停职,累计调查
//   待决率超上限注入才判定(防靠调查久拖把停职拖成事实撤销还报
//   解除,待决不冲抵毛曲线)。
//   判定备齐≠已真停职/解除≠已收费≠已送达,不产生权益,停职
//   裁定与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与停职成因类
//   suspensionReasonClass 都相同才可比,异类/异成因逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与成因只作标签不带价格,停职长不写死由成因类
//   标签区分。
// - 逐期登记 atRisk(期初仍在停职观察期)/discharged(该期解除)/
//   revoked(该期撤销停职转撤销许可):恒 discharged+revoked<=atRisk;
//   首期 atRisk 不得超规模 size;其后 atRisk 不得超上期剩余(在险链,
//   已解除/已撤销者不回流重复计数),超了逐期点名。累计解除+
//   累计撤销不得超 size。逐期解除率=discharged/atRisk、撤销
//   率=revoked/atRisk,atRisk 为零恒 null 不垫。声明逐期解除率
//   与重算对版,不对版逐期点名。
// - 累计解除率=累计 discharged/size、累计撤销率=累计
//   revoked/size(首次解除事件口径,非连乘);仍在停职=末完整期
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
//   与累计调查待决率上限配置注入,未注入恒 null 不垫判定,跌破/超限
//   逐期点名,不凑线。
// - 声明合并累计解除/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。
export interface LicenseSuspensionCohortPeriod {
  period: number;
  atRisk: number;
  discharged: number;
  revoked: number;
  investigationPending?: number;
  complete: boolean;
  claimedDischargeRate?: number | null;
}

export interface LicenseSuspensionCohort {
  cohortId: string;
  licenseKind: string;
  suspensionReasonClass: string;
  size: number;
  periods: LicenseSuspensionCohortPeriod[];
}

export interface LicenseSuspensionCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodDischargeRate?: number;
  minFinalCumulativeDischarge?: number;
  maxFinalCumulativeRevoked?: number;
  maxFinalCumulativeInvestigationPending?: number;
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

export interface LicenseSuspensionCohortPeriodView {
  period: number;
  atRisk: number;
  discharged: number;
  revoked: number;
  investigationPending: number;
  stillSuspended: number;
  complete: boolean;
  dischargeRate: number | null;
  revokedRate: number | null;
  investigationPendingRate: number | null;
  cumulativeDischarge: number | null;
  cumulativeRevoked: number | null;
  cumulativeInvestigationPending: number | null;
}

export interface LicenseSuspensionCohortView {
  cohortId: string;
  licenseKind: string;
  suspensionReasonClass: string;
  size: number;
  periods: LicenseSuspensionCohortPeriodView[];
  completePeriods: number;
  firstDischargeRate: number | null;
  halfDischargeAge: number | null;
  halfDischargeCensored: boolean;
  strongestDischargePeriod: number | null;
  strongestDischargeTies: number;
  finalCumulativeDischarge: number | null;
  finalCumulativeRevoked: number | null;
  finalCumulativeInvestigationPending: number | null;
  stillSuspended: number | null;
}

export interface LicenseSuspensionCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseSuspensionCohortView[];
  merged: {
    period: number; atRisk: number; discharged: number;
    revoked: number; investigationPending: number; cohorts: number;
    dischargeRate: number | null; revokedRate: number | null;
    investigationPendingRate: number | null;
    cumulativeDischarge: number | null;
    cumulativeRevoked: number | null;
    cumulativeInvestigationPending: number | null;
  }[];
  mergedCumulativeDischarge: number | null;
  ranking: { cohortId: string; cumulativeDischarge: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseSuspensionCohorts(
  cohorts: LicenseSuspensionCohort[],
  config: LicenseSuspensionCohortConfig = {},
): LicenseSuspensionCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.suspensionReasonClass) {
      throw new Error("cohortId/licenseKind/suspensionReasonClass required");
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

  const views: LicenseSuspensionCohortView[] = cohorts.map((c) => {
    let cumDischarged = 0;
    let cumRevoked = 0;
    let cumInvestigationPending = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseSuspensionCohortPeriodView[] = c.periods.map((p, idx) => {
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
        problems.push(`${c.cohortId}:suspension-exits-exceed-at-risk@${idx}`);
      }
      const stillSuspended = p.atRisk - p.discharged - p.revoked;
      const investigationPending = p.investigationPending ?? 0;
      if (!Number.isInteger(investigationPending) || investigationPending < 0) throw new Error(`bad investigationPending for ${c.cohortId}@${idx}`);
      if (investigationPending > stillSuspended) problems.push(`${c.cohortId}:investigation-pending-exceed-still-suspended@${idx}`);
      prevRemaining = stillSuspended;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const dischargeRate = p.complete && p.atRisk > 0 ? p.discharged / p.atRisk : null;
      const revokedRate = p.complete && p.atRisk > 0 ? p.revoked / p.atRisk : null;
      const investigationPendingRate = p.complete && p.atRisk > 0 ? investigationPending / p.atRisk : null;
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
      let cumulativeInvestigationPending: number | null = null;
      if (p.complete) {
        cumDischarged += p.discharged;
        cumRevoked += p.revoked;
        cumInvestigationPending += investigationPending;
        if (cumDischarged + cumRevoked > c.size) {
          problems.push(`${c.cohortId}:cumulative-suspension-exits-exceed-size@${idx}`);
        }
        cumulativeDischarge = cumDischarged / c.size;
        cumulativeRevoked = cumRevoked / c.size;
        cumulativeInvestigationPending = cumInvestigationPending / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, discharged: p.discharged,
        revoked: p.revoked, investigationPending, stillSuspended,
        complete: p.complete, dischargeRate, revokedRate, investigationPendingRate,
        cumulativeDischarge, cumulativeRevoked, cumulativeInvestigationPending,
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
    const finalCumulativeInvestigationPending = lastComplete?.cumulativeInvestigationPending ?? null;
    const stillSuspended = lastComplete ? lastComplete.stillSuspended : null;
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
      problems.push(`${c.cohortId}:final-cumulative-suspension-revoked-above-ceiling`);
    }
    if (config.maxFinalCumulativeInvestigationPending !== undefined && finalCumulativeInvestigationPending !== null
      && finalCumulativeInvestigationPending > config.maxFinalCumulativeInvestigationPending + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-investigation-pending-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      suspensionReasonClass: c.suspensionReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstDischargeRate,
      halfDischargeAge, halfDischargeCensored: halfDischargeAge === null,
      strongestDischargePeriod, strongestDischargeTies,
      finalCumulativeDischarge, finalCumulativeRevoked, finalCumulativeInvestigationPending, stillSuspended,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.suspensionReasonClass === base.suspensionReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseSuspensionCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, discharged = 0, revoked = 0, investigationPending = 0, count = 0;
    let cumDischargedTotal = 0, cumRevokedTotal = 0, cumInvestigationPendingTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; discharged += p.discharged;
        revoked += p.revoked; investigationPending += p.investigationPending; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumDischargedTotal += q.discharged;
            cumRevokedTotal += q.revoked;
            cumInvestigationPendingTotal += q.investigationPending;
          }
        }
      }
    }
    const dischargeRate = count > 0 && atRisk > 0 ? discharged / atRisk : null;
    const revokedRate = count > 0 && atRisk > 0 ? revoked / atRisk : null;
    const investigationPendingRate = count > 0 && atRisk > 0 ? investigationPending / atRisk : null;
    const cumulativeDischarge = count > 0 && sizeTotal > 0 ? cumDischargedTotal / sizeTotal : null;
    const cumulativeRevoked = count > 0 && sizeTotal > 0 ? cumRevokedTotal / sizeTotal : null;
    const cumulativeInvestigationPending = count > 0 && sizeTotal > 0 ? cumInvestigationPendingTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, discharged, revoked, investigationPending, cohorts: count,
      dischargeRate, revokedRate, investigationPendingRate, cumulativeDischarge, cumulativeRevoked, cumulativeInvestigationPending,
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

  const ranking: LicenseSuspensionCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeDischarge: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.suspensionReasonClass !== base.suspensionReasonClass) {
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
    v.cohortId, v.licenseKind, v.suspensionReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.discharged, p.revoked, p.investigationPending, p.complete]),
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

export function assertLicenseSuspensionCohortsPassed(
  cohorts: LicenseSuspensionCohort[],
  config: LicenseSuspensionCohortConfig = {},
): LicenseSuspensionCohortSummary {
  const summary = summarizeLicenseSuspensionCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-suspension-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
