// 意义引擎许可和解队列二版片 · 新功能(liudi-new-s4w173-1225)
//
// 定版口径:
// - 本片只定许可和解队列二版 license-settlement-cohort-v2 口径
//   模型,不真收费、不真和解/签约、不真通知当事人、不碰 D1、
//   不部署。金额/许可密钥原文不出现不计算,price=null。默认关
//   fail-closed。同名先查:无一版亦无二版,本片为首建二版口径。
// - 与相邻分工:听证队列管开庭曲线,申诉队列管申诉裁决曲线;
//   本片管多批许可争议按和解年龄对齐的和解曲线——已和解
//   (settled)与裁决结案(adjudicated)与撤回(withdrawn)三账
//   分开,裁决/撤回不冒充和解,待批准不冒充已和解。和解达成
//   ≠履行完毕,判定备齐≠已真和解≠已收费≠已送达,不产生权益。
// - 四对齐才可比:许可类 licenseKind+争议类 disputeClass+
//   审理类 forumClass+客群段 segment 都相同才进合并与排名,异
//   段 incomparable-segment 排除点名、合并混口径
//   mixed-cohorts 点名,缺段判 invalid 点名。标签只作标签不带
//   价格,和解期限不写死。
// - 逐期 atRisk/settled/adjudicated/withdrawn:atRisk 为期初
//   待决存量,恒 settled+adjudicated+withdrawn<=atRisk<=size,
//   atRisk 不超 size-此前累计已出口,累计已出口不超 size(回流
//   点名)。和解率=settled/atRisk、裁决率=adjudicated/atRisk、
//   出口率=已出口/atRisk 分开报,atRisk 零恒 null,censored 率
//   与累计恒 null 且其后 complete 恒挡,声明和解率重算对版。
// - 待批准 approvalPending:已达成意向待批准生效的存量,仍计
//   入待决存量之内对账、不算已和解也不算裁决,恒
//   approvalPending<=size-累计已出口,超了逐期点名;逐期待批
//   准率=存量/size 重算,末期待批准率上限未注入不垫判定、超限
//   点名(防靠久拖批准把未和解藏成待批准还报低裁决)。
// - 替代和解分账:partialSettled(部分和解)/conditionalSettled
//   (附条件和解)逐期可报,报了必须两件齐且和不超当期 settled,
//   不齐/超界逐期点名;没报恒 null 不猜,覆盖率如实报,合并替
//   代占比按已报完整期加权。部分/附条件永不冒充全额无条件和
//   解、永不冲抵和解/裁决曲线。
// - 风险分布:和解率中位数(偶数取中间两数均值)、波动=总体标
//   准差、零和解最长连串(只数完整期)、和解集中度=逐期和解
//   量平方和/累计和解平方;无有效数据/累计和解零恒 null 不
//   垫。新门槛(替代占比/波动/集中度/末期待批准率上限)未注入
//   不垫判定,注入超限逐件点名。
// - 累计和解率=累计和解/size、累计出口率=累计已出口/size(非
//   连乘);首期和解率单列,过半年龄未过半 censored null 不外
//   推,最强和解期并列取最早点名并列数。合并按年龄加权不简单
//   平均;同年龄比较累计和解高靠前、并列同名次、极差对版,未
//   完整/异类/异争议/异审理/异段排除点名。
// - 样本/成熟门未配置不下结论;逐期裁决率/末期累计和解下限
//   未注入不垫判定,超限/跌破点名。声明合并累计和解/指纹
//   (FNV-1a 明标不冒充签名)重算全等,空批恒不通过,原文标识/
//   金额/密钥恒挡。默认关 fail-closed,关着判定照常、passed
//   恒 false、断言抛。

export interface LicenseSettlementCohortV2Period {
  period: number;
  atRisk: number;
  settled: number;
  adjudicated: number;
  withdrawn?: number;
  approvalPending?: number;
  partialSettled?: number;
  conditionalSettled?: number;
  complete: boolean;
  claimedSettledRate?: number | null;
}

export interface LicenseSettlementCohortV2 {
  cohortId: string;
  licenseKind: string;
  disputeClass: string;
  forumClass: string;
  segment?: string;
  size: number;
  periods: LicenseSettlementCohortV2Period[];
}

