// 意义引擎许可仲裁队列二版片 · 新功能(liudi-new-s4w175-1225)
//
// 定版口径:
// - 本片只定许可仲裁队列二版 license-arbitration-cohort-v2 口径
//   模型,不真收费、不真受理/开庭/裁决仲裁、不真通知当事人、
//   不碰 D1、不部署。金额/许可密钥原文不出现不计算,price=null。
//   默认关 fail-closed。同名先查:无一版亦无二版,本片为首建二版。
// - 与相邻分工:调解队列管达成/僵局曲线,听证队列管开庭曲线,
//   申诉队列管申诉裁决曲线;本片管多批许可仲裁按仲裁年龄对齐
//   的裁决曲线——裁决作出(awarded)与申请驳回(dismissed)与撤
//   回仲裁(withdrawn)三账分开,撤回不冒充裁决也不冒充驳回,庭
//   审闭合待裁决不冒充已裁决。裁决作出≠裁决已执行/已生效,判
//   定备齐≠已真仲裁≠已收费≠已送达,不产生权益。
// - 四对齐才可比:许可类 licenseKind+仲裁类 arbitrationClass+
//   审理类 forumClass+客群段 segment 都相同才进合并与排名,异段
//   incomparable-segment 排除点名、合并混口径 mixed-cohorts 点
//   名,缺段判 invalid 点名。标签只作标签不带价格,仲裁期限不写死。
// - 逐期 atRisk/awarded/dismissed/withdrawn:atRisk 为期初待仲裁
//   存量,恒 awarded+dismissed+withdrawn<=atRisk<=size,atRisk 不
//   超 size-此前累计已出口,累计已出口不超 size(回流点名)。裁
//   决率=awarded/atRisk、驳回率=dismissed/atRisk、出口率=已出口
//   /atRisk 分开报,atRisk 零恒 null,censored 率与累计恒 null 且
//   其后 complete 恒挡,声明裁决率重算对版。
// - 待裁决 awardPending:庭审已闭合未出裁决的存量,仍计入待仲
//   裁存量之内对账、不算裁决也不算驳回,恒
//   awardPending<=size-累计已出口,超了逐期点名;逐期待裁决率=
//   等待/size 重算,末期待裁决率上限未注入不垫判定、超限点名
//   (防靠拖延出裁把未裁决藏成等待还报低驳回)。
// - 替代审理分账:remoteAwarded(远程审理裁决)/documentsAwarded
//   (书面审理裁决)逐期可报,报了必须两件齐且和不超当期
//   awarded,不齐/超界逐期点名;没报恒 null 不猜,覆盖率如实
//   报,合并替代占比按已报完整期加权。远程/书面永不冒充现场审
//   理、永不冲抵裁决/驳回曲线。
// - 风险分布:裁决率中位数(偶数取中间两数均值)、波动=总体标
//   准差、零裁决最长连串(只数完整期)、裁决集中度=逐期裁决量
//   平方和/累计裁决平方;无有效数据/累计裁决零恒 null 不垫。新
//   门槛(替代占比/波动/集中度/末期待裁决率上限)未注入不垫判
//   定,注入超限逐件点名。
// - 累计裁决率=累计裁决/size、累计出口率=累计已出口/size(非连
//   乘);首期裁决率单列,过半年龄未过半 censored null 不外推,
//   最强裁决期并列取最早点名并列数。合并按年龄加权不简单平均;
//   同年龄比较累计裁决高靠前、并列同名次、极差对版,未完整/异
//   类/异仲裁/异审理/异段排除点名。
// - 样本/成熟门未配置不下结论;逐期驳回率/末期累计裁决下限未
//   注入不垫判定,超限/跌破点名。声明合并累计裁决/指纹(FNV-1a
//   明标不冒充签名)重算全等,空批恒不通过,原文标识/金额/密钥
//   恒挡。默认关 fail-closed,关着判定照常、passed 恒 false、断
//   言抛。

export interface LicenseArbitrationCohortV2Period {
  period: number;
  atRisk: number;
  awarded: number;
  dismissed: number;
  withdrawn?: number;
  awardPending?: number;
  remoteAwarded?: number;
  documentsAwarded?: number;
  complete: boolean;
  claimedAwardedRate?: number | null;
}

export interface LicenseArbitrationCohortV2 {
  cohortId: string;
  licenseKind: string;
  arbitrationClass: string;
  forumClass: string;
  segment?: string;
  size: number;
  periods: LicenseArbitrationCohortV2Period[];
}

