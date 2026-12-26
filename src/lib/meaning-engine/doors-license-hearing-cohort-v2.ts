// 意义引擎许可听证队列二版片 · 新功能(liudi-new-s4w171-1225)
//
// 定版口径:
// - 本片只定许可听证队列二版 license-hearing-cohort-v2 口径模型,
//   不真收费、不真排期/举行听证、不真通知当事人、不碰 D1、不
//   部署。金额/许可密钥原文不出现不计算,price=null。默认关
//   fail-closed。同名先查:无一版亦无二版,本片为首建二版口径。
// - 与相邻分工:申诉队列管申诉裁决曲线,撤销队列管违规撤销本
//   身;本片管多批许可听证按听证年龄对齐的开庭曲线——已开庭
//   (held)与放弃听证(waived)与庭前和解(settled)三账分开,
//   和解不冒充已开庭也不冒充放弃,改期待排不冒充已开庭。开庭
//   ≠裁决结果,判定备齐≠已真开庭≠已收费≠已送达,不产生权益。
// - 四对齐才可比:许可类 licenseKind+听证类 hearingClass+
//   审理类 forumClass+客群段 segment 都相同才进合并与排名,异
//   段 incomparable-segment 排除点名、合并混口径
//   mixed-cohorts 点名,缺段判 invalid 点名。标签只作标签不带
//   价格,排期期限不写死。
// - 逐期 atRisk/held/waived/settled:atRisk 为期初待听证存
//   量,恒 held+waived+settled<=atRisk<=size,atRisk 不超
//   size-此前累计已出口,累计已出口不超 size(回流点名)。开庭
//   率=held/atRisk、放弃率=waived/atRisk、出口率=已出口
//   /atRisk 分开报,atRisk 零恒 null,censored 率与累计恒 null
//   且其后 complete 恒挡,声明开庭率重算对版。
// - 改期等待 rescheduledPending:已改期未重排的存量,仍计入待
//   听证存量之内对账、不算已开庭也不算放弃,恒
//   rescheduledPending<=size-累计已出口,超了逐期点名;逐期改
//   期率=等待/size 重算,末期改期率上限未注入不垫判定、超限点
//   名(防靠反复改期把未开庭藏成等待还报低放弃)。
// - 替代开庭分账:remoteHeld(远程开庭)/paperHeld(书面审理)
//   逐期可报,报了必须两件齐且和不超当期 held,不齐/超界逐期
//   点名;没报恒 null 不猜,覆盖率如实报,合并替代占比按已报完
//   整期加权。远程/书面永不冒充现场开庭、永不冲抵开庭/放弃
//   曲线。
// - 风险分布:开庭率中位数(偶数取中间两数均值)、波动=总体标
//   准差、零开庭最长连串(只数完整期)、开庭集中度=逐期开庭
//   量平方和/累计开庭平方;无有效数据/累计开庭零恒 null 不
//   垫。新门槛(替代占比/波动/集中度/末期改期率上限)未注入不
//   垫判定,注入超限逐件点名。
// - 累计开庭率=累计开庭/size、累计出口率=累计已出口/size(非
//   连乘);首期开庭率单列,过半年龄未过半 censored null 不外
//   推,最强开庭期并列取最早点名并列数。合并按年龄加权不简单
//   平均;同年龄比较累计开庭高靠前、并列同名次、极差对版,未
//   完整/异类/异听证/异审理/异段排除点名。
// - 样本/成熟门未配置不下结论;逐期放弃率/末期累计开庭下限未
//   注入不垫判定,超限/跌破点名。声明合并累计开庭/指纹(FNV-1a
//   明标不冒充签名)重算全等,空批恒不通过,原文标识/金额/密
//   钥恒挡。默认关 fail-closed,关着判定照常、passed 恒
//   false、断言抛。

export interface LicenseHearingCohortV2Period {
  period: number;
  atRisk: number;
  held: number;
  waived: number;
  settled?: number;
  rescheduledPending?: number;
  remoteHeld?: number;
  paperHeld?: number;
  complete: boolean;
  claimedHeldRate?: number | null;
}

export interface LicenseHearingCohortV2 {
  cohortId: string;
  licenseKind: string;
  hearingClass: string;
  forumClass: string;
  segment?: string;
  size: number;
  periods: LicenseHearingCohortV2Period[];
}

