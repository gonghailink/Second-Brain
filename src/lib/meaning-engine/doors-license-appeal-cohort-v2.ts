// 意义引擎许可申诉队列二版片 · 新功能(liudi-new-s4w170-1225)
//
// 定版口径:
// - 本片只定许可申诉队列二版 license-appeal-cohort-v2 口径模型,
//   不真收费、不真受理/裁决申诉、不真通知申诉方、不碰 D1、不
//   部署。金额/许可密钥原文不出现不计算,price=null。默认关
//   fail-closed。同名先查:无一版亦无二版,本片为首建二版口径。
// - 与相邻分工:撤销队列管违规撤销本身,恢复队列管撤销后恢复,
//   终止队列管终止曲线;本片管多批许可申诉按申诉年龄对齐的裁
//   决曲线——申诉准予(granted,原决定被推翻)与驳回(denied,
//   原决定维持)与撤回(withdrawn)三账分开,撤回不冒充准予也
//   不冒充驳回,听证待决不冒充已裁。判定备齐≠已真裁决≠已收
//   费≠已送达,不产生权益。
// - 四对齐才可比:许可类 licenseKind+原决定类 decisionClass+
//   审理类 forumClass+客群段 segment 都相同才进合并与排名,异
//   段 incomparable-segment 排除点名、合并混口径
//   mixed-cohorts 点名,缺段判 invalid 点名。标签只作标签不带
//   价格,审理期限不写死。
// - 逐期 atRisk/granted/denied/withdrawn:atRisk 为期初待决
//   申诉存量,恒 granted+denied+withdrawn<=atRisk<=size,atRisk
//   不超 size-此前累计已决,累计已决不超 size(回流点名)。
//   准予率=granted/atRisk、驳回率=denied/atRisk、结案率=已决
//   /atRisk 分开报,atRisk 零恒 null,censored 率与累计恒 null
//   且其后 complete 恒挡,声明准予率重算对版。
// - 听证待决 hearingPending:已排期听证未裁的存量,仍计入待
//   决存量之内对账、不算已准也不算已驳,恒 hearingPending<=
//   size-累计已决,超了逐期点名;逐期听证待决率=待决/size 重
//   算,末期听证待决率上限未注入不垫判定、超限点名(防靠久拖
//   听证把未裁藏成待决还报低驳回)。
// - 替代准予分账:partialRelief(部分救济)/remanded(发回重
//   审)逐期可报,报了必须两件齐且和不超当期 granted,不齐/超
//   界逐期点名;没报恒 null 不猜,覆盖率如实报,合并替代占比按
//   已报完整期加权。部分救济/发回重审永不冒充全准予、永不冲
//   抵准予/驳回曲线。
// - 风险分布:准予率中位数(偶数取中间两数均值)、波动=总体标
//   准差、零准予最长连串(只数完整期)、准予集中度=逐期准予
//   量平方和/累计准予平方;无有效数据/累计准予零恒 null 不
//   垫。新门槛(替代占比/波动/集中度/末期听证待决率上限)未注
//   入不垫判定,注入超限逐件点名。
// - 累计准予率=累计准予/size、累计结案率=累计已决/size(非连
//   乘);首期准予率单列,过半年龄未过半 censored null 不外
//   推,最强准予期并列取最早点名并列数。合并按年龄加权不简单
//   平均;同年龄比较累计准予高靠前、并列同名次、极差对版,未
//   完整/异类/异决定/异审理/异段排除点名。
// - 样本/成熟门未配置不下结论;逐期驳回率/末期累计准予下限未
//   注入不垫判定,超限/跌破点名。声明合并累计准予/指纹(FNV-1a
//   明标不冒充签名)重算全等,空批恒不通过,原文标识/金额/密
//   钥恒挡。默认关 fail-closed,关着判定照常、passed 恒
//   false、断言抛。

export interface LicenseAppealCohortV2Period {
  period: number;
  atRisk: number;
  granted: number;
  denied: number;
  withdrawn?: number;
  hearingPending?: number;
  partialRelief?: number;
  remanded?: number;
  complete: boolean;
  claimedGrantRate?: number | null;
}

export interface LicenseAppealCohortV2 {
  cohortId: string;
  licenseKind: string;
  decisionClass: string;
  forumClass: string;
  segment?: string;
  size: number;
  periods: LicenseAppealCohortV2Period[];
}

