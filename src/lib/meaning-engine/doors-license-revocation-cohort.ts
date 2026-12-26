// 意义引擎许可撤销队列片 · 新功能(liudi-new-s4w153-1225)
//
// 定版口径:
// - 本片只定许可撤销队列 license-revocation-cohort 口径模型,
//   不真收费、不真撤销/恢复处置、不真联系被许可方、不真追踪用户、
//   不碰 D1、不部署。金额/许可密钥原文不出现不计算,price=null。
//   默认关 fail-closed。
// - 与停职/假释/留用队列分工:停职管许可效力暂停待调查;假释管
//   暂停后附条件提前恢复;留用管附条件继续使用后转正;本片管
//   多批已被撤销(许可已被撤销、不得执业、待申诉/复核或定案,
//   未恢复也未定案)的许可按撤销年龄(第几个撤销观察期)对齐的
//   恢复曲线——逐期恢复率(申诉成立/复核后恢复许可)、逐期定案率
//   (撤销定案不可逆)、累计恢复率、首期恢复率、何时累计恢复过半、
//   哪期恢复最强、末期仍在撤销多少。定案单列分账不冒充恢复;
//   恢复后再次被撤销不冲抵毛恢复曲线,也不冒充从未恢复;撤销
//   不冒充无条件许可、也不冒充许可从未存在。申诉待决
//   appealPending 单列:待决者仍在撤销、不算恢复也不算定案,恒
//   appealPending<=仍在撤销,累计申诉待决率超上限注入才判定
//   (防靠申诉久拖把撤销拖成事实定案还报恢复,待决不冲抵毛曲线)。
//   判定备齐≠已真撤销/恢复≠已收费≠已送达,不产生权益,撤销
//   裁定与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与撤销成因类
//   revocationReasonClass 都相同才可比,异类/异成因逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与成因只作标签不带价格,撤销观察长不写死由
//   成因类标签区分。
// - 逐期登记 atRisk(期初仍在撤销观察期)/reinstated(该期恢复)/
//   finalized(该期定案):恒 reinstated+finalized<=atRisk;
//   首期 atRisk 不得超规模 size;其后 atRisk 不得超上期剩余(在险链,
//   已恢复/已定案者不回流重复计数),超了逐期点名。累计恢复+
//   累计定案不得超 size。逐期恢复率=reinstated/atRisk、定案
//   率=finalized/atRisk,atRisk 为零恒 null 不垫。声明逐期恢复率
//   与重算对版,不对版逐期点名。
// - 累计恢复率=累计 reinstated/size、累计定案率=累计
//   finalized/size(首次恢复事件口径,非连乘);仍在撤销=末完整期
//   atRisk-reinstated-finalized 如实报,不冒充恢复也不冒充定案。
//   censored 期率与累计恒 null。完整期前缀:period 从 0 连续不跳期,
//   一旦某期未走完(censored),其后不得再报 complete。
// - 首期恢复率=第 0 期恢复率单列;过半年龄=首个完整期累计恢复率
//   >=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强恢复期=
//   完整期恢复率最大者,并列取最早并点名并列数;无完整期或恢复率
//   全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列合计再算率,不简单平均;合并
//   累计率=截至该年龄完整队列累计合计/该年龄参与队列规模合计;该
//   年龄无完整队列或 atRisk 合计为零合并逐期率恒 null。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且双
//   对齐的队列,未完整/异类/异成因逐件点名排除;累计恢复率高者靠
//   前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期恢复率下限、末完整期累计恢复率下限、累计定案率
//   与累计申诉待决率上限配置注入,未注入恒 null 不垫判定,跌破/超限
//   逐期点名,不凑线。
// - 声明合并累计恢复/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。
export interface LicenseRevocationCohortPeriod {
  period: number;
  atRisk: number;
  reinstated: number;
  finalized: number;
  appealPending?: number;
  complete: boolean;
  claimedReinstatementRate?: number | null;
}

export interface LicenseRevocationCohort {
  cohortId: string;
  licenseKind: string;
  revocationReasonClass: string;
  size: number;
  periods: LicenseRevocationCohortPeriod[];
}

