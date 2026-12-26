// 意义引擎许可调解队列二版片 · 新功能(liudi-new-s4w174-1225)
//
// 定版口径:
// - 本片只定许可调解队列二版 license-mediation-cohort-v2 口径模型,
//   不真收费、不真排期/举行调解、不真通知当事人、不碰 D1、不
//   部署。金额/许可密钥原文不出现不计算,price=null。默认关
//   fail-closed。同名先查:无一版亦无二版,本片为首建二版口径。
// - 与相邻分工:听证队列管开庭曲线,申诉队列管申诉裁决曲线;
//   本片管多批许可调解按调解年龄对齐的达成曲线——达成协议
//   (agreed)与僵局(impasse)与撤回调解(withdrawn)三账分开,
//   撤回不冒充达成也不冒充僵局,休会待续不冒充达成。达成≠
//   协议已履行,判定备齐≠已真调解≠已收费≠已送达,不产生权益。
// - 四对齐才可比:许可类 licenseKind+调解类 mediationClass+
//   调解员类 mediatorClass+客群段 segment 都相同才进合并与排名,
//   异段 incomparable-segment 排除点名、合并混口径
//   mixed-cohorts 点名,缺段判 invalid 点名。标签只作标签不带
//   价格,调解期限不写死。
// - 逐期 atRisk/agreed/impasse/withdrawn:atRisk 为期初待调解
//   存量,恒 agreed+impasse+withdrawn<=atRisk<=size,atRisk 不超
//   size-此前累计已出口,累计已出口不超 size(回流点名)。达成
//   率=agreed/atRisk、僵局率=impasse/atRisk、出口率=已出口
//   /atRisk 分开报,atRisk 零恒 null,censored 率与累计恒 null
//   且其后 complete 恒挡,声明达成率重算对版。
// - 休会待续 adjournedPending:已休会未续调的存量,仍计入待
//   调解存量之内对账、不算达成也不算僵局,恒
//   adjournedPending<=size-累计已出口,超了逐期点名;逐期休会
//   率=等待/size 重算,末期休会率上限未注入不垫判定、超限点
//   名(防靠反复休会把未达成藏成等待还报低僵局)。
// - 替代调解分账:remoteMediated(远程调解)/shuttleMediated
//   (穿梭调解)逐期可报,报了必须两件齐且和不超当期 agreed,
//   不齐/超界逐期点名;没报恒 null 不猜,覆盖率如实报,合并替
//   代占比按已报完整期加权。远程/穿梭永不冒充现场调解、永不
//   冲抵达成/僵局曲线。
// - 风险分布:达成率中位数(偶数取中间两数均值)、波动=总体标
//   准差、零达成最长连串(只数完整期)、达成集中度=逐期达成
//   量平方和/累计达成平方;无有效数据/累计达成零恒 null 不
//   垫。新门槛(替代占比/波动/集中度/末期休会率上限)未注入不
//   垫判定,注入超限逐件点名。
// - 累计达成率=累计达成/size、累计出口率=累计已出口/size(非
//   连乘);首期达成率单列,过半年龄未过半 censored null 不外
//   推,最强达成期并列取最早点名并列数。合并按年龄加权不简单
//   平均;同年龄比较累计达成高靠前、并列同名次、极差对版,未
//   完整/异类/异调解/异调解员/异段排除点名。
// - 样本/成熟门未配置不下结论;逐期僵局率/末期累计达成下限未
//   注入不垫判定,超限/跌破点名。声明合并累计达成/指纹(FNV-1a
//   明标不冒充签名)重算全等,空批恒不通过,原文标识/金额/密
//   钥恒挡。默认关 fail-closed,关着判定照常、passed 恒
//   false、断言抛。

export interface LicenseMediationCohortV2Period {
  period: number;
  atRisk: number;
  agreed: number;
  impasse: number;
  withdrawn?: number;
  adjournedPending?: number;
  remoteMediated?: number;
  shuttleMediated?: number;
  complete: boolean;
  claimedAgreedRate?: number | null;
}

export interface LicenseMediationCohortV2 {
  cohortId: string;
  licenseKind: string;
  mediationClass: string;
  mediatorClass: string;
  segment?: string;
  size: number;
  periods: LicenseMediationCohortV2Period[];
}

