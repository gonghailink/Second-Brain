// 意义引擎许可发回队列二版片 · 新功能(liudi-new-s4w172-1225)
//
// 定版口径:
// - 本片只定许可发回队列二版 license-remand-cohort-v2 口径模型,
//   不真收费、不真发回/重审/改判、不真通知当事人、不碰 D1、不
//   部署。金额/许可密钥原文不出现不计算,price=null。默认关
//   fail-closed。同名先查:无一版亦无二版,本片为首建二版口径。
// - 与相邻分工:申诉队列管申诉准予/驳回/撤回裁决曲线,听证队
//   列管听证本身;本片管多批发回重审许可按发回年龄对齐的重审
//   曲线——重审改判(reversed,原决定被推翻)与再维持
//   (reaffirmed,原决定重审后仍维持)与撤回(withdrawn)三账分
//   开,撤回不冒充改判也不冒充再维持,重审待决不冒充已裁,二
//   次发回不冒充改判。判定备齐≠已真重审≠已收费≠已送达,不
//   产生权益。
// - 四对齐才可比:许可类 licenseKind+发回成因类
//   remandReasonClass+重审类 forumClass+客群段 segment 都相同
//   才进合并与排名,异段 incomparable-segment 排除点名、合并混
//   口径 mixed-cohorts 点名,缺段判 invalid 点名。标签只作标签
//   不带价格,重审期限不写死。
// - 逐期 atRisk/reversed/reaffirmed/withdrawn:atRisk 为期初待
//   重审发回存量,恒 reversed+reaffirmed+withdrawn<=atRisk<=
//   size,atRisk 不超 size-此前累计已决,累计已决不超 size(回
//   流点名)。改判率=reversed/atRisk、再维持率=
//   reaffirmed/atRisk、结案率=已决/atRisk 分开报,atRisk 零恒
//   null,censored 率与累计恒 null 且其后 complete 恒挡,声明
//   改判率重算对版。
// - 重审待决 rehearingPending:已排期重审未裁的存量,仍计入待
//   决存量之内对账、不算已改判也不算已再维持,恒
//   rehearingPending<=size-累计已决,超了逐期点名;逐期重审待
//   决率=待决/size 重算,末期重审待决率上限未注入不垫判定、超
//   限点名(防靠久拖重审把未裁藏成待决还报低再维持)。
// - 替代改判分账:partialReversal(部分改判)/secondRemand(二
//   次发回)逐期可报,报了必须两件齐且和不超当期 reversed,不
//   齐/超界逐期点名;没报恒 null 不猜,覆盖率如实报,合并替代
//   占比按已报完整期加权。部分改判/二次发回永不冒充全改判、
//   永不冲抵改判/再维持曲线,二次发回不重置发回年龄冒充新批。
// - 风险分布:改判率中位数(偶数取中间两数均值)、波动=总体标
//   准差、零改判最长连串(只数完整期)、改判集中度=逐期改判
//   量平方和/累计改判平方;无有效数据/累计改判零恒 null 不
//   垫。新门槛(替代占比/波动/集中度/末期重审待决率上限)未注
//   入不垫判定,注入超限逐件点名。
// - 累计改判率=累计改判/size、累计结案率=累计已决/size(非连
//   乘);首期改判率单列,过半年龄未过半 censored null 不外
//   推,最强改判期并列取最早点名并列数。合并按年龄加权不简单
//   平均;同年龄比较累计改判高靠前、并列同名次、极差对版,未
//   完整/异类/异成因/异重审/异段排除点名。
// - 样本/成熟门未配置不下结论;逐期再维持率/末期累计改判下限
//   未注入不垫判定,超限/跌破点名。声明合并累计改判/指纹
//   (FNV-1a 明标不冒充签名)重算全等,空批恒不通过,原文标识/
//   金额/密钥恒挡。默认关 fail-closed,关着判定照常、passed 恒
//   false、断言抛。

export interface LicenseRemandCohortV2Period {
  period: number;
  atRisk: number;
  reversed: number;
  reaffirmed: number;
  withdrawn?: number;
  rehearingPending?: number;
  partialReversal?: number;
  secondRemand?: number;
  complete: boolean;
  claimedReversalRate?: number | null;
}

export interface LicenseRemandCohortV2 {
  cohortId: string;
  licenseKind: string;
  remandReasonClass: string;
  forumClass: string;
  segment?: string;
  size: number;
  periods: LicenseRemandCohortV2Period[];
}

