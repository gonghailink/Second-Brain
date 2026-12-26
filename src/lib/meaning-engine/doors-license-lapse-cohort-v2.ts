// 意义引擎许可失效队列二版片 · 新功能(liudi-new-s4w166-1225)
//
// 定版口径:
// - 本片只定许可失效队列二版 license-lapse-cohort-v2 口径模型,
//   不真收费、不真失效/恢复处置、不真追踪被许可方、不碰 D1、
//   不部署。金额/许可密钥原文不出现不计算,price=null。默认关
//   fail-closed。
// - 与一版分工:一版管三对齐、毛/净失效分账、恢复单列、首期/
//   过半/最强;二版补五件——四对齐(加客群段 segment)、恢复待
//   决分账、替代恢复分账、净失效率风险分布、新门槛。判定备齐
//   ≠已真失效≠已收费≠已送达,不产生权益。
// - 四对齐才可比:许可类 licenseKind+期限类 termClass+宽限类
//   graceClass+客群段 segment 都相同才进合并与排名,异段
//   incomparable-segment 排除点名、合并混口径 mixed-cohorts
//   点名,缺段判 invalid 点名。标签只作标签不带价格,期限/宽限
//   长不写死。
// - 逐期 atRisk/lapsed/reinstated 照一版:恒 lapsed<=atRisk<=
//   size,atRisk 不超 size-此前累计净失效,本期 reinstated 不超
//   截至本期累计毛失效减此前累计恢复,累计毛失效不超 size;毛
//   失效与净失效 netLapsed=lapsed-reinstated 分开报,恢复不抹
//   毛失效。逐期毛/净率 atRisk 零恒 null,censored 率与累计恒
//   null 且其后 complete 恒挡,声明净率重算对版。
// - 恢复待决 reinstatementPending:已净失效中已申请恢复待决的
//   存量,仍计入净失效、不算已恢复也不算定案失效,恒
//   reinstatementPending<=累计净失效存量,超了逐期点名;逐期
//   待决率=待决/size 重算,末期待决率上限未注入不垫判定、超
//   限点名(防靠恢复久拖把失效藏成待决还报低净失效)。
// - 替代恢复分账:downgradedReinstated/pausedReinstated 逐期
//   可报,报了必须两件齐且和不超当期 reinstated,不齐/超界逐
//   期点名;没报恒 null 不猜,覆盖率如实报,合并替代占比按已
//   报完整期加权。降级/暂停恢复永不冒充原许可恢复、永不冲抵
//   毛/净失效曲线。
// - 风险分布:净失效率中位数(偶数取中间两数均值)、波动=总体
//   标准差、零净失效最长连串(只数完整期)、净失效集中度=逐期
//   净失效量平方和/累计净失效平方;无有效数据/累计净失效非正
//   恒 null 不垫。新门槛(替代占比/波动/集中度/末期待决率上
//   限)未注入不垫判定,注入超限逐件点名。
// - 累计净失效率=(累计毛失效-累计恢复)/size(非连乘);首期净
//   率单列,过半年龄未过半 censored null 不外推,最强期并列取
//   最早点名并列数。合并按年龄加权不简单平均;同年龄比较累计
//   净失效低靠前、并列同名次、极差对版,未完整/异类/异期限/
//   异宽限/异段排除点名。
// - 样本/成熟门未配置不下结论;逐期毛风险/末期累计净失效上限
//   未注入不垫判定,超限点名。声明合并累计净/指纹(FNV-1a 明标
//   不冒充签名)重算全等,空批恒不通过,原文标识/金额/密钥恒
//   挡。默认关 fail-closed,关着判定照常、passed 恒 false、
//   断言抛。

export interface LicenseLapseCohortV2Period {
  period: number;
  atRisk: number;
  lapsed: number;
  reinstated?: number;
  reinstatementPending?: number;
  downgradedReinstated?: number;
  pausedReinstated?: number;
  complete: boolean;
  claimedNetRate?: number | null;
}

export interface LicenseLapseCohortV2 {
  cohortId: string;
  licenseKind: string;
  termClass: string;
  graceClass: string;
  segment?: string;
  size: number;
  periods: LicenseLapseCohortV2Period[];
}