export interface LicenseMediationCohortV2Config {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodImpasseRate?: number;
  minFinalCumulativeAgreed?: number;
  maxFinalAdjournedPendingRate?: number;
  maxSubstituteShare?: number;
  maxVolatility?: number;
  maxConcentration?: number;
  compareAge?: number;
  claimedMergedCumulativeAgreed?: number | null;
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

export interface LicenseMediationCohortV2PeriodView {
  period: number;
  atRisk: number;
  agreed: number;
  impasse: number;
  withdrawn: number;
  resolved: number;
  adjournedPending: number;
  remoteMediated: number | null;
  shuttleMediated: number | null;
  substituteMediated: number | null;
  complete: boolean;
  agreedRate: number | null;
  impasseRate: number | null;
  resolutionRate: number | null;
  adjournedPendingRate: number | null;
  cumulativeAgreed: number | null;
  cumulativeResolved: number | null;
}

export interface LicenseMediationCohortV2View {
  cohortId: string;
  licenseKind: string;
  mediationClass: string;
  mediatorClass: string;
  segment: string | null;
  size: number;
  periods: LicenseMediationCohortV2PeriodView[];
  completePeriods: number;
  firstAgreedRate: number | null;
  halfAge: number | null;
  halfCensored: boolean;
  strongestPeriod: number | null;
  strongestTies: number;
  finalCumulativeAgreed: number | null;
  finalCumulativeResolved: number | null;
  finalAdjournedPendingRate: number | null;
  substituteShare: number | null;
  substituteCoverage: number | null;
  medianAgreedRate: number | null;
  volatility: number | null;
  longestZeroAgreedStreak: number;
  concentration: number | null;
}

export interface LicenseMediationCohortV2Summary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseMediationCohortV2View[];
  merged: {
    period: number; atRisk: number; agreed: number; impasse: number;
    withdrawn: number; resolved: number; adjournedPending: number;
    cohorts: number; agreedRate: number | null; impasseRate: number | null;
    resolutionRate: number | null; adjournedPendingRate: number | null;
    cumulativeAgreed: number | null; cumulativeResolved: number | null;
    substituteShare: number | null; substituteCoverage: number | null;
  }[];
  mergedCumulativeAgreed: number | null;
  ranking: { cohortId: string; cumulativeAgreed: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseMediationCohortV2s(
  cohorts: LicenseMediationCohortV2[],
  config: LicenseMediationCohortV2Config = {},
): LicenseMediationCohortV2Summary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.mediationClass || !c.mediatorClass) {
      throw new Error("cohortId/licenseKind/mediationClass/mediatorClass required");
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

  const views: LicenseMediationCohortV2View[] = cohorts.map((c) => {
    let cumAgreed = 0;
    let cumResolved = 0;
    let seenCensored = false;
    const periods: LicenseMediationCohortV2PeriodView[] = c.periods.map((p, idx) => {
      const withdrawn = p.withdrawn ?? 0;
      const adjournedPending = p.adjournedPending ?? 0;
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["agreed", p.agreed], ["impasse", p.impasse], ["withdrawn", withdrawn], ["adjournedPending", adjournedPending]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      const resolved = p.agreed + p.impasse + withdrawn;
      if (p.atRisk > c.size) problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      if (p.atRisk > c.size - cumResolved) problems.push(`${c.cohortId}:at-risk-exceeds-unresolved@${idx}`);
      if (resolved > p.atRisk) problems.push(`${c.cohortId}:resolved-exceeds-at-risk@${idx}`);
      cumAgreed += p.agreed;
      cumResolved += resolved;
      if (cumResolved > c.size) problems.push(`${c.cohortId}:cumulative-resolved-exceeds-size@${idx}`);
      if (adjournedPending > c.size - cumResolved) {
        problems.push(`${c.cohortId}:adjourned-pending-exceeds-unresolved@${idx}`);
      }
      let remote: number | null = null;
      let shuttleMediated: number | null = null;
      let substitute: number | null = null;
      const hasPartial = p.remoteMediated !== undefined;
      const hasShuttle = p.shuttleMediated !== undefined;
      if (hasPartial !== hasShuttle) {
        problems.push(`${c.cohortId}:substitute-mediated-incomplete@${idx}`);
      } else if (hasPartial && hasShuttle) {
        remote = p.remoteMediated as number;
        shuttleMediated = p.shuttleMediated as number;
        for (const [name, v] of [["remoteMediated", remote], ["shuttleMediated", shuttleMediated]] as const) {
          if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
        }
        substitute = remote + shuttleMediated;
        if (substitute > p.agreed) {
          problems.push(`${c.cohortId}:substitute-mediated-exceeds-agreed@${idx}`);
        }
      }
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const agreedRate = p.complete && p.atRisk > 0 ? p.agreed / p.atRisk : null;
      const impasseRate = p.complete && p.atRisk > 0 ? p.impasse / p.atRisk : null;
      const resolutionRate = p.complete && p.atRisk > 0 ? resolved / p.atRisk : null;
      const adjournedPendingRate = p.complete ? adjournedPending / c.size : null;
      if (p.claimedAgreedRate !== undefined && p.claimedAgreedRate !== null) {
        if (agreedRate === null || Math.abs(p.claimedAgreedRate - agreedRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-agreed-rate-mismatch@${idx}`);
        }
      }
      if (config.maxPeriodImpasseRate !== undefined && impasseRate !== null
        && impasseRate > config.maxPeriodImpasseRate + EPS) {
        problems.push(`${c.cohortId}:period-impasse-rate-above-cap@${idx}`);
      }
      return {
        period: p.period, atRisk: p.atRisk, agreed: p.agreed,
        impasse: p.impasse, withdrawn, resolved, adjournedPending,
        remoteMediated: remote, shuttleMediated, substituteMediated: substitute,
        complete: p.complete, agreedRate, impasseRate, resolutionRate,
        adjournedPendingRate,
        cumulativeAgreed: p.complete ? cumAgreed / c.size : null,
        cumulativeResolved: p.complete ? cumResolved / c.size : null,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstAgreedRate = periods[0]?.agreedRate ?? null;
    let halfAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeAgreed !== null && p.cumulativeAgreed >= 0.5 - EPS) { halfAge = p.period; break; }
    }
    let strongestPeriod: number | null = null;
    let strongestTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.agreedRate === null) continue;
      if (p.agreedRate > strongestRate + EPS) { strongestRate = p.agreedRate; strongestPeriod = p.period; strongestTies = 1; }
      else if (Math.abs(p.agreedRate - strongestRate) <= EPS) strongestTies++;
    }
    const last = completeViews[completeViews.length - 1];
    const finalCumulativeAgreed = last ? last.cumulativeAgreed : null;
    const finalCumulativeResolved = last ? last.cumulativeResolved : null;
    const finalAdjournedPendingRate = last ? last.adjournedPendingRate : null;
    let subReported = 0, subTotal = 0, subBase = 0;
    for (const p of completeViews) {
      if (p.substituteMediated !== null) {
        subReported++; subTotal += p.substituteMediated; subBase += p.agreed;
      }
    }
    const substituteCoverage = completeViews.length ? subReported / completeViews.length : null;
    const substituteShare = subReported > 0 && subBase > 0 ? subTotal / subBase : null;
    const agreedRates = completeViews.map((p) => p.agreedRate).filter((r): r is number => r !== null);
    let medianAgreedRate: number | null = null;
    let volatility: number | null = null;
    if (agreedRates.length) {
      const sorted = [...agreedRates].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      medianAgreedRate = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      const mean = agreedRates.reduce((s, r) => s + r, 0) / agreedRates.length;
      volatility = Math.sqrt(agreedRates.reduce((s, r) => s + (r - mean) ** 2, 0) / agreedRates.length);
    }
    let longestZeroAgreedStreak = 0, streak = 0;
    for (const p of completeViews) {
      streak = p.agreed === 0 ? streak + 1 : 0;
      longestZeroAgreedStreak = Math.max(longestZeroAgreedStreak, streak);
    }
    const cumAgreedTotal = completeViews.reduce((s, p) => s + p.agreed, 0);
    const concentration = cumAgreedTotal > 0
      ? completeViews.reduce((s, p) => s + p.agreed ** 2, 0) / cumAgreedTotal ** 2
      : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeAgreed !== undefined && finalCumulativeAgreed !== null
      && finalCumulativeAgreed < config.minFinalCumulativeAgreed - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-agreed-below-floor`);
    }
    if (config.maxFinalAdjournedPendingRate !== undefined && finalAdjournedPendingRate !== null
      && finalAdjournedPendingRate > config.maxFinalAdjournedPendingRate + EPS) {
      problems.push(`${c.cohortId}:final-adjourned-pending-rate-above-cap`);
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
      mediationClass: c.mediationClass, mediatorClass: c.mediatorClass,
      segment: c.segment ?? null, size: c.size, periods,
      completePeriods: completeViews.length, firstAgreedRate, halfAge,
      halfCensored: halfAge === null, strongestPeriod, strongestTies,
      finalCumulativeAgreed, finalCumulativeResolved,
      finalAdjournedPendingRate, substituteShare, substituteCoverage,
      medianAgreedRate, volatility, longestZeroAgreedStreak, concentration,
    };
  });

  const base = views[0];
  const sameIdentity = (v: LicenseMediationCohortV2View) => base
    && v.licenseKind === base.licenseKind
    && v.mediationClass === base.mediationClass
    && v.mediatorClass === base.mediatorClass
    && v.segment !== null && v.segment === base.segment;
  const segOnly = (v: LicenseMediationCohortV2View) => base
    && v.licenseKind === base.licenseKind
    && v.mediationClass === base.mediationClass
    && v.mediatorClass === base.mediatorClass;
  const comparable = base ? views.filter((v) => {
    if (sameIdentity(v)) return true;
    excluded.push(segOnly(v) ? `${v.cohortId}:incomparable-segment` : `${v.cohortId}:incomparable`);
    return false;
  }) : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseMediationCohortV2Summary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, agreed = 0, impasse = 0, withdrawn = 0, adjournedPending = 0, count = 0;
    let cumAgreedTotal = 0, cumResolvedTotal = 0, sizeTotal = 0;
    let subReported = 0, subTotal = 0, subBase = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; agreed += p.agreed; impasse += p.impasse;
        withdrawn += p.withdrawn; adjournedPending += p.adjournedPending; count++;
        sizeTotal += v.size;
        const prior = v.periods.slice(0, age + 1).filter((q) => q.complete);
        cumAgreedTotal += prior.reduce((s, q) => s + q.agreed, 0);
        cumResolvedTotal += prior.reduce((s, q) => s + q.resolved, 0);
        if (p.substituteMediated !== null) {
          subReported++; subTotal += p.substituteMediated; subBase += p.agreed;
        }
      }
    }
    const resolved = agreed + impasse + withdrawn;
    merged.push({
      period: age, atRisk, agreed, impasse, withdrawn, resolved,
      adjournedPending, cohorts: count,
      agreedRate: count > 0 && atRisk > 0 ? agreed / atRisk : null,
      impasseRate: count > 0 && atRisk > 0 ? impasse / atRisk : null,
      resolutionRate: count > 0 && atRisk > 0 ? resolved / atRisk : null,
      adjournedPendingRate: count > 0 && sizeTotal > 0 ? adjournedPending / sizeTotal : null,
      cumulativeAgreed: count > 0 && sizeTotal > 0 ? cumAgreedTotal / sizeTotal : null,
      cumulativeResolved: count > 0 && sizeTotal > 0 ? cumResolvedTotal / sizeTotal : null,
      substituteShare: subReported > 0 && subBase > 0 ? subTotal / subBase : null,
      substituteCoverage: count > 0 ? subReported / count : null,
    });
  }
  const mergedCumulativeAgreed = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeAgreed !== null)?.cumulativeAgreed ?? null
    : null;
  if (config.claimedMergedCumulativeAgreed !== undefined && config.claimedMergedCumulativeAgreed !== null) {
    if (mergedCumulativeAgreed === null
      || Math.abs(config.claimedMergedCumulativeAgreed - mergedCumulativeAgreed) > EPS) {
      problems.push("claimed-merged-cumulative-mismatch");
    }
  }

  const ranking: LicenseMediationCohortV2Summary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeAgreed: number }[] = [];
    for (const v of views) {
      if (!sameIdentity(v)) {
        excluded.push(segOnly(v)
          ? `${v.cohortId}:compare-excluded-incomparable-segment`
          : `${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeAgreed === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeAgreed: p.cumulativeAgreed });
    }
    entries.sort((a, b) => b.cumulativeAgreed - a.cumulativeAgreed);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeAgreed - e.cumulativeAgreed) <= EPS
        ? ranking[i - 1].rank : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeAgreed))
        - Math.min(...entries.map((e) => e.cumulativeAgreed));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.mediationClass, v.mediatorClass, v.segment, v.size,
    v.periods.map((p) => [
      p.period, p.atRisk, p.agreed, p.impasse, p.withdrawn, p.adjournedPending,
      p.remoteMediated, p.shuttleMediated, p.complete,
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
    cohorts: views, merged, mergedCumulativeAgreed, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseMediationCohortV2sPassed(
  cohorts: LicenseMediationCohortV2[],
  config: LicenseMediationCohortV2Config = {},
): LicenseMediationCohortV2Summary {
  const summary = summarizeLicenseMediationCohortV2s(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-mediation-cohort-v2 not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