export interface LicenseRemandCohortV2Config {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodReaffirmedRate?: number;
  minFinalCumulativeReversed?: number;
  maxFinalRehearingPendingRate?: number;
  maxSubstituteShare?: number;
  maxVolatility?: number;
  maxConcentration?: number;
  compareAge?: number;
  claimedMergedCumulativeReversed?: number | null;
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

export interface LicenseRemandCohortV2PeriodView {
  period: number;
  atRisk: number;
  reversed: number;
  reaffirmed: number;
  withdrawn: number;
  resolved: number;
  rehearingPending: number;
  partialReversal: number | null;
  secondRemand: number | null;
  substituteReversed: number | null;
  complete: boolean;
  reversalRate: number | null;
  reaffirmedRate: number | null;
  resolutionRate: number | null;
  rehearingPendingRate: number | null;
  cumulativeReversed: number | null;
  cumulativeResolved: number | null;
}

export interface LicenseRemandCohortV2View {
  cohortId: string;
  licenseKind: string;
  remandReasonClass: string;
  forumClass: string;
  segment: string | null;
  size: number;
  periods: LicenseRemandCohortV2PeriodView[];
  completePeriods: number;
  firstReversalRate: number | null;
  halfAge: number | null;
  halfCensored: boolean;
  strongestPeriod: number | null;
  strongestTies: number;
  finalCumulativeReversed: number | null;
  finalCumulativeResolved: number | null;
  finalRehearingPendingRate: number | null;
  substituteShare: number | null;
  substituteCoverage: number | null;
  medianReversalRate: number | null;
  volatility: number | null;
  longestZeroReversalStreak: number;
  concentration: number | null;
}

export interface LicenseRemandCohortV2Summary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseRemandCohortV2View[];
  merged: {
    period: number; atRisk: number; reversed: number; reaffirmed: number;
    withdrawn: number; resolved: number; rehearingPending: number;
    cohorts: number; reversalRate: number | null; reaffirmedRate: number | null;
    resolutionRate: number | null; rehearingPendingRate: number | null;
    cumulativeReversed: number | null; cumulativeResolved: number | null;
    substituteShare: number | null; substituteCoverage: number | null;
  }[];
  mergedCumulativeReversed: number | null;
  ranking: { cohortId: string; cumulativeReversed: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseRemandCohortV2s(
  cohorts: LicenseRemandCohortV2[],
  config: LicenseRemandCohortV2Config = {},
): LicenseRemandCohortV2Summary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.remandReasonClass || !c.forumClass) {
      throw new Error("cohortId/licenseKind/remandReasonClass/forumClass required");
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

  const views: LicenseRemandCohortV2View[] = cohorts.map((c) => {
    let cumReversed = 0;
    let cumResolved = 0;
    let seenCensored = false;
    const periods: LicenseRemandCohortV2PeriodView[] = c.periods.map((p, idx) => {
      const withdrawn = p.withdrawn ?? 0;
      const rehearingPending = p.rehearingPending ?? 0;
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["reversed", p.reversed], ["reaffirmed", p.reaffirmed], ["withdrawn", withdrawn], ["rehearingPending", rehearingPending]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      const resolved = p.reversed + p.reaffirmed + withdrawn;
      if (p.atRisk > c.size) problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      if (p.atRisk > c.size - cumResolved) problems.push(`${c.cohortId}:at-risk-exceeds-unresolved@${idx}`);
      if (resolved > p.atRisk) problems.push(`${c.cohortId}:resolved-exceeds-at-risk@${idx}`);
      cumReversed += p.reversed;
      cumResolved += resolved;
      if (cumResolved > c.size) problems.push(`${c.cohortId}:cumulative-resolved-exceeds-size@${idx}`);
      if (rehearingPending > c.size - cumResolved) {
        problems.push(`${c.cohortId}:rehearing-pending-exceeds-unresolved@${idx}`);
      }
      let partial: number | null = null;
      let secondRemand: number | null = null;
      let substitute: number | null = null;
      const hasPartial = p.partialReversal !== undefined;
      const hasRemanded = p.secondRemand !== undefined;
      if (hasPartial !== hasRemanded) {
        problems.push(`${c.cohortId}:substitute-reversal-incomplete@${idx}`);
      } else if (hasPartial && hasRemanded) {
        partial = p.partialReversal as number;
        secondRemand = p.secondRemand as number;
        for (const [name, v] of [["partialReversal", partial], ["secondRemand", secondRemand]] as const) {
          if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
        }
        substitute = partial + secondRemand;
        if (substitute > p.reversed) {
          problems.push(`${c.cohortId}:substitute-reversal-exceeds-reversed@${idx}`);
        }
      }
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const reversalRate = p.complete && p.atRisk > 0 ? p.reversed / p.atRisk : null;
      const reaffirmedRate = p.complete && p.atRisk > 0 ? p.reaffirmed / p.atRisk : null;
      const resolutionRate = p.complete && p.atRisk > 0 ? resolved / p.atRisk : null;
      const rehearingPendingRate = p.complete ? rehearingPending / c.size : null;
      if (p.claimedReversalRate !== undefined && p.claimedReversalRate !== null) {
        if (reversalRate === null || Math.abs(p.claimedReversalRate - reversalRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-reversal-rate-mismatch@${idx}`);
        }
      }
      if (config.maxPeriodReaffirmedRate !== undefined && reaffirmedRate !== null
        && reaffirmedRate > config.maxPeriodReaffirmedRate + EPS) {
        problems.push(`${c.cohortId}:period-reaffirmed-rate-above-cap@${idx}`);
      }
      return {
        period: p.period, atRisk: p.atRisk, reversed: p.reversed,
        reaffirmed: p.reaffirmed, withdrawn, resolved, rehearingPending,
        partialReversal: partial, secondRemand, substituteReversed: substitute,
        complete: p.complete, reversalRate, reaffirmedRate, resolutionRate,
        rehearingPendingRate,
        cumulativeReversed: p.complete ? cumReversed / c.size : null,
        cumulativeResolved: p.complete ? cumResolved / c.size : null,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstReversalRate = periods[0]?.reversalRate ?? null;
    let halfAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeReversed !== null && p.cumulativeReversed >= 0.5 - EPS) { halfAge = p.period; break; }
    }
    let strongestPeriod: number | null = null;
    let strongestTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.reversalRate === null) continue;
      if (p.reversalRate > strongestRate + EPS) { strongestRate = p.reversalRate; strongestPeriod = p.period; strongestTies = 1; }
      else if (Math.abs(p.reversalRate - strongestRate) <= EPS) strongestTies++;
    }
    const last = completeViews[completeViews.length - 1];
    const finalCumulativeReversed = last ? last.cumulativeReversed : null;
    const finalCumulativeResolved = last ? last.cumulativeResolved : null;
    const finalRehearingPendingRate = last ? last.rehearingPendingRate : null;
    let subReported = 0, subTotal = 0, subBase = 0;
    for (const p of completeViews) {
      if (p.substituteReversed !== null) {
        subReported++; subTotal += p.substituteReversed; subBase += p.reversed;
      }
    }
    const substituteCoverage = completeViews.length ? subReported / completeViews.length : null;
    const substituteShare = subReported > 0 && subBase > 0 ? subTotal / subBase : null;
    const reversalRates = completeViews.map((p) => p.reversalRate).filter((r): r is number => r !== null);
    let medianReversalRate: number | null = null;
    let volatility: number | null = null;
    if (reversalRates.length) {
      const sorted = [...reversalRates].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      medianReversalRate = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      const mean = reversalRates.reduce((s, r) => s + r, 0) / reversalRates.length;
      volatility = Math.sqrt(reversalRates.reduce((s, r) => s + (r - mean) ** 2, 0) / reversalRates.length);
    }
    let longestZeroReversalStreak = 0, streak = 0;
    for (const p of completeViews) {
      streak = p.reversed === 0 ? streak + 1 : 0;
      longestZeroReversalStreak = Math.max(longestZeroReversalStreak, streak);
    }
    const cumReversalTotal = completeViews.reduce((s, p) => s + p.reversed, 0);
    const concentration = cumReversalTotal > 0
      ? completeViews.reduce((s, p) => s + p.reversed ** 2, 0) / cumReversalTotal ** 2
      : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeReversed !== undefined && finalCumulativeReversed !== null
      && finalCumulativeReversed < config.minFinalCumulativeReversed - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-reversed-below-floor`);
    }
    if (config.maxFinalRehearingPendingRate !== undefined && finalRehearingPendingRate !== null
      && finalRehearingPendingRate > config.maxFinalRehearingPendingRate + EPS) {
      problems.push(`${c.cohortId}:final-rehearing-pending-rate-above-cap`);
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
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      remandReasonClass: c.remandReasonClass, forumClass: c.forumClass,
      segment: c.segment ?? null, size: c.size, periods,
      completePeriods: completeViews.length, firstReversalRate, halfAge,
      halfCensored: halfAge === null, strongestPeriod, strongestTies,
      finalCumulativeReversed, finalCumulativeResolved,
      finalRehearingPendingRate, substituteShare, substituteCoverage,
      medianReversalRate, volatility, longestZeroReversalStreak, concentration,
    };
  });

  const base = views[0];
  const sameIdentity = (v: LicenseRemandCohortV2View) => base
    && v.licenseKind === base.licenseKind
    && v.remandReasonClass === base.remandReasonClass
    && v.forumClass === base.forumClass
    && v.segment !== null && v.segment === base.segment;
  const segOnly = (v: LicenseRemandCohortV2View) => base
    && v.licenseKind === base.licenseKind
    && v.remandReasonClass === base.remandReasonClass
    && v.forumClass === base.forumClass;
  const comparable = base ? views.filter((v) => {
    if (sameIdentity(v)) return true;
    excluded.push(segOnly(v) ? `${v.cohortId}:incomparable-segment` : `${v.cohortId}:incomparable`);
    return false;
  }) : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseRemandCohortV2Summary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, reversed = 0, reaffirmed = 0, withdrawn = 0, rehearingPending = 0, count = 0;
    let cumReversedTotal = 0, cumResolvedTotal = 0, sizeTotal = 0;
    let subReported = 0, subTotal = 0, subBase = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; reversed += p.reversed; reaffirmed += p.reaffirmed;
        withdrawn += p.withdrawn; rehearingPending += p.rehearingPending; count++;
        sizeTotal += v.size;
        const prior = v.periods.slice(0, age + 1).filter((q) => q.complete);
        cumReversedTotal += prior.reduce((s, q) => s + q.reversed, 0);
        cumResolvedTotal += prior.reduce((s, q) => s + q.resolved, 0);
        if (p.substituteReversed !== null) {
          subReported++; subTotal += p.substituteReversed; subBase += p.reversed;
        }
      }
    }
    const resolved = reversed + reaffirmed + withdrawn;
    merged.push({
      period: age, atRisk, reversed, reaffirmed, withdrawn, resolved,
      rehearingPending, cohorts: count,
      reversalRate: count > 0 && atRisk > 0 ? reversed / atRisk : null,
      reaffirmedRate: count > 0 && atRisk > 0 ? reaffirmed / atRisk : null,
      resolutionRate: count > 0 && atRisk > 0 ? resolved / atRisk : null,
      rehearingPendingRate: count > 0 && sizeTotal > 0 ? rehearingPending / sizeTotal : null,
      cumulativeReversed: count > 0 && sizeTotal > 0 ? cumReversedTotal / sizeTotal : null,
      cumulativeResolved: count > 0 && sizeTotal > 0 ? cumResolvedTotal / sizeTotal : null,
      substituteShare: subReported > 0 && subBase > 0 ? subTotal / subBase : null,
      substituteCoverage: count > 0 ? subReported / count : null,
    });
  }
  const mergedCumulativeReversed = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeReversed !== null)?.cumulativeReversed ?? null
    : null;
  if (config.claimedMergedCumulativeReversed !== undefined && config.claimedMergedCumulativeReversed !== null) {
    if (mergedCumulativeReversed === null
      || Math.abs(config.claimedMergedCumulativeReversed - mergedCumulativeReversed) > EPS) {
      problems.push("claimed-merged-cumulative-mismatch");
    }
  }

  const ranking: LicenseRemandCohortV2Summary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeReversed: number }[] = [];
    for (const v of views) {
      if (!sameIdentity(v)) {
        excluded.push(segOnly(v)
          ? `${v.cohortId}:compare-excluded-incomparable-segment`
          : `${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeReversed === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeReversed: p.cumulativeReversed });
    }
    entries.sort((a, b) => b.cumulativeReversed - a.cumulativeReversed);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeReversed - e.cumulativeReversed) <= EPS
        ? ranking[i - 1].rank : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeReversed))
        - Math.min(...entries.map((e) => e.cumulativeReversed));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.remandReasonClass, v.forumClass, v.segment, v.size,
    v.periods.map((p) => [
      p.period, p.atRisk, p.reversed, p.reaffirmed, p.withdrawn, p.rehearingPending,
      p.partialReversal, p.secondRemand, p.complete,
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
    cohorts: views, merged, mergedCumulativeReversed, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseRemandCohortV2sPassed(
  cohorts: LicenseRemandCohortV2[],
  config: LicenseRemandCohortV2Config = {},
): LicenseRemandCohortV2Summary {
  const summary = summarizeLicenseRemandCohortV2s(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-remand-cohort-v2 not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