export interface LicenseLapseCohortV2Config {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodGrossRate?: number;
  maxFinalCumulativeNet?: number;
  maxFinalReinstatementPendingRate?: number;
  maxSubstituteShare?: number;
  maxVolatility?: number;
  maxConcentration?: number;
  compareAge?: number;
  claimedMergedCumulativeNet?: number | null;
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

export interface LicenseLapseCohortV2PeriodView {
  period: number;
  atRisk: number;
  lapsed: number;
  reinstated: number;
  netLapsed: number;
  reinstatementPending: number;
  downgradedReinstated: number | null;
  pausedReinstated: number | null;
  substituteReinstated: number | null;
  complete: boolean;
  grossRate: number | null;
  netRate: number | null;
  pendingRate: number | null;
  cumulativeNet: number | null;
}

export interface LicenseLapseCohortV2View {
  cohortId: string;
  licenseKind: string;
  termClass: string;
  graceClass: string;
  segment: string | null;
  size: number;
  periods: LicenseLapseCohortV2PeriodView[];
  completePeriods: number;
  firstNetRate: number | null;
  halfAge: number | null;
  halfCensored: boolean;
  strongestPeriod: number | null;
  strongestTies: number;
  finalCumulativeNet: number | null;
  finalPendingRate: number | null;
  substituteShare: number | null;
  substituteCoverage: number | null;
  medianNetRate: number | null;
  volatility: number | null;
  longestZeroNetStreak: number;
  concentration: number | null;
}

export interface LicenseLapseCohortV2Summary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseLapseCohortV2View[];
  merged: {
    period: number; atRisk: number; lapsed: number; reinstated: number;
    netLapsed: number; reinstatementPending: number; cohorts: number;
    grossRate: number | null; netRate: number | null;
    pendingRate: number | null; cumulativeNet: number | null;
    substituteShare: number | null; substituteCoverage: number | null;
  }[];
  mergedCumulativeNet: number | null;
  ranking: { cohortId: string; cumulativeNet: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseLapseCohortV2s(
  cohorts: LicenseLapseCohortV2[],
  config: LicenseLapseCohortV2Config = {},
): LicenseLapseCohortV2Summary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.termClass || !c.graceClass) {
      throw new Error("cohortId/licenseKind/termClass/graceClass required");
    }
    if (seen.has(c.cohortId)) throw new Error(`duplicate cohort ${c.cohortId}`);
    seen.add(c.cohortId);
    if (!Number.isInteger(c.size) || c.size <= 0) {
      throw new Error(`bad size for ${c.cohortId}`);
    }
    if (!Array.isArray(c.periods) || c.periods.length === 0) {
      throw new Error(`periods required for ${c.cohortId}`);
    }
    if (!c.segment) problems.push(`${c.cohortId}:missing-segment`);
  }
  if (cohorts.length === 0) problems.push("empty-batch");

  const views: LicenseLapseCohortV2View[] = cohorts.map((c) => {
    let cumLapsed = 0;
    let cumReinstated = 0;
    let seenCensored = false;
    const periods: LicenseLapseCohortV2PeriodView[] = c.periods.map((p, idx) => {
      const reinstated = p.reinstated ?? 0;
      const pending = p.reinstatementPending ?? 0;
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["lapsed", p.lapsed], ["reinstated", reinstated], ["reinstatementPending", pending]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      const netBefore = cumLapsed - cumReinstated;
      if (p.atRisk > c.size) problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      if (p.atRisk > c.size - netBefore) problems.push(`${c.cohortId}:at-risk-exceeds-unlapsed@${idx}`);
      if (p.lapsed > p.atRisk) problems.push(`${c.cohortId}:lapsed-exceeds-at-risk@${idx}`);
      cumLapsed += p.lapsed;
      if (cumLapsed > c.size) problems.push(`${c.cohortId}:cumulative-lapsed-exceeds-size@${idx}`);
      if (reinstated > cumLapsed - cumReinstated) {
        problems.push(`${c.cohortId}:reinstated-exceeds-lapsed@${idx}`);
      }
      cumReinstated += reinstated;
      const netLapsed = p.lapsed - reinstated;
      const netStock = cumLapsed - cumReinstated;
      if (pending > netStock) {
        problems.push(`${c.cohortId}:reinstatement-pending-exceeds-net-lapsed@${idx}`);
      }
      // 替代恢复:报了必须两件齐且和不超 reinstated
      let downgraded: number | null = null;
      let paused: number | null = null;
      let substitute: number | null = null;
      const hasDown = p.downgradedReinstated !== undefined;
      const hasPaused = p.pausedReinstated !== undefined;
      if (hasDown !== hasPaused) {
        problems.push(`${c.cohortId}:substitute-reinstatement-incomplete@${idx}`);
      } else if (hasDown && hasPaused) {
        downgraded = p.downgradedReinstated as number;
        paused = p.pausedReinstated as number;
        for (const [name, v] of [["downgradedReinstated", downgraded], ["pausedReinstated", paused]] as const) {
          if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
        }
        substitute = downgraded + paused;
        if (substitute > reinstated) {
          problems.push(`${c.cohortId}:substitute-reinstatement-exceeds-reinstated@${idx}`);
        }
      }
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const grossRate = p.complete && p.atRisk > 0 ? p.lapsed / p.atRisk : null;
      const netRate = p.complete && p.atRisk > 0 ? netLapsed / p.atRisk : null;
      const pendingRate = p.complete ? pending / c.size : null;
      if (p.claimedNetRate !== undefined && p.claimedNetRate !== null) {
        if (netRate === null || Math.abs(p.claimedNetRate - netRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-net-rate-mismatch@${idx}`);
        }
      }
      if (config.maxPeriodGrossRate !== undefined && grossRate !== null
        && grossRate > config.maxPeriodGrossRate + EPS) {
        problems.push(`${c.cohortId}:period-gross-rate-above-cap@${idx}`);
      }
      const cumulativeNet = p.complete ? netStock / c.size : null;
      return {
        period: p.period, atRisk: p.atRisk, lapsed: p.lapsed,
        reinstated, netLapsed, reinstatementPending: pending,
        downgradedReinstated: downgraded, pausedReinstated: paused,
        substituteReinstated: substitute, complete: p.complete,
        grossRate, netRate, pendingRate, cumulativeNet,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstNetRate = periods[0]?.netRate ?? null;
    let halfAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeNet !== null && p.cumulativeNet >= 0.5 - EPS) { halfAge = p.period; break; }
    }
    let strongestPeriod: number | null = null;
    let strongestTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.grossRate === null) continue;
      if (p.grossRate > strongestRate + EPS) { strongestRate = p.grossRate; strongestPeriod = p.period; strongestTies = 1; }
      else if (Math.abs(p.grossRate - strongestRate) <= EPS) strongestTies++;
    }
    const finalCumulativeNet = completeViews.length
      ? completeViews[completeViews.length - 1].cumulativeNet
      : null;
    const finalPendingRate = completeViews.length
      ? completeViews[completeViews.length - 1].pendingRate
      : null;
    // 替代恢复占比/覆盖率(只数完整期)
    let subReported = 0;
    let subTotal = 0;
    let subBase = 0;
    for (const p of completeViews) {
      if (p.substituteReinstated !== null) {
        subReported++;
        subTotal += p.substituteReinstated;
        subBase += p.reinstated;
      }
    }
    const substituteCoverage = completeViews.length ? subReported / completeViews.length : null;
    const substituteShare = subReported > 0 && subBase > 0 ? subTotal / subBase : null;
    // 风险分布
    const netRates = completeViews
      .map((p) => p.netRate)
      .filter((r): r is number => r !== null);
    let medianNetRate: number | null = null;
    let volatility: number | null = null;
    if (netRates.length) {
      const sorted = [...netRates].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      medianNetRate = sorted.length % 2
        ? sorted[mid]
        : (sorted[mid - 1] + sorted[mid]) / 2;
      const mean = netRates.reduce((s, r) => s + r, 0) / netRates.length;
      volatility = Math.sqrt(
        netRates.reduce((s, r) => s + (r - mean) ** 2, 0) / netRates.length,
      );
    }
    let longestZeroNetStreak = 0;
    let streak = 0;
    for (const p of completeViews) {
      streak = p.netLapsed === 0 ? streak + 1 : 0;
      longestZeroNetStreak = Math.max(longestZeroNetStreak, streak);
    }
    const cumNetTotal = completeViews.reduce((s, p) => s + p.netLapsed, 0);
    const concentration = cumNetTotal > 0
      ? completeViews.reduce((s, p) => s + p.netLapsed ** 2, 0) / cumNetTotal ** 2
      : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.maxFinalCumulativeNet !== undefined && finalCumulativeNet !== null
      && finalCumulativeNet > config.maxFinalCumulativeNet + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-above-cap`);
    }
    if (config.maxFinalReinstatementPendingRate !== undefined && finalPendingRate !== null
      && finalPendingRate > config.maxFinalReinstatementPendingRate + EPS) {
      problems.push(`${c.cohortId}:final-pending-rate-above-cap`);
    }
    if (config.maxSubstituteShare !== undefined && substituteShare !== null
      && substituteShare > config.maxSubstituteShare + EPS) {
      problems.push(`${c.cohortId}:substitute-share-above-cap`);
    }
    if (config.maxVolatility !== undefined && volatility !== null
      && volatility > config.maxVolatility + EPS) {
      problems.push(`${c.cohortId}:volatility-above-cap`);
    }
    if (config.maxConcentration !== undefined && concentration !== null
      && concentration > config.maxConcentration + EPS) {
      problems.push(`${c.cohortId}:concentration-above-cap`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind, termClass: c.termClass,
      graceClass: c.graceClass, segment: c.segment ?? null, size: c.size, periods,
      completePeriods: completeViews.length,
      firstNetRate, halfAge, halfCensored: halfAge === null,
      strongestPeriod, strongestTies, finalCumulativeNet, finalPendingRate,
      substituteShare, substituteCoverage, medianNetRate, volatility,
      longestZeroNetStreak, concentration,
    };
  });

  const base = views[0];
  const sameIdentity = (v: LicenseLapseCohortV2View) => base
    && v.licenseKind === base.licenseKind
    && v.termClass === base.termClass
    && v.graceClass === base.graceClass
    && v.segment !== null
    && v.segment === base.segment;
  const comparable = base
    ? views.filter((v) => {
        if (sameIdentity(v)) return true;
        const segOnly = v.licenseKind === base.licenseKind
          && v.termClass === base.termClass
          && v.graceClass === base.graceClass;
        excluded.push(segOnly
          ? `${v.cohortId}:incomparable-segment`
          : `${v.cohortId}:incomparable`);
        return false;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseLapseCohortV2Summary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, lapsed = 0, reinstated = 0, pending = 0, count = 0;
    let cumNetTotal = 0, sizeTotal = 0;
    let subReported = 0, subTotal = 0, subBase = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; lapsed += p.lapsed; reinstated += p.reinstated;
        pending += p.reinstatementPending; count++;
        sizeTotal += v.size;
        cumNetTotal += v.periods.slice(0, age + 1)
          .filter((q) => q.complete)
          .reduce((s, q) => s + q.netLapsed, 0);
        if (p.substituteReinstated !== null) {
          subReported++;
          subTotal += p.substituteReinstated;
          subBase += p.reinstated;
        }
      }
    }
    const netLapsed = lapsed - reinstated;
    merged.push({
      period: age, atRisk, lapsed, reinstated, netLapsed,
      reinstatementPending: pending, cohorts: count,
      grossRate: count > 0 && atRisk > 0 ? lapsed / atRisk : null,
      netRate: count > 0 && atRisk > 0 ? netLapsed / atRisk : null,
      pendingRate: count > 0 && sizeTotal > 0 ? pending / sizeTotal : null,
      cumulativeNet: count > 0 && sizeTotal > 0 ? cumNetTotal / sizeTotal : null,
      substituteShare: subReported > 0 && subBase > 0 ? subTotal / subBase : null,
      substituteCoverage: count > 0 ? subReported / count : null,
    });
  }
  const mergedCumulativeNet = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeNet !== null)?.cumulativeNet ?? null
    : null;
  if (config.claimedMergedCumulativeNet !== undefined && config.claimedMergedCumulativeNet !== null) {
    if (mergedCumulativeNet === null
      || Math.abs(config.claimedMergedCumulativeNet - mergedCumulativeNet) > EPS) {
      problems.push("claimed-merged-cumulative-mismatch");
    }
  }

  const ranking: LicenseLapseCohortV2Summary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeNet: number }[] = [];
    for (const v of views) {
      if (!sameIdentity(v)) {
        const segOnly = v.licenseKind === base.licenseKind
          && v.termClass === base.termClass
          && v.graceClass === base.graceClass;
        excluded.push(segOnly
          ? `${v.cohortId}:compare-excluded-incomparable-segment`
          : `${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeNet === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeNet: p.cumulativeNet });
    }
    entries.sort((a, b) => a.cumulativeNet - b.cumulativeNet);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeNet - e.cumulativeNet) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeNet))
        - Math.min(...entries.map((e) => e.cumulativeNet));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.termClass, v.graceClass, v.segment, v.size,
    v.periods.map((p) => [
      p.period, p.atRisk, p.lapsed, p.reinstated, p.reinstatementPending,
      p.downgradedReinstated, p.pausedReinstated, p.complete,
    ]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeNet, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseLapseCohortV2sPassed(
  cohorts: LicenseLapseCohortV2[],
  config: LicenseLapseCohortV2Config = {},
): LicenseLapseCohortV2Summary {
  const summary = summarizeLicenseLapseCohortV2s(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-lapse-cohort-v2 not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