export interface LicenseAppealCohortV2Config {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodDeniedRate?: number;
  minFinalCumulativeGranted?: number;
  maxFinalHearingPendingRate?: number;
  maxSubstituteShare?: number;
  maxVolatility?: number;
  maxConcentration?: number;
  compareAge?: number;
  claimedMergedCumulativeGranted?: number | null;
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

export interface LicenseAppealCohortV2PeriodView {
  period: number;
  atRisk: number;
  granted: number;
  denied: number;
  withdrawn: number;
  resolved: number;
  hearingPending: number;
  partialRelief: number | null;
  remanded: number | null;
  substituteGranted: number | null;
  complete: boolean;
  grantRate: number | null;
  deniedRate: number | null;
  resolutionRate: number | null;
  hearingPendingRate: number | null;
  cumulativeGranted: number | null;
  cumulativeResolved: number | null;
}

export interface LicenseAppealCohortV2View {
  cohortId: string;
  licenseKind: string;
  decisionClass: string;
  forumClass: string;
  segment: string | null;
  size: number;
  periods: LicenseAppealCohortV2PeriodView[];
  completePeriods: number;
  firstGrantRate: number | null;
  halfAge: number | null;
  halfCensored: boolean;
  strongestPeriod: number | null;
  strongestTies: number;
  finalCumulativeGranted: number | null;
  finalCumulativeResolved: number | null;
  finalHearingPendingRate: number | null;
  substituteShare: number | null;
  substituteCoverage: number | null;
  medianGrantRate: number | null;
  volatility: number | null;
  longestZeroGrantStreak: number;
  concentration: number | null;
}

export interface LicenseAppealCohortV2Summary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseAppealCohortV2View[];
  merged: {
    period: number; atRisk: number; granted: number; denied: number;
    withdrawn: number; resolved: number; hearingPending: number;
    cohorts: number; grantRate: number | null; deniedRate: number | null;
    resolutionRate: number | null; hearingPendingRate: number | null;
    cumulativeGranted: number | null; cumulativeResolved: number | null;
    substituteShare: number | null; substituteCoverage: number | null;
  }[];
  mergedCumulativeGranted: number | null;
  ranking: { cohortId: string; cumulativeGranted: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseAppealCohortV2s(
  cohorts: LicenseAppealCohortV2[],
  config: LicenseAppealCohortV2Config = {},
): LicenseAppealCohortV2Summary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.decisionClass || !c.forumClass) {
      throw new Error("cohortId/licenseKind/decisionClass/forumClass required");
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

  const views: LicenseAppealCohortV2View[] = cohorts.map((c) => {
    let cumGranted = 0;
    let cumResolved = 0;
    let seenCensored = false;
    const periods: LicenseAppealCohortV2PeriodView[] = c.periods.map((p, idx) => {
      const withdrawn = p.withdrawn ?? 0;
      const hearingPending = p.hearingPending ?? 0;
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["granted", p.granted], ["denied", p.denied], ["withdrawn", withdrawn], ["hearingPending", hearingPending]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      const resolved = p.granted + p.denied + withdrawn;
      if (p.atRisk > c.size) problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      if (p.atRisk > c.size - cumResolved) problems.push(`${c.cohortId}:at-risk-exceeds-unresolved@${idx}`);
      if (resolved > p.atRisk) problems.push(`${c.cohortId}:resolved-exceeds-at-risk@${idx}`);
      cumGranted += p.granted;
      cumResolved += resolved;
      if (cumResolved > c.size) problems.push(`${c.cohortId}:cumulative-resolved-exceeds-size@${idx}`);
      if (hearingPending > c.size - cumResolved) {
        problems.push(`${c.cohortId}:hearing-pending-exceeds-unresolved@${idx}`);
      }
      let partial: number | null = null;
      let remanded: number | null = null;
      let substitute: number | null = null;
      const hasPartial = p.partialRelief !== undefined;
      const hasRemanded = p.remanded !== undefined;
      if (hasPartial !== hasRemanded) {
        problems.push(`${c.cohortId}:substitute-grant-incomplete@${idx}`);
      } else if (hasPartial && hasRemanded) {
        partial = p.partialRelief as number;
        remanded = p.remanded as number;
        for (const [name, v] of [["partialRelief", partial], ["remanded", remanded]] as const) {
          if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
        }
        substitute = partial + remanded;
        if (substitute > p.granted) {
          problems.push(`${c.cohortId}:substitute-grant-exceeds-granted@${idx}`);
        }
      }
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const grantRate = p.complete && p.atRisk > 0 ? p.granted / p.atRisk : null;
      const deniedRate = p.complete && p.atRisk > 0 ? p.denied / p.atRisk : null;
      const resolutionRate = p.complete && p.atRisk > 0 ? resolved / p.atRisk : null;
      const hearingPendingRate = p.complete ? hearingPending / c.size : null;
      if (p.claimedGrantRate !== undefined && p.claimedGrantRate !== null) {
        if (grantRate === null || Math.abs(p.claimedGrantRate - grantRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-grant-rate-mismatch@${idx}`);
        }
      }
      if (config.maxPeriodDeniedRate !== undefined && deniedRate !== null
        && deniedRate > config.maxPeriodDeniedRate + EPS) {
        problems.push(`${c.cohortId}:period-denied-rate-above-cap@${idx}`);
      }
      return {
        period: p.period, atRisk: p.atRisk, granted: p.granted,
        denied: p.denied, withdrawn, resolved, hearingPending,
        partialRelief: partial, remanded, substituteGranted: substitute,
        complete: p.complete, grantRate, deniedRate, resolutionRate,
        hearingPendingRate,
        cumulativeGranted: p.complete ? cumGranted / c.size : null,
        cumulativeResolved: p.complete ? cumResolved / c.size : null,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstGrantRate = periods[0]?.grantRate ?? null;
    let halfAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeGranted !== null && p.cumulativeGranted >= 0.5 - EPS) { halfAge = p.period; break; }
    }
    let strongestPeriod: number | null = null;
    let strongestTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.grantRate === null) continue;
      if (p.grantRate > strongestRate + EPS) { strongestRate = p.grantRate; strongestPeriod = p.period; strongestTies = 1; }
      else if (Math.abs(p.grantRate - strongestRate) <= EPS) strongestTies++;
    }
    const last = completeViews[completeViews.length - 1];
    const finalCumulativeGranted = last ? last.cumulativeGranted : null;
    const finalCumulativeResolved = last ? last.cumulativeResolved : null;
    const finalHearingPendingRate = last ? last.hearingPendingRate : null;
    let subReported = 0, subTotal = 0, subBase = 0;
    for (const p of completeViews) {
      if (p.substituteGranted !== null) {
        subReported++; subTotal += p.substituteGranted; subBase += p.granted;
      }
    }
    const substituteCoverage = completeViews.length ? subReported / completeViews.length : null;
    const substituteShare = subReported > 0 && subBase > 0 ? subTotal / subBase : null;
    const grantRates = completeViews.map((p) => p.grantRate).filter((r): r is number => r !== null);
    let medianGrantRate: number | null = null;
    let volatility: number | null = null;
    if (grantRates.length) {
      const sorted = [...grantRates].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      medianGrantRate = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      const mean = grantRates.reduce((s, r) => s + r, 0) / grantRates.length;
      volatility = Math.sqrt(grantRates.reduce((s, r) => s + (r - mean) ** 2, 0) / grantRates.length);
    }
    let longestZeroGrantStreak = 0, streak = 0;
    for (const p of completeViews) {
      streak = p.granted === 0 ? streak + 1 : 0;
      longestZeroGrantStreak = Math.max(longestZeroGrantStreak, streak);
    }
    const cumGrantTotal = completeViews.reduce((s, p) => s + p.granted, 0);
    const concentration = cumGrantTotal > 0
      ? completeViews.reduce((s, p) => s + p.granted ** 2, 0) / cumGrantTotal ** 2
      : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeGranted !== undefined && finalCumulativeGranted !== null
      && finalCumulativeGranted < config.minFinalCumulativeGranted - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-granted-below-floor`);
    }
    if (config.maxFinalHearingPendingRate !== undefined && finalHearingPendingRate !== null
      && finalHearingPendingRate > config.maxFinalHearingPendingRate + EPS) {
      problems.push(`${c.cohortId}:final-hearing-pending-rate-above-cap`);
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
      decisionClass: c.decisionClass, forumClass: c.forumClass,
      segment: c.segment ?? null, size: c.size, periods,
      completePeriods: completeViews.length, firstGrantRate, halfAge,
      halfCensored: halfAge === null, strongestPeriod, strongestTies,
      finalCumulativeGranted, finalCumulativeResolved,
      finalHearingPendingRate, substituteShare, substituteCoverage,
      medianGrantRate, volatility, longestZeroGrantStreak, concentration,
    };
  });

  const base = views[0];
  const sameIdentity = (v: LicenseAppealCohortV2View) => base
    && v.licenseKind === base.licenseKind
    && v.decisionClass === base.decisionClass
    && v.forumClass === base.forumClass
    && v.segment !== null && v.segment === base.segment;
  const segOnly = (v: LicenseAppealCohortV2View) => base
    && v.licenseKind === base.licenseKind
    && v.decisionClass === base.decisionClass
    && v.forumClass === base.forumClass;
  const comparable = base ? views.filter((v) => {
    if (sameIdentity(v)) return true;
    excluded.push(segOnly(v) ? `${v.cohortId}:incomparable-segment` : `${v.cohortId}:incomparable`);
    return false;
  }) : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseAppealCohortV2Summary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, granted = 0, denied = 0, withdrawn = 0, hearingPending = 0, count = 0;
    let cumGrantedTotal = 0, cumResolvedTotal = 0, sizeTotal = 0;
    let subReported = 0, subTotal = 0, subBase = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; granted += p.granted; denied += p.denied;
        withdrawn += p.withdrawn; hearingPending += p.hearingPending; count++;
        sizeTotal += v.size;
        const prior = v.periods.slice(0, age + 1).filter((q) => q.complete);
        cumGrantedTotal += prior.reduce((s, q) => s + q.granted, 0);
        cumResolvedTotal += prior.reduce((s, q) => s + q.resolved, 0);
        if (p.substituteGranted !== null) {
          subReported++; subTotal += p.substituteGranted; subBase += p.granted;
        }
      }
    }
    const resolved = granted + denied + withdrawn;
    merged.push({
      period: age, atRisk, granted, denied, withdrawn, resolved,
      hearingPending, cohorts: count,
      grantRate: count > 0 && atRisk > 0 ? granted / atRisk : null,
      deniedRate: count > 0 && atRisk > 0 ? denied / atRisk : null,
      resolutionRate: count > 0 && atRisk > 0 ? resolved / atRisk : null,
      hearingPendingRate: count > 0 && sizeTotal > 0 ? hearingPending / sizeTotal : null,
      cumulativeGranted: count > 0 && sizeTotal > 0 ? cumGrantedTotal / sizeTotal : null,
      cumulativeResolved: count > 0 && sizeTotal > 0 ? cumResolvedTotal / sizeTotal : null,
      substituteShare: subReported > 0 && subBase > 0 ? subTotal / subBase : null,
      substituteCoverage: count > 0 ? subReported / count : null,
    });
  }
  const mergedCumulativeGranted = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeGranted !== null)?.cumulativeGranted ?? null
    : null;
  if (config.claimedMergedCumulativeGranted !== undefined && config.claimedMergedCumulativeGranted !== null) {
    if (mergedCumulativeGranted === null
      || Math.abs(config.claimedMergedCumulativeGranted - mergedCumulativeGranted) > EPS) {
      problems.push("claimed-merged-cumulative-mismatch");
    }
  }

  const ranking: LicenseAppealCohortV2Summary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeGranted: number }[] = [];
    for (const v of views) {
      if (!sameIdentity(v)) {
        excluded.push(segOnly(v)
          ? `${v.cohortId}:compare-excluded-incomparable-segment`
          : `${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeGranted === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeGranted: p.cumulativeGranted });
    }
    entries.sort((a, b) => b.cumulativeGranted - a.cumulativeGranted);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeGranted - e.cumulativeGranted) <= EPS
        ? ranking[i - 1].rank : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeGranted))
        - Math.min(...entries.map((e) => e.cumulativeGranted));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.decisionClass, v.forumClass, v.segment, v.size,
    v.periods.map((p) => [
      p.period, p.atRisk, p.granted, p.denied, p.withdrawn, p.hearingPending,
      p.partialRelief, p.remanded, p.complete,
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
    cohorts: views, merged, mergedCumulativeGranted, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseAppealCohortV2sPassed(
  cohorts: LicenseAppealCohortV2[],
  config: LicenseAppealCohortV2Config = {},
): LicenseAppealCohortV2Summary {
  const summary = summarizeLicenseAppealCohortV2s(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-appeal-cohort-v2 not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
