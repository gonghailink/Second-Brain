// 意义引擎许可终止队列二版片 · 新功能(liudi-new-s4w167-1225)
//
// 定版口径:
// - 本片只定许可终止队列二版 license-termination-cohort-v2 口径
//   模型,不真收费、不真终止/恢复处置、不真通知被许可方、不碰
//   D1、不部署。金额/许可密钥原文不出现不计算,price=null。默认
//   关 fail-closed。同名先查:无一版亦无二版,本片为首建二版口径。
// - 与相邻分工:失效队列管期限/宽限后自然失效,撤销队列管违规
//   撤销,退出/撤回管主动退出;本片管多批许可按终止年龄对齐的
//   终止曲线——毛终止与净终止分账,终止后恢复(reactivated)单
//   列不抹毛终止,终止待生效不冒充已终止。判定备齐≠已真终止
//   ≠已收费≠已送达,不产生权益。
// - 四对齐才可比:许可类 licenseKind+期限类 termClass+通知期类
//   noticeClass+客群段 segment 都相同才进合并与排名,异段
//   incomparable-segment 排除点名、合并混口径 mixed-cohorts
//   点名,缺段判 invalid 点名。标签只作标签不带价格,期限/通知
//   期长不写死。
// - 逐期 atRisk/terminated/reactivated:恒 terminated<=atRisk<=
//   size,atRisk 不超 size-此前累计净终止,本期 reactivated 不
//   超截至本期累计毛终止减此前累计恢复,累计毛终止不超 size;
//   毛终止与净终止 netTerminated=terminated-reactivated 分开报,
//   恢复不抹毛终止。逐期毛/净率 atRisk 零恒 null,censored 率
//   与累计恒 null 且其后 complete 恒挡,声明净率重算对版。
// - 终止待生效 terminationPending:已发终止通知待生效的存量,
//   仍计入净终止存量之内对账、不算已恢复也不算定案终止,恒
//   terminationPending<=累计净终止存量,超了逐期点名;逐期待
//   生效率=待生效/size 重算,末期待生效率上限未注入不垫判定、
//   超限点名(防靠通知久拖把终止藏成待生效还报低净终止)。
// - 替代恢复分账:downgradedReactivated/pausedReactivated 逐
//   期可报,报了必须两件齐且和不超当期 reactivated,不齐/超界
//   逐期点名;没报恒 null 不猜,覆盖率如实报,合并替代占比按已
//   报完整期加权。降级/暂停恢复永不冒充原许可恢复、永不冲抵
//   毛/净终止曲线。
// - 风险分布:净终止率中位数(偶数取中间两数均值)、波动=总体
//   标准差、零净终止最长连串(只数完整期)、净终止集中度=逐期
//   净终止量平方和/累计净终止平方;无有效数据/累计净终止非正
//   恒 null 不垫。新门槛(替代占比/波动/集中度/末期待生效率上
//   限)未注入不垫判定,注入超限逐件点名。
// - 累计净终止率=(累计毛终止-累计恢复)/size(非连乘);首期净
//   率单列,过半年龄未过半 censored null 不外推,最强期并列取
//   最早点名并列数。合并按年龄加权不简单平均;同年龄比较累计
//   净终止低靠前、并列同名次、极差对版,未完整/异类/异期限/
//   异通知期/异段排除点名。
// - 样本/成熟门未配置不下结论;逐期毛风险/末期累计净终止上限
//   未注入不垫判定,超限点名。声明合并累计净/指纹(FNV-1a 明标
//   不冒充签名)重算全等,空批恒不通过,原文标识/金额/密钥恒
//   挡。默认关 fail-closed,关着判定照常、passed 恒 false、
//   断言抛。

export interface LicenseTerminationCohortV2Period {
  period: number;
  atRisk: number;
  terminated: number;
  reactivated?: number;
  terminationPending?: number;
  downgradedReactivated?: number;
  pausedReactivated?: number;
  complete: boolean;
  claimedNetRate?: number | null;
}