export interface LicenseArbitrationCohortV2Config {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodDismissedRate?: number;
  minFinalCumulativeAwarded?: number;
  maxFinalAwardPendingRate?: number;
  maxSubstituteShare?: number;
  maxVolatility?: number;
  maxConcentration?: number;
  compareAge?: number;
  claimedMergedCumulativeAwarded?: number | null;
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

export interface LicenseArbitrationCohortV2PeriodView {
  period: number;
  atRisk: number;
  awarded: number;
  dismissed: number;
  withdrawn: number;
  resolved: number;
  awardPending: number;
  remoteAwarded: number | null;
  documentsAwarded: number | null;
  substituteAwarded: number | null;
  complete: boolean;
  awardedRate: number | null;
  dismissedRate: number | null;
  resolutionRate: number | null;
  awardPendingRate: number | null;
  cumulativeAwarded: number | null;
  cumulativeResolved: number | null;
}

export interface LicenseArbitrationCohortV2View {
  cohortId: string;
  licenseKind: string;
  arbitrationClass: string;
  forumClass: string;
  segment: string | null;
  size: number;
  periods: LicenseArbitrationCohortV2PeriodView[];
  completePeriods: number;
  firstAwardedRate: number | null;
  halfAge: number | null;
  halfCensored: boolean;
  strongestPeriod: number | null;
  strongestTies: number;
  finalCumulativeAwarded: number | null;
  finalCumulativeResolved: number | null;
  finalAwardPendingRate: number | null;
  substituteShare: number | null;
  substituteCoverage: number | null;
  medianAwardedRate: number | null;
  volatility: number | null;
  longestZeroAwardedStreak: number;
  concentration: number | null;
}

export interface LicenseArbitrationCohortV2Summary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseArbitrationCohortV2View[];
  merged: {
    period: number; atRisk: number; awarded: number; dismissed: number;
    withdrawn: number; resolved: number; awardPending: number;
    cohorts: number; awardedRate: number | null; dismissedRate: number | null;
    resolutionRate: number | null; awardPendingRate: number | null;
    cumulativeAwarded: number | null; cumulativeResolved: number | null;
    substituteShare: number | null; substituteCoverage: number | null;
  }[];
  mergedCumulativeAwarded: number | null;
  ranking: { cohortId: string; cumulativeAwarded: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseArbitrationCohortV2s(
  cohorts: LicenseArbitrationCohortV2[],
  config: LicenseArbitrationCohortV2Config = {},
): LicenseArbitrationCohortV2Summary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.arbitrationClass || !c.forumClass) {
      throw new Error("cohortId/licenseKind/arbitrationClass/forumClass required");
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

  const views: LicenseArbitrationCohortV2View[] = cohorts.map((c) => {
    let cumAwarded = 0;
    let cumResolved = 0;
    let seenCensored = false;
    const periods: LicenseArbitrationCohortV2PeriodView[] = c.periods.map((p, idx) => {
      const withdrawn = p.withdrawn ?? 0;
      const awardPending = p.awardPending ?? 0;
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["awarded", p.awarded], ["dismissed", p.dismissed], ["withdrawn", withdrawn], ["awardPending", awardPending]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      const resolved = p.awarded + p.dismissed + withdrawn;
      if (p.atRisk > c.size) problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      if (p.atRisk > c.size - cumResolved) problems.push(`${c.cohortId}:at-risk-exceeds-unresolved@${idx}`);
      if (resolved > p.atRisk) problems.push(`${c.cohortId}:resolved-exceeds-at-risk@${idx}`);
      cumAwarded += p.awarded;
      cumResolved += resolved;
      if (cumResolved > c.size) problems.push(`${c.cohortId}:cumulative-resolved-exceeds-size@${idx}`);
      if (awardPending > c.size - cumResolved) {
        problems.push(`${c.cohortId}:award-pending-exceeds-unresolved@${idx}`);
      }
      let remote: number | null = null;
      let documentsAwarded: number | null = null;
      let substitute: number | null = null;
      const hasPartial = p.remoteAwarded !== undefined;
      const hasShuttle = p.documentsAwarded !== undefined;
      if (hasPartial !== hasShuttle) {
        problems.push(`${c.cohortId}:substitute-awarded-incomplete@${idx}`);
      } else if (hasPartial && hasShuttle) {
        remote = p.remoteAwarded as number;
        documentsAwarded = p.documentsAwarded as number;
        for (const [name, v] of [["remoteAwarded", remote], ["documentsAwarded", documentsAwarded]] as const) {
          if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
        }
        substitute = remote + documentsAwarded;
        if (substitute > p.awarded) {
          problems.push(`${c.cohortId}:substitute-awarded-exceeds-awarded@${idx}`);
        }
      }
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const awardedRate = p.complete && p.atRisk > 0 ? p.awarded / p.atRisk : null;
      const dismissedRate = p.complete && p.atRisk > 0 ? p.dismissed / p.atRisk : null;
      const resolutionRate = p.complete && p.atRisk > 0 ? resolved / p.atRisk : null;
      const awardPendingRate = p.complete ? awardPending / c.size : null;
      if (p.claimedAwardedRate !== undefined && p.claimedAwardedRate !== null) {
        if (awardedRate === null || Math.abs(p.claimedAwardedRate - awardedRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-awarded-rate-mismatch@${idx}`);
        }
      }
      if (config.maxPeriodDismissedRate !== undefined && dismissedRate !== null
        && dismissedRate > config.maxPeriodDismissedRate + EPS) {
        problems.push(`${c.cohortId}:period-dismissed-rate-above-cap@${idx}`);
      }
      return {
        period: p.period, atRisk: p.atRisk, awarded: p.awarded,
        dismissed: p.dismissed, withdrawn, resolved, awardPending,
        remoteAwarded: remote, documentsAwarded, substituteAwarded: substitute,
        complete: p.complete, awardedRate, dismissedRate, resolutionRate,
        awardPendingRate,
        cumulativeAwarded: p.complete ? cumAwarded / c.size : null,
        cumulativeResolved: p.complete ? cumResolved / c.size : null,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstAwardedRate = periods[0]?.awardedRate ?? null;
    let halfAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeAwarded !== null && p.cumulativeAwarded >= 0.5 - EPS) { halfAge = p.period; break; }
    }
    let strongestPeriod: number | null = null;
    let strongestTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.awardedRate === null) continue;
      if (p.awardedRate > strongestRate + EPS) { strongestRate = p.awardedRate; strongestPeriod = p.period; strongestTies = 1; }
      else if (Math.abs(p.awardedRate - strongestRate) <= EPS) strongestTies++;
    }
    const last = completeViews[completeViews.length - 1];
    const finalCumulativeAwarded = last ? last.cumulativeAwarded : null;
    const finalCumulativeResolved = last ? last.cumulativeResolved : null;
    const finalAwardPendingRate = last ? last.awardPendingRate : null;
    let subReported = 0, subTotal = 0, subBase = 0;
    for (const p of completeViews) {
      if (p.substituteAwarded !== null) {
        subReported++; subTotal += p.substituteAwarded; subBase += p.awarded;
      }
    }
    const substituteCoverage = completeViews.length ? subReported / completeViews.length : null;
    const substituteShare = subReported > 0 && subBase > 0 ? subTotal / subBase : null;
    const awardedRates = completeViews.map((p) => p.awardedRate).filter((r): r is number => r !== null);
    let medianAwardedRate: number | null = null;
    let volatility: number | null = null;
    if (awardedRates.length) {
      const sorted = [...awardedRates].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      medianAwardedRate = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      const mean = awardedRates.reduce((s, r) => s + r, 0) / awardedRates.length;
      volatility = Math.sqrt(awardedRates.reduce((s, r) => s + (r - mean) ** 2, 0) / awardedRates.length);
    }
    let longestZeroAwardedStreak = 0, streak = 0;
    for (const p of completeViews) {
      streak = p.awarded === 0 ? streak + 1 : 0;
      longestZeroAwardedStreak = Math.max(longestZeroAwardedStreak, streak);
    }
    const cumAwardedTotal = completeViews.reduce((s, p) => s + p.awarded, 0);
    const concentration = cumAwardedTotal > 0
      ? completeViews.reduce((s, p) => s + p.awarded ** 2, 0) / cumAwardedTotal ** 2
      : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeAwarded !== undefined && finalCumulativeAwarded !== null
      && finalCumulativeAwarded < config.minFinalCumulativeAwarded - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-awarded-below-floor`);
    }
    if (config.maxFinalAwardPendingRate !== undefined && finalAwardPendingRate !== null
      && finalAwardPendingRate > config.maxFinalAwardPendingRate + EPS) {
      problems.push(`${c.cohortId}:final-award-pending-rate-above-cap`);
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
      arbitrationClass: c.arbitrationClass, forumClass: c.forumClass,
      segment: c.segment ?? null, size: c.size, periods,
      completePeriods: completeViews.length, firstAwardedRate, halfAge,
      halfCensored: halfAge === null, strongestPeriod, strongestTies,
      finalCumulativeAwarded, finalCumulativeResolved,
      finalAwardPendingRate, substituteShare, substituteCoverage,
      medianAwardedRate, volatility, longestZeroAwardedStreak, concentration,
    };
  });

  const base = views[0];
  const sameIdentity = (v: LicenseArbitrationCohortV2View) => base
    && v.licenseKind === base.licenseKind
    && v.arbitrationClass === base.arbitrationClass
    && v.forumClass === base.forumClass
    && v.segment !== null && v.segment === base.segment;
  const segOnly = (v: LicenseArbitrationCohortV2View) => base
    && v.licenseKind === base.licenseKind
    && v.arbitrationClass === base.arbitrationClass
    && v.forumClass === base.forumClass;
  const comparable = base ? views.filter((v) => {
    if (sameIdentity(v)) return true;
    excluded.push(segOnly(v) ? `${v.cohortId}:incomparable-segment` : `${v.cohortId}:incomparable`);
    return false;
  }) : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseArbitrationCohortV2Summary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, awarded = 0, dismissed = 0, withdrawn = 0, awardPending = 0, count = 0;
    let cumAwardedTotal = 0, cumResolvedTotal = 0, sizeTotal = 0;
    let subReported = 0, subTotal = 0, subBase = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; awarded += p.awarded; dismissed += p.dismissed;
        withdrawn += p.withdrawn; awardPending += p.awardPending; count++;
        sizeTotal += v.size;
        const prior = v.periods.slice(0, age + 1).filter((q) => q.complete);
        cumAwardedTotal += prior.reduce((s, q) => s + q.awarded, 0);
        cumResolvedTotal += prior.reduce((s, q) => s + q.resolved, 0);
        if (p.substituteAwarded !== null) {
          subReported++; subTotal += p.substituteAwarded; subBase += p.awarded;
        }
      }
    }
    const resolved = awarded + dismissed + withdrawn;
    merged.push({
      period: age, atRisk, awarded, dismissed, withdrawn, resolved,
      awardPending, cohorts: count,
      awardedRate: count > 0 && atRisk > 0 ? awarded / atRisk : null,
      dismissedRate: count > 0 && atRisk > 0 ? dismissed / atRisk : null,
      resolutionRate: count > 0 && atRisk > 0 ? resolved / atRisk : null,
      awardPendingRate: count > 0 && sizeTotal > 0 ? awardPending / sizeTotal : null,
      cumulativeAwarded: count > 0 && sizeTotal > 0 ? cumAwardedTotal / sizeTotal : null,
      cumulativeResolved: count > 0 && sizeTotal > 0 ? cumResolvedTotal / sizeTotal : null,
      substituteShare: subReported > 0 && subBase > 0 ? subTotal / subBase : null,
      substituteCoverage: count > 0 ? subReported / count : null,
    });
  }
  const mergedCumulativeAwarded = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeAwarded !== null)?.cumulativeAwarded ?? null
    : null;
  if (config.claimedMergedCumulativeAwarded !== undefined && config.claimedMergedCumulativeAwarded !== null) {
    if (mergedCumulativeAwarded === null
      || Math.abs(config.claimedMergedCumulativeAwarded - mergedCumulativeAwarded) > EPS) {
      problems.push("claimed-merged-cumulative-mismatch");
    }
  }