export interface LicenseRevocationCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodReinstatementRate?: number;
  minFinalCumulativeReinstatement?: number;
  maxFinalCumulativeFinalized?: number;
  maxFinalCumulativeAppealPending?: number;
  compareAge?: number;
  claimedMergedCumulativeReinstatement?: number | null;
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

export interface LicenseRevocationCohortPeriodView {
  period: number;
  atRisk: number;
  reinstated: number;
  finalized: number;
  appealPending: number;
  stillRevoked: number;
  complete: boolean;
  reinstatementRate: number | null;
  finalizedRate: number | null;
  appealPendingRate: number | null;
  cumulativeReinstatement: number | null;
  cumulativeFinalized: number | null;
  cumulativeAppealPending: number | null;
}

export interface LicenseRevocationCohortView {
  cohortId: string;
  licenseKind: string;
  revocationReasonClass: string;
  size: number;
  periods: LicenseRevocationCohortPeriodView[];
  completePeriods: number;
  firstReinstatementRate: number | null;
  halfReinstatementAge: number | null;
  halfReinstatementCensored: boolean;
  strongestReinstatementPeriod: number | null;
  strongestReinstatementTies: number;
  finalCumulativeReinstatement: number | null;
  finalCumulativeFinalized: number | null;
  finalCumulativeAppealPending: number | null;
  stillRevoked: number | null;
}