export interface LicenseTerminationCohortV2 {
  cohortId: string;
  licenseKind: string;
  termClass: string;
  noticeClass: string;
  segment?: string;
  size: number;
  periods: LicenseTerminationCohortV2Period[];
}

export interface LicenseTerminationCohortV2Config {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodGrossRate?: number;
  maxFinalCumulativeNet?: number;
  maxFinalTerminationPendingRate?: number;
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

export interface LicenseTerminationCohortV2PeriodView {
  period: number;
  atRisk: number;
  terminated: number;
  reactivated: number;
  netTerminated: number;
  terminationPending: number;
  downgradedReactivated: number | null;
  pausedReactivated: number | null;
  substituteReactivated: number | null;
  complete: boolean;
  grossRate: number | null;
  netRate: number | null;
  pendingRate: number | null;
  cumulativeNet: number | null;
}

export interface LicenseTerminationCohortV2View {
  cohortId: string;
  licenseKind: string;
  termClass: string;
  noticeClass: string;
  segment: string | null;
  size: number;
  periods: LicenseTerminationCohortV2PeriodView[];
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

export interface LicenseTerminationCohortV2Summary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseTerminationCohortV2View[];
  merged: {
    period: number; atRisk: number; terminated: number; reactivated: number;
    netTerminated: number; terminationPending: number; cohorts: number;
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

export function summarizeLicenseTerminationCohortV2s(
  cohorts: LicenseTerminationCohortV2[],
  config: LicenseTerminationCohortV2Config = {},
): LicenseTerminationCohortV2Summary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.termClass || !c.noticeClass) {
      throw new Error("cohortId/licenseKind/termClass/noticeClass required");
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

  const views: LicenseTerminationCohortV2View[] = cohorts.map((c) => {
    let cumTerminated = 0;
    let cumReactivated = 0;
    let seenCensored = false;
    const periods: LicenseTerminationCohortV2PeriodView[] = c.periods.map((p, idx) => {
      const reactivated = p.reactivated ?? 0;
      const pending = p.terminationPending ?? 0;
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["terminated", p.terminated], ["reactivated", reactivated], ["terminationPending", pending]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      const netBefore = cumTerminated - cumReactivated;
      if (p.atRisk > c.size) problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      if (p.atRisk > c.size - netBefore) problems.push(`${c.cohortId}:at-risk-exceeds-unterminated@${idx}`);
      if (p.terminated > p.atRisk) problems.push(`${c.cohortId}:terminated-exceeds-at-risk@${idx}`);
      cumTerminated += p.terminated;
      if (cumTerminated > c.size) problems.push(`${c.cohortId}:cumulative-terminated-exceeds-size@${idx}`);
      if (reactivated > cumTerminated - cumReactivated) {
        problems.push(`${c.cohortId}:reactivated-exceeds-terminated@${idx}`);
      }
      cumReactivated += reactivated;
      const netTerminated = p.terminated - reactivated;
      const netStock = cumTerminated - cumReactivated;
      if (pending > netStock) {
        problems.push(`${c.cohortId}:termination-pending-exceeds-net-terminated@${idx}`);
      }
      // 替代恢复:报了必须两件齐且和不超 reactivated
      let downgraded: number | null = null;
      let paused: number | null = null;
      let substitute: number | null = null;
      const hasDown = p.downgradedReactivated !== undefined;
      const hasPaused = p.pausedReactivated !== undefined;
      if (hasDown !== hasPaused) {
        problems.push(`${c.cohortId}:substitute-reactivation-incomplete@${idx}`);
      } else if (hasDown && hasPaused) {
        downgraded = p.downgradedReactivated as number;
        paused = p.pausedReactivated as number;
        for (const [name, v] of [["downgradedReactivated", downgraded], ["pausedReactivated", paused]] as const) {
          if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
        }
        substitute = downgraded + paused;
        if (substitute > reactivated) {
          problems.push(`${c.cohortId}:substitute-reactivation-exceeds-reactivated@${idx}`);
        }
      }
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const grossRate = p.complete && p.atRisk > 0 ? p.terminated / p.atRisk : null;
      const netRate = p.complete && p.atRisk > 0 ? netTerminated / p.atRisk : null;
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
        period: p.period, atRisk: p.atRisk, terminated: p.terminated,
        reactivated, netTerminated, terminationPending: pending,
        downgradedReactivated: downgraded, pausedReactivated: paused,
        substituteReactivated: substitute, complete: p.complete,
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
      if (p.substituteReactivated !== null) {
        subReported++;
        subTotal += p.substituteReactivated;
        subBase += p.reactivated;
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
      streak = p.netTerminated === 0 ? streak + 1 : 0;
      longestZeroNetStreak = Math.max(longestZeroNetStreak, streak);
    }
    const cumNetTotal = completeViews.reduce((s, p) => s + p.netTerminated, 0);
    const concentration = cumNetTotal > 0
      ? completeViews.reduce((s, p) => s + p.netTerminated ** 2, 0) / cumNetTotal ** 2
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
    if (config.maxFinalTerminationPendingRate !== undefined && finalPendingRate !== null
      && finalPendingRate > config.maxFinalTerminationPendingRate + EPS) {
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
      noticeClass: c.noticeClass, segment: c.segment ?? null, size: c.size, periods,
      completePeriods: completeViews.length,
      firstNetRate, halfAge, halfCensored: halfAge === null,
      strongestPeriod, strongestTies, finalCumulativeNet, finalPendingRate,
      substituteShare, substituteCoverage, medianNetRate, volatility,
      longestZeroNetStreak, concentration,
    };
  });

  const base = views[0];
  const sameIdentity = (v: LicenseTerminationCohortV2View) => base
    && v.licenseKind === base.licenseKind
    && v.termClass === base.termClass
    && v.noticeClass === base.noticeClass
    && v.segment !== null
    && v.segment === base.segment;
  const comparable = base
    ? views.filter((v) => {
        if (sameIdentity(v)) return true;
        const segOnly = v.licenseKind === base.licenseKind
          && v.termClass === base.termClass
          && v.noticeClass === base.noticeClass;
        excluded.push(segOnly
          ? `${v.cohortId}:incomparable-segment`
          : `${v.cohortId}:incomparable`);
        return false;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseTerminationCohortV2Summary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, terminated = 0, reactivated = 0, pending = 0, count = 0;
    let cumNetTotal = 0, sizeTotal = 0;
    let subReported = 0, subTotal = 0, subBase = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; terminated += p.terminated; reactivated += p.reactivated;
        pending += p.terminationPending; count++;
        sizeTotal += v.size;
        cumNetTotal += v.periods.slice(0, age + 1)
          .filter((q) => q.complete)
          .reduce((s, q) => s + q.netTerminated, 0);
        if (p.substituteReactivated !== null) {
          subReported++;
          subTotal += p.substituteReactivated;
          subBase += p.reactivated;
        }
      }
    }
    const netTerminated = terminated - reactivated;
    merged.push({
      period: age, atRisk, terminated, reactivated, netTerminated,
      terminationPending: pending, cohorts: count,
      grossRate: count > 0 && atRisk > 0 ? terminated / atRisk : null,
      netRate: count > 0 && atRisk > 0 ? netTerminated / atRisk : null,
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

  const ranking: LicenseTerminationCohortV2Summary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeNet: number }[] = [];
    for (const v of views) {
      if (!sameIdentity(v)) {
        const segOnly = v.licenseKind === base.licenseKind
          && v.termClass === base.termClass
          && v.noticeClass === base.noticeClass;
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
    v.cohortId, v.licenseKind, v.termClass, v.noticeClass, v.segment, v.size,
    v.periods.map((p) => [
      p.period, p.atRisk, p.terminated, p.reactivated, p.terminationPending,
      p.downgradedReactivated, p.pausedReactivated, p.complete,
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

export function assertLicenseTerminationCohortV2sPassed(
  cohorts: LicenseTerminationCohortV2[],
  config: LicenseTerminationCohortV2Config = {},
): LicenseTerminationCohortV2Summary {
  const summary = summarizeLicenseTerminationCohortV2s(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-termination-cohort-v2 not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