  const ranking: LicenseArbitrationCohortV2Summary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeAwarded: number }[] = [];
    for (const v of views) {
      if (!sameIdentity(v)) {
        excluded.push(segOnly(v)
          ? `${v.cohortId}:compare-excluded-incomparable-segment`
          : `${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeAwarded === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeAwarded: p.cumulativeAwarded });
    }
    entries.sort((a, b) => b.cumulativeAwarded - a.cumulativeAwarded);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeAwarded - e.cumulativeAwarded) <= EPS
        ? ranking[i - 1].rank : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeAwarded))
        - Math.min(...entries.map((e) => e.cumulativeAwarded));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.arbitrationClass, v.forumClass, v.segment, v.size,
    v.periods.map((p) => [
      p.period, p.atRisk, p.awarded, p.dismissed, p.withdrawn, p.awardPending,
      p.remoteAwarded, p.documentsAwarded, p.complete,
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
    cohorts: views, merged, mergedCumulativeAwarded, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseArbitrationCohortV2sPassed(
  cohorts: LicenseArbitrationCohortV2[],
  config: LicenseArbitrationCohortV2Config = {},
): LicenseArbitrationCohortV2Summary {
  const summary = summarizeLicenseArbitrationCohortV2s(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-arbitration-cohort-v2 not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