export interface LicenseRevocationCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseRevocationCohortView[];
  merged: {
    period: number; atRisk: number; reinstated: number;
    finalized: number; appealPending: number; cohorts: number;
    reinstatementRate: number | null; finalizedRate: number | null;
    appealPendingRate: number | null;
    cumulativeReinstatement: number | null;
    cumulativeFinalized: number | null;
    cumulativeAppealPending: number | null;
  }[];
  mergedCumulativeReinstatement: number | null;
  ranking: { cohortId: string; cumulativeReinstatement: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseRevocationCohorts(
  cohorts: LicenseRevocationCohort[],
  config: LicenseRevocationCohortConfig = {},
): LicenseRevocationCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.revocationReasonClass) {
      throw new Error("cohortId/licenseKind/revocationReasonClass required");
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

  const views: LicenseRevocationCohortView[] = cohorts.map((c) => {
    let cumReinstated = 0;
    let cumFinalized = 0;
    let cumAppealPending = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseRevocationCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["reinstated", p.reinstated], ["finalized", p.finalized]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.reinstated + p.finalized > p.atRisk) {
        problems.push(`${c.cohortId}:revocation-exits-exceed-at-risk@${idx}`);
      }
      const stillRevoked = p.atRisk - p.reinstated - p.finalized;
      const appealPending = p.appealPending ?? 0;
      if (!Number.isInteger(appealPending) || appealPending < 0) throw new Error(`bad appealPending for ${c.cohortId}@${idx}`);
      if (appealPending > stillRevoked) problems.push(`${c.cohortId}:appeal-pending-exceed-still-finalized@${idx}`);
      prevRemaining = stillRevoked;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const reinstatementRate = p.complete && p.atRisk > 0 ? p.reinstated / p.atRisk : null;
      const finalizedRate = p.complete && p.atRisk > 0 ? p.finalized / p.atRisk : null;
      const appealPendingRate = p.complete && p.atRisk > 0 ? appealPending / p.atRisk : null;
      if (p.claimedReinstatementRate !== undefined && p.claimedReinstatementRate !== null) {
        if (reinstatementRate === null || Math.abs(p.claimedReinstatementRate - reinstatementRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-reinstatement-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodReinstatementRate !== undefined && reinstatementRate !== null
        && reinstatementRate < config.minPeriodReinstatementRate - EPS) {
        problems.push(`${c.cohortId}:period-reinstatement-rate-below-floor@${idx}`);
      }
      let cumulativeReinstatement: number | null = null;
      let cumulativeFinalized: number | null = null;
      let cumulativeAppealPending: number | null = null;
      if (p.complete) {
        cumReinstated += p.reinstated;
        cumFinalized += p.finalized;
        cumAppealPending += appealPending;
        if (cumReinstated + cumFinalized > c.size) {
          problems.push(`${c.cohortId}:cumulative-revocation-exits-exceed-size@${idx}`);
        }
        cumulativeReinstatement = cumReinstated / c.size;
        cumulativeFinalized = cumFinalized / c.size;
        cumulativeAppealPending = cumAppealPending / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, reinstated: p.reinstated,
        finalized: p.finalized, appealPending, stillRevoked,
        complete: p.complete, reinstatementRate, finalizedRate, appealPendingRate,
        cumulativeReinstatement, cumulativeFinalized, cumulativeAppealPending,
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
    const finalCumulativeFinalized = lastComplete?.cumulativeFinalized ?? null;
    const finalCumulativeAppealPending = lastComplete?.cumulativeAppealPending ?? null;
    const stillRevoked = lastComplete ? lastComplete.stillRevoked : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeReinstatement !== undefined && finalCumulativeReinstatement !== null
      && finalCumulativeReinstatement < config.minFinalCumulativeReinstatement - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-reinstatement-below-floor`);
    }
    if (config.maxFinalCumulativeFinalized !== undefined && finalCumulativeFinalized !== null
      && finalCumulativeFinalized > config.maxFinalCumulativeFinalized + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-revocation-finalized-above-ceiling`);
    }
    if (config.maxFinalCumulativeAppealPending !== undefined && finalCumulativeAppealPending !== null
      && finalCumulativeAppealPending > config.maxFinalCumulativeAppealPending + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-appeal-pending-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      revocationReasonClass: c.revocationReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstReinstatementRate,
      halfReinstatementAge, halfReinstatementCensored: halfReinstatementAge === null,
      strongestReinstatementPeriod, strongestReinstatementTies,
      finalCumulativeReinstatement, finalCumulativeFinalized, finalCumulativeAppealPending, stillRevoked,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.revocationReasonClass === base.revocationReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseRevocationCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, reinstated = 0, finalized = 0, appealPending = 0, count = 0;
    let cumReinstatedTotal = 0, cumFinalizedTotal = 0, cumAppealPendingTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; reinstated += p.reinstated;
        finalized += p.finalized; appealPending += p.appealPending; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumReinstatedTotal += q.reinstated;
            cumFinalizedTotal += q.finalized;
            cumAppealPendingTotal += q.appealPending;
          }
        }
      }
    }
    const reinstatementRate = count > 0 && atRisk > 0 ? reinstated / atRisk : null;
    const finalizedRate = count > 0 && atRisk > 0 ? finalized / atRisk : null;
    const appealPendingRate = count > 0 && atRisk > 0 ? appealPending / atRisk : null;
    const cumulativeReinstatement = count > 0 && sizeTotal > 0 ? cumReinstatedTotal / sizeTotal : null;
    const cumulativeFinalized = count > 0 && sizeTotal > 0 ? cumFinalizedTotal / sizeTotal : null;
    const cumulativeAppealPending = count > 0 && sizeTotal > 0 ? cumAppealPendingTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, reinstated, finalized, appealPending, cohorts: count,
      reinstatementRate, finalizedRate, appealPendingRate, cumulativeReinstatement, cumulativeFinalized, cumulativeAppealPending,
    });
  }
  const mergedCumulativeReinstatement = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeReinstatement !== null)?.cumulativeReinstatement ?? null
    : null;
  if (config.claimedMergedCumulativeReinstatement !== undefined
    && config.claimedMergedCumulativeReinstatement !== null) {
    if (mergedCumulativeReinstatement === null
      || Math.abs(config.claimedMergedCumulativeReinstatement - mergedCumulativeReinstatement) > EPS) {
      problems.push("claimed-merged-cumulative-reinstatement-mismatch");
    }
  }

  const ranking: LicenseRevocationCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeReinstatement: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.revocationReasonClass !== base.revocationReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeReinstatement === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeReinstatement: p.cumulativeReinstatement });
    }
    entries.sort((a, b) => b.cumulativeReinstatement - a.cumulativeReinstatement);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeReinstatement - e.cumulativeReinstatement) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeReinstatement))
        - Math.min(...entries.map((e) => e.cumulativeReinstatement));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.revocationReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.reinstated, p.finalized, p.appealPending, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeReinstatement, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseRevocationCohortsPassed(
  cohorts: LicenseRevocationCohort[],
  config: LicenseRevocationCohortConfig = {},
): LicenseRevocationCohortSummary {
  const summary = summarizeLicenseRevocationCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-revocation-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