export interface LicenseHearingCohortV2Config {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodWaivedRate?: number;
  minFinalCumulativeHeld?: number;
  maxFinalRescheduledPendingRate?: number;
  maxSubstituteShare?: number;
  maxVolatility?: number;
  maxConcentration?: number;
  compareAge?: number;
  claimedMergedCumulativeHeld?: number | null;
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

export interface LicenseHearingCohortV2PeriodView {
  period: number;
  atRisk: number;
  held: number;
  waived: number;
  settled: number;
  resolved: number;
  rescheduledPending: number;
  remoteHeld: number | null;
  paperHeld: number | null;
  substituteHeld: number | null;
  complete: boolean;
  heldRate: number | null;
  waivedRate: number | null;
  resolutionRate: number | null;
  rescheduledPendingRate: number | null;
  cumulativeHeld: number | null;
  cumulativeResolved: number | null;
}

export interface LicenseHearingCohortV2View {
  cohortId: string;
  licenseKind: string;
  hearingClass: string;
  forumClass: string;
  segment: string | null;
  size: number;
  periods: LicenseHearingCohortV2PeriodView[];
  completePeriods: number;
  firstHeldRate: number | null;
  halfAge: number | null;
  halfCensored: boolean;
  strongestPeriod: number | null;
  strongestTies: number;
  finalCumulativeHeld: number | null;
  finalCumulativeResolved: number | null;
  finalRescheduledPendingRate: number | null;
  substituteShare: number | null;
  substituteCoverage: number | null;
  medianHeldRate: number | null;
  volatility: number | null;
  longestZeroHeldStreak: number;
  concentration: number | null;
}

export interface LicenseHearingCohortV2Summary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseHearingCohortV2View[];
  merged: {
    period: number; atRisk: number; held: number; waived: number;
    settled: number; resolved: number; rescheduledPending: number;
    cohorts: number; heldRate: number | null; waivedRate: number | null;
    resolutionRate: number | null; rescheduledPendingRate: number | null;
    cumulativeHeld: number | null; cumulativeResolved: number | null;
    substituteShare: number | null; substituteCoverage: number | null;
  }[];
  mergedCumulativeHeld: number | null;
  ranking: { cohortId: string; cumulativeHeld: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseHearingCohortV2s(
  cohorts: LicenseHearingCohortV2[],
  config: LicenseHearingCohortV2Config = {},
): LicenseHearingCohortV2Summary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.hearingClass || !c.forumClass) {
      throw new Error("cohortId/licenseKind/hearingClass/forumClass required");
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

  const views: LicenseHearingCohortV2View[] = cohorts.map((c) => {
    let cumHeld = 0;
    let cumResolved = 0;
    let seenCensored = false;
    const periods: LicenseHearingCohortV2PeriodView[] = c.periods.map((p, idx) => {
      const settled = p.settled ?? 0;
      const rescheduledPending = p.rescheduledPending ?? 0;
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["held", p.held], ["waived", p.waived], ["settled", settled], ["rescheduledPending", rescheduledPending]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      const resolved = p.held + p.waived + settled;
      if (p.atRisk > c.size) problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      if (p.atRisk > c.size - cumResolved) problems.push(`${c.cohortId}:at-risk-exceeds-unresolved@${idx}`);
      if (resolved > p.atRisk) problems.push(`${c.cohortId}:resolved-exceeds-at-risk@${idx}`);
      cumHeld += p.held;
      cumResolved += resolved;
      if (cumResolved > c.size) problems.push(`${c.cohortId}:cumulative-resolved-exceeds-size@${idx}`);
      if (rescheduledPending > c.size - cumResolved) {
        problems.push(`${c.cohortId}:rescheduled-pending-exceeds-unresolved@${idx}`);
      }
      let partial: number | null = null;
      let paperHeld: number | null = null;
      let substitute: number | null = null;
      const hasPartial = p.remoteHeld !== undefined;
      const hasRemanded = p.paperHeld !== undefined;
      if (hasPartial !== hasRemanded) {
        problems.push(`${c.cohortId}:substitute-held-incomplete@${idx}`);
      } else if (hasPartial && hasRemanded) {
        partial = p.remoteHeld as number;
        paperHeld = p.paperHeld as number;
        for (const [name, v] of [["remoteHeld", partial], ["paperHeld", paperHeld]] as const) {
          if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
        }
        substitute = partial + paperHeld;
        if (substitute > p.held) {
          problems.push(`${c.cohortId}:substitute-held-exceeds-held@${idx}`);
        }
      }
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const heldRate = p.complete && p.atRisk > 0 ? p.held / p.atRisk : null;
      const waivedRate = p.complete && p.atRisk > 0 ? p.waived / p.atRisk : null;
      const resolutionRate = p.complete && p.atRisk > 0 ? resolved / p.atRisk : null;
      const rescheduledPendingRate = p.complete ? rescheduledPending / c.size : null;
      if (p.claimedHeldRate !== undefined && p.claimedHeldRate !== null) {
        if (heldRate === null || Math.abs(p.claimedHeldRate - heldRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-held-rate-mismatch@${idx}`);
        }
      }
      if (config.maxPeriodWaivedRate !== undefined && waivedRate !== null
        && waivedRate > config.maxPeriodWaivedRate + EPS) {
        problems.push(`${c.cohortId}:period-waived-rate-above-cap@${idx}`);
      }
      return {
        period: p.period, atRisk: p.atRisk, held: p.held,
        waived: p.waived, settled, resolved, rescheduledPending,
        remoteHeld: partial, paperHeld, substituteHeld: substitute,
        complete: p.complete, heldRate, waivedRate, resolutionRate,
        rescheduledPendingRate,
        cumulativeHeld: p.complete ? cumHeld / c.size : null,
        cumulativeResolved: p.complete ? cumResolved / c.size : null,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstHeldRate = periods[0]?.heldRate ?? null;
    let halfAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeHeld !== null && p.cumulativeHeld >= 0.5 - EPS) { halfAge = p.period; break; }
    }
    let strongestPeriod: number | null = null;
    let strongestTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.heldRate === null) continue;
      if (p.heldRate > strongestRate + EPS) { strongestRate = p.heldRate; strongestPeriod = p.period; strongestTies = 1; }
      else if (Math.abs(p.heldRate - strongestRate) <= EPS) strongestTies++;
    }
    const last = completeViews[completeViews.length - 1];
    const finalCumulativeHeld = last ? last.cumulativeHeld : null;
    const finalCumulativeResolved = last ? last.cumulativeResolved : null;
    const finalRescheduledPendingRate = last ? last.rescheduledPendingRate : null;
    let subReported = 0, subTotal = 0, subBase = 0;
    for (const p of completeViews) {
      if (p.substituteHeld !== null) {
        subReported++; subTotal += p.substituteHeld; subBase += p.held;
      }
    }
    const substituteCoverage = completeViews.length ? subReported / completeViews.length : null;
    const substituteShare = subReported > 0 && subBase > 0 ? subTotal / subBase : null;
    const heldRates = completeViews.map((p) => p.heldRate).filter((r): r is number => r !== null);
    let medianHeldRate: number | null = null;
    let volatility: number | null = null;
    if (heldRates.length) {
      const sorted = [...heldRates].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      medianHeldRate = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      const mean = heldRates.reduce((s, r) => s + r, 0) / heldRates.length;
      volatility = Math.sqrt(heldRates.reduce((s, r) => s + (r - mean) ** 2, 0) / heldRates.length);
    }
    let longestZeroHeldStreak = 0, streak = 0;
    for (const p of completeViews) {
      streak = p.held === 0 ? streak + 1 : 0;
      longestZeroHeldStreak = Math.max(longestZeroHeldStreak, streak);
    }
    const cumHeldTotal = completeViews.reduce((s, p) => s + p.held, 0);
    const concentration = cumHeldTotal > 0
      ? completeViews.reduce((s, p) => s + p.held ** 2, 0) / cumHeldTotal ** 2
      : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeHeld !== undefined && finalCumulativeHeld !== null
      && finalCumulativeHeld < config.minFinalCumulativeHeld - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-held-below-floor`);
    }
    if (config.maxFinalRescheduledPendingRate !== undefined && finalRescheduledPendingRate !== null
      && finalRescheduledPendingRate > config.maxFinalRescheduledPendingRate + EPS) {
      problems.push(`${c.cohortId}:final-rescheduled-pending-rate-above-cap`);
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
      hearingClass: c.hearingClass, forumClass: c.forumClass,
      segment: c.segment ?? null, size: c.size, periods,
      completePeriods: completeViews.length, firstHeldRate, halfAge,
      halfCensored: halfAge === null, strongestPeriod, strongestTies,
      finalCumulativeHeld, finalCumulativeResolved,
      finalRescheduledPendingRate, substituteShare, substituteCoverage,
      medianHeldRate, volatility, longestZeroHeldStreak, concentration,
    };
  });

  const base = views[0];
  const sameIdentity = (v: LicenseHearingCohortV2View) => base
    && v.licenseKind === base.licenseKind
    && v.hearingClass === base.hearingClass
    && v.forumClass === base.forumClass
    && v.segment !== null && v.segment === base.segment;
  const segOnly = (v: LicenseHearingCohortV2View) => base
    && v.licenseKind === base.licenseKind
    && v.hearingClass === base.hearingClass
    && v.forumClass === base.forumClass;
  const comparable = base ? views.filter((v) => {
    if (sameIdentity(v)) return true;
    excluded.push(segOnly(v) ? `${v.cohortId}:incomparable-segment` : `${v.cohortId}:incomparable`);
    return false;
  }) : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseHearingCohortV2Summary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, held = 0, waived = 0, settled = 0, rescheduledPending = 0, count = 0;
    let cumHeldTotal = 0, cumResolvedTotal = 0, sizeTotal = 0;
    let subReported = 0, subTotal = 0, subBase = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; held += p.held; waived += p.waived;
        settled += p.settled; rescheduledPending += p.rescheduledPending; count++;
        sizeTotal += v.size;
        const prior = v.periods.slice(0, age + 1).filter((q) => q.complete);
        cumHeldTotal += prior.reduce((s, q) => s + q.held, 0);
        cumResolvedTotal += prior.reduce((s, q) => s + q.resolved, 0);
        if (p.substituteHeld !== null) {
          subReported++; subTotal += p.substituteHeld; subBase += p.held;
        }
      }
    }
    const resolved = held + waived + settled;
    merged.push({
      period: age, atRisk, held, waived, settled, resolved,
      rescheduledPending, cohorts: count,
      heldRate: count > 0 && atRisk > 0 ? held / atRisk : null,
      waivedRate: count > 0 && atRisk > 0 ? waived / atRisk : null,
      resolutionRate: count > 0 && atRisk > 0 ? resolved / atRisk : null,
      rescheduledPendingRate: count > 0 && sizeTotal > 0 ? rescheduledPending / sizeTotal : null,
      cumulativeHeld: count > 0 && sizeTotal > 0 ? cumHeldTotal / sizeTotal : null,
      cumulativeResolved: count > 0 && sizeTotal > 0 ? cumResolvedTotal / sizeTotal : null,
      substituteShare: subReported > 0 && subBase > 0 ? subTotal / subBase : null,
      substituteCoverage: count > 0 ? subReported / count : null,
    });
  }
  const mergedCumulativeHeld = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeHeld !== null)?.cumulativeHeld ?? null
    : null;
  if (config.claimedMergedCumulativeHeld !== undefined && config.claimedMergedCumulativeHeld !== null) {
    if (mergedCumulativeHeld === null
      || Math.abs(config.claimedMergedCumulativeHeld - mergedCumulativeHeld) > EPS) {
      problems.push("claimed-merged-cumulative-mismatch");
    }
  }

  const ranking: LicenseHearingCohortV2Summary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeHeld: number }[] = [];
    for (const v of views) {
      if (!sameIdentity(v)) {
        excluded.push(segOnly(v)
          ? `${v.cohortId}:compare-excluded-incomparable-segment`
          : `${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeHeld === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeHeld: p.cumulativeHeld });
    }
    entries.sort((a, b) => b.cumulativeHeld - a.cumulativeHeld);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeHeld - e.cumulativeHeld) <= EPS
        ? ranking[i - 1].rank : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeHeld))
        - Math.min(...entries.map((e) => e.cumulativeHeld));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.hearingClass, v.forumClass, v.segment, v.size,
    v.periods.map((p) => [
      p.period, p.atRisk, p.held, p.waived, p.settled, p.rescheduledPending,
      p.remoteHeld, p.paperHeld, p.complete,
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
    cohorts: views, merged, mergedCumulativeHeld, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseHearingCohortV2sPassed(
  cohorts: LicenseHearingCohortV2[],
  config: LicenseHearingCohortV2Config = {},
): LicenseHearingCohortV2Summary {
  const summary = summarizeLicenseHearingCohortV2s(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-hearing-cohort-v2 not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