export interface LicenseSettlementCohortV2Config {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodAdjudicatedRate?: number;
  minFinalCumulativeSettled?: number;
  maxFinalApprovalPendingRate?: number;
  maxSubstituteShare?: number;
  maxVolatility?: number;
  maxConcentration?: number;
  compareAge?: number;
  claimedMergedCumulativeSettled?: number | null;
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

export interface LicenseSettlementCohortV2PeriodView {
  period: number;
  atRisk: number;
  settled: number;
  adjudicated: number;
  withdrawn: number;
  resolved: number;
  approvalPending: number;
  partialSettled: number | null;
  conditionalSettled: number | null;
  substituteSettled: number | null;
  complete: boolean;
  settledRate: number | null;
  adjudicatedRate: number | null;
  resolutionRate: number | null;
  approvalPendingRate: number | null;
  cumulativeSettled: number | null;
  cumulativeResolved: number | null;
}

export interface LicenseSettlementCohortV2View {
  cohortId: string;
  licenseKind: string;
  disputeClass: string;
  forumClass: string;
  segment: string | null;
  size: number;
  periods: LicenseSettlementCohortV2PeriodView[];
  completePeriods: number;
  firstSettledRate: number | null;
  halfAge: number | null;
  halfCensored: boolean;
  strongestPeriod: number | null;
  strongestTies: number;
  finalCumulativeSettled: number | null;
  finalCumulativeResolved: number | null;
  finalApprovalPendingRate: number | null;
  substituteShare: number | null;
  substituteCoverage: number | null;
  medianSettledRate: number | null;
  volatility: number | null;
  longestZeroSettledStreak: number;
  concentration: number | null;
}

export interface LicenseSettlementCohortV2Summary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseSettlementCohortV2View[];
  merged: {
    period: number; atRisk: number; settled: number; adjudicated: number;
    withdrawn: number; resolved: number; approvalPending: number;
    cohorts: number; settledRate: number | null; adjudicatedRate: number | null;
    resolutionRate: number | null; approvalPendingRate: number | null;
    cumulativeSettled: number | null; cumulativeResolved: number | null;
    substituteShare: number | null; substituteCoverage: number | null;
  }[];
  mergedCumulativeSettled: number | null;
  ranking: { cohortId: string; cumulativeSettled: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseSettlementCohortV2s(
  cohorts: LicenseSettlementCohortV2[],
  config: LicenseSettlementCohortV2Config = {},
): LicenseSettlementCohortV2Summary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.disputeClass || !c.forumClass) {
      throw new Error("cohortId/licenseKind/disputeClass/forumClass required");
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

  const views: LicenseSettlementCohortV2View[] = cohorts.map((c) => {
    let cumSettled = 0;
    let cumResolved = 0;
    let seenCensored = false;
    const periods: LicenseSettlementCohortV2PeriodView[] = c.periods.map((p, idx) => {
      const withdrawn = p.withdrawn ?? 0;
      const approvalPending = p.approvalPending ?? 0;
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["settled", p.settled], ["adjudicated", p.adjudicated], ["withdrawn", withdrawn], ["approvalPending", approvalPending]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      const resolved = p.settled + p.adjudicated + withdrawn;
      if (p.atRisk > c.size) problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      if (p.atRisk > c.size - cumResolved) problems.push(`${c.cohortId}:at-risk-exceeds-unresolved@${idx}`);
      if (resolved > p.atRisk) problems.push(`${c.cohortId}:resolved-exceeds-at-risk@${idx}`);
      cumSettled += p.settled;
      cumResolved += resolved;
      if (cumResolved > c.size) problems.push(`${c.cohortId}:cumulative-resolved-exceeds-size@${idx}`);
      if (approvalPending > c.size - cumResolved) {
        problems.push(`${c.cohortId}:approval-pending-exceeds-unresolved@${idx}`);
      }
      let partial: number | null = null;
      let conditionalSettled: number | null = null;
      let substitute: number | null = null;
      const hasPartial = p.partialSettled !== undefined;
      const hasConditional = p.conditionalSettled !== undefined;
      if (hasPartial !== hasConditional) {
        problems.push(`${c.cohortId}:substitute-settled-incomplete@${idx}`);
      } else if (hasPartial && hasConditional) {
        partial = p.partialSettled as number;
        conditionalSettled = p.conditionalSettled as number;
        for (const [name, v] of [["partialSettled", partial], ["conditionalSettled", conditionalSettled]] as const) {
          if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
        }
        substitute = partial + conditionalSettled;
        if (substitute > p.settled) {
          problems.push(`${c.cohortId}:substitute-settled-exceeds-settled@${idx}`);
        }
      }
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const settledRate = p.complete && p.atRisk > 0 ? p.settled / p.atRisk : null;
      const adjudicatedRate = p.complete && p.atRisk > 0 ? p.adjudicated / p.atRisk : null;
      const resolutionRate = p.complete && p.atRisk > 0 ? resolved / p.atRisk : null;
      const approvalPendingRate = p.complete ? approvalPending / c.size : null;
      if (p.claimedSettledRate !== undefined && p.claimedSettledRate !== null) {
        if (settledRate === null || Math.abs(p.claimedSettledRate - settledRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-settled-rate-mismatch@${idx}`);
        }
      }
      if (config.maxPeriodAdjudicatedRate !== undefined && adjudicatedRate !== null
        && adjudicatedRate > config.maxPeriodAdjudicatedRate + EPS) {
        problems.push(`${c.cohortId}:period-adjudicated-rate-above-cap@${idx}`);
      }
      return {
        period: p.period, atRisk: p.atRisk, settled: p.settled,
        adjudicated: p.adjudicated, withdrawn, resolved, approvalPending,
        partialSettled: partial, conditionalSettled, substituteSettled: substitute,
        complete: p.complete, settledRate, adjudicatedRate, resolutionRate,
        approvalPendingRate,
        cumulativeSettled: p.complete ? cumSettled / c.size : null,
        cumulativeResolved: p.complete ? cumResolved / c.size : null,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstSettledRate = periods[0]?.settledRate ?? null;
    let halfAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeSettled !== null && p.cumulativeSettled >= 0.5 - EPS) { halfAge = p.period; break; }
    }
    let strongestPeriod: number | null = null;
    let strongestTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.settledRate === null) continue;
      if (p.settledRate > strongestRate + EPS) { strongestRate = p.settledRate; strongestPeriod = p.period; strongestTies = 1; }
      else if (Math.abs(p.settledRate - strongestRate) <= EPS) strongestTies++;
    }
    const last = completeViews[completeViews.length - 1];
    const finalCumulativeSettled = last ? last.cumulativeSettled : null;
    const finalCumulativeResolved = last ? last.cumulativeResolved : null;
    const finalApprovalPendingRate = last ? last.approvalPendingRate : null;
    let subReported = 0, subTotal = 0, subBase = 0;
    for (const p of completeViews) {
      if (p.substituteSettled !== null) {
        subReported++; subTotal += p.substituteSettled; subBase += p.settled;
      }
    }
    const substituteCoverage = completeViews.length ? subReported / completeViews.length : null;
    const substituteShare = subReported > 0 && subBase > 0 ? subTotal / subBase : null;
    const settledRates = completeViews.map((p) => p.settledRate).filter((r): r is number => r !== null);
    let medianSettledRate: number | null = null;
    let volatility: number | null = null;
    if (settledRates.length) {
      const sorted = [...settledRates].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      medianSettledRate = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      const mean = settledRates.reduce((s, r) => s + r, 0) / settledRates.length;
      volatility = Math.sqrt(settledRates.reduce((s, r) => s + (r - mean) ** 2, 0) / settledRates.length);
    }
    let longestZeroSettledStreak = 0, streak = 0;
    for (const p of completeViews) {
      streak = p.settled === 0 ? streak + 1 : 0;
      longestZeroSettledStreak = Math.max(longestZeroSettledStreak, streak);
    }
    const cumSettledTotal = completeViews.reduce((s, p) => s + p.settled, 0);
    const concentration = cumSettledTotal > 0
      ? completeViews.reduce((s, p) => s + p.settled ** 2, 0) / cumSettledTotal ** 2
      : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeSettled !== undefined && finalCumulativeSettled !== null
      && finalCumulativeSettled < config.minFinalCumulativeSettled - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-settled-below-floor`);
    }
    if (config.maxFinalApprovalPendingRate !== undefined && finalApprovalPendingRate !== null
      && finalApprovalPendingRate > config.maxFinalApprovalPendingRate + EPS) {
      problems.push(`${c.cohortId}:final-approval-pending-rate-above-cap`);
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
      disputeClass: c.disputeClass, forumClass: c.forumClass,
      segment: c.segment ?? null, size: c.size, periods,
      completePeriods: completeViews.length, firstSettledRate, halfAge,
      halfCensored: halfAge === null, strongestPeriod, strongestTies,
      finalCumulativeSettled, finalCumulativeResolved,
      finalApprovalPendingRate, substituteShare, substituteCoverage,
      medianSettledRate, volatility, longestZeroSettledStreak, concentration,
    };
  });

  const base = views[0];
  const sameIdentity = (v: LicenseSettlementCohortV2View) => base
    && v.licenseKind === base.licenseKind
    && v.disputeClass === base.disputeClass
    && v.forumClass === base.forumClass
    && v.segment !== null && v.segment === base.segment;
  const segOnly = (v: LicenseSettlementCohortV2View) => base
    && v.licenseKind === base.licenseKind
    && v.disputeClass === base.disputeClass
    && v.forumClass === base.forumClass;
  const comparable = base ? views.filter((v) => {
    if (sameIdentity(v)) return true;
    excluded.push(segOnly(v) ? `${v.cohortId}:incomparable-segment` : `${v.cohortId}:incomparable`);
    return false;
  }) : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseSettlementCohortV2Summary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, settled = 0, adjudicated = 0, withdrawn = 0, approvalPending = 0, count = 0;
    let cumSettledTotal = 0, cumResolvedTotal = 0, sizeTotal = 0;
    let subReported = 0, subTotal = 0, subBase = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; settled += p.settled; adjudicated += p.adjudicated;
        withdrawn += p.withdrawn; approvalPending += p.approvalPending; count++;
        sizeTotal += v.size;
        const prior = v.periods.slice(0, age + 1).filter((q) => q.complete);
        cumSettledTotal += prior.reduce((s, q) => s + q.settled, 0);
        cumResolvedTotal += prior.reduce((s, q) => s + q.resolved, 0);
        if (p.substituteSettled !== null) {
          subReported++; subTotal += p.substituteSettled; subBase += p.settled;
        }
      }
    }
    const resolved = settled + adjudicated + withdrawn;
    merged.push({
      period: age, atRisk, settled, adjudicated, withdrawn, resolved,
      approvalPending, cohorts: count,
      settledRate: count > 0 && atRisk > 0 ? settled / atRisk : null,
      adjudicatedRate: count > 0 && atRisk > 0 ? adjudicated / atRisk : null,
      resolutionRate: count > 0 && atRisk > 0 ? resolved / atRisk : null,
      approvalPendingRate: count > 0 && sizeTotal > 0 ? approvalPending / sizeTotal : null,
      cumulativeSettled: count > 0 && sizeTotal > 0 ? cumSettledTotal / sizeTotal : null,
      cumulativeResolved: count > 0 && sizeTotal > 0 ? cumResolvedTotal / sizeTotal : null,
      substituteShare: subReported > 0 && subBase > 0 ? subTotal / subBase : null,
      substituteCoverage: count > 0 ? subReported / count : null,
    });
  }
  const mergedCumulativeSettled = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeSettled !== null)?.cumulativeSettled ?? null
    : null;
  if (config.claimedMergedCumulativeSettled !== undefined && config.claimedMergedCumulativeSettled !== null) {
    if (mergedCumulativeSettled === null
      || Math.abs(config.claimedMergedCumulativeSettled - mergedCumulativeSettled) > EPS) {
      problems.push("claimed-merged-cumulative-mismatch");
    }
  }

  const ranking: LicenseSettlementCohortV2Summary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeSettled: number }[] = [];
    for (const v of views) {
      if (!sameIdentity(v)) {
        excluded.push(segOnly(v)
          ? `${v.cohortId}:compare-excluded-incomparable-segment`
          : `${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeSettled === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeSettled: p.cumulativeSettled });
    }
    entries.sort((a, b) => b.cumulativeSettled - a.cumulativeSettled);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeSettled - e.cumulativeSettled) <= EPS
        ? ranking[i - 1].rank : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeSettled))
        - Math.min(...entries.map((e) => e.cumulativeSettled));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.disputeClass, v.forumClass, v.segment, v.size,
    v.periods.map((p) => [
      p.period, p.atRisk, p.settled, p.adjudicated, p.withdrawn, p.approvalPending,
      p.partialSettled, p.conditionalSettled, p.complete,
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
    cohorts: views, merged, mergedCumulativeSettled, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseSettlementCohortV2sPassed(
  cohorts: LicenseSettlementCohortV2[],
  config: LicenseSettlementCohortV2Config = {},
): LicenseSettlementCohortV2Summary {
  const summary = summarizeLicenseSettlementCohortV2s(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-settlement-cohort-v2 not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
