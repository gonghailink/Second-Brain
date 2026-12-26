// 意义引擎许可到期队列二版片 · 新功能(liudi-new-s4w164-1225)
//
// 定版口径:
// - 本片只定许可到期队列二版 license-expiry-cohort-v2 口径模型,
//   不真收费、不真到期处理、不真追踪被许可方、不碰 D1、不部署。
//   金额/许可密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与一版分工:一版管双对齐、毛/净到期分账、宽限补续、过半/最强;
//   二版补五件——三对齐(加客群段 segment)、宽限待决分账、替代
//   续期分账、净到期率风险分布、新门槛。判定备齐≠已真到期≠
//   已收费≠已送达,不产生权益。
// - 三对齐才可比:许可类 licenseKind+期限类 termClass+客群段
//   segment 都相同才进合并与排名,异段 incomparable-segment 排除
//   点名、合并混口径 mixed-cohorts 点名,缺段判 invalid 点名。
//   标签只作标签不带价格,期限长不写死。
// - 逐期 due/expired/lateRenewed 照一版:恒 lateRenewed<=expired
//   <=due,累计 due 不超规模,毛 expired 与净 netExpired 分开报,
//   补续不抹毛到期。逐期毛/净率 due 零恒 null,censored 率与累计
//   恒 null 且其后 complete 恒挡,声明净率重算对版。
// - 宽限待决 gracePending:到期未续中仍在宽限窗内未定案者,仍计
//   入净到期、不算已续也不算定案流失,恒 gracePending<=netExpired
//   超了逐期点名;逐期/累计待决率重算,累计待决上限未注入不垫
//   判定、超限点名(防靠宽限久拖把流失藏成待决还报低净到期)。
// - 替代续期分账:downgradedRenewed/pausedRenewed 逐期可报,报了
//   必须两件齐且和不超当期 lateRenewed,不齐/超界逐期点名;没报
//   恒 null 不猜,覆盖率如实报,合并替代占比按已报完整期加权。
//   降级/暂停续期永不冒充原期限续期、永不冲抵毛/净到期曲线。
// - 风险分布:净到期率中位数(偶数取中间两数均值)、波动=总体
//   标准差、零净到期最长连串(只数完整期)、净到期集中度=逐期
//   净到期量平方和/累计净到期平方;无有效数据/累计净为零恒 null
//   不垫。新门槛(替代占比/波动/集中度/累计待决上限)未注入不垫
//   判定,注入超限逐件点名。
// - 累计净到期率=累计净到期/size(非连乘);首期净率单列,过半
//   年龄未过半 censored null 不外推,最强期并列取最早点名并列数。
//   合并按年龄加权不简单平均;同年龄比较累计净低靠前、并列同
//   名次、极差对版,未完整/异类/异期限/异段排除点名。
// - 样本/成熟门未配置不下结论;逐期/末期净到期上限未注入不垫
//   判定,超限点名。声明合并累计净/指纹(FNV-1a 明标不冒充签名)
//   重算全等,空批恒不通过,原文标识/金额/密钥恒挡。默认关
//   fail-closed,关着判定照常、passed 恒 false、断言抛。

export interface LicenseExpiryCohortV2Period {
  period: number;
  due: number;
  expired: number;
  lateRenewed?: number;
  gracePending?: number;
  downgradedRenewed?: number;
  pausedRenewed?: number;
  complete: boolean;
  claimedNetRate?: number | null;
}

export interface LicenseExpiryCohortV2 {
  cohortId: string;
  licenseKind: string;
  termClass: string;
  segment?: string;
  size: number;
  periods: LicenseExpiryCohortV2Period[];
}

export interface LicenseExpiryCohortV2Config {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodNetRate?: number;
  maxFinalCumulativeNet?: number;
  maxFinalCumulativeGracePending?: number;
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

export interface LicenseExpiryCohortV2PeriodView {
  period: number;
  due: number;
  expired: number;
  lateRenewed: number;
  netExpired: number;
  gracePending: number;
  downgradedRenewed: number | null;
  pausedRenewed: number | null;
  substituteRenewed: number | null;
  complete: boolean;
  rate: number | null;
  netRate: number | null;
  gracePendingRate: number | null;
  cumulativeNet: number | null;
  cumulativeGracePending: number | null;
}

export interface LicenseExpiryCohortV2View {
  cohortId: string;
  licenseKind: string;
  termClass: string;
  segment: string | null;
  size: number;
  periods: LicenseExpiryCohortV2PeriodView[];
  completePeriods: number;
  firstNetRate: number | null;
  halfAge: number | null;
  halfCensored: boolean;
  strongestPeriod: number | null;
  strongestTies: number;
  finalCumulativeNet: number | null;
  finalCumulativeGracePending: number | null;
  substituteShare: number | null;
  substituteCoverage: number | null;
  medianNetRate: number | null;
  volatility: number | null;
  longestZeroNetStreak: number;
  concentration: number | null;
}

export interface LicenseExpiryCohortV2Summary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseExpiryCohortV2View[];
  merged: {
    period: number; due: number; expired: number; lateRenewed: number;
    netExpired: number; gracePending: number; cohorts: number;
    rate: number | null; netRate: number | null;
    gracePendingRate: number | null;
    cumulativeNet: number | null; cumulativeGracePending: number | null;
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

export function summarizeLicenseExpiryCohortV2s(
  cohorts: LicenseExpiryCohortV2[],
  config: LicenseExpiryCohortV2Config = {},
): LicenseExpiryCohortV2Summary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.termClass) {
      throw new Error("cohortId/licenseKind/termClass required");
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

  const views: LicenseExpiryCohortV2View[] = cohorts.map((c) => {
    let cumDue = 0;
    let cumNet = 0;
    let cumGrace = 0;
    let seenCensored = false;
    const periods: LicenseExpiryCohortV2PeriodView[] = c.periods.map((p, idx) => {
      const late = p.lateRenewed ?? 0;
      const grace = p.gracePending ?? 0;
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["due", p.due], ["expired", p.expired], ["lateRenewed", late], ["gracePending", grace]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      const netExpired = p.expired - late;
      if (p.expired > p.due) problems.push(`${c.cohortId}:expired-exceeds-due@${idx}`);
      if (late > p.expired) problems.push(`${c.cohortId}:late-exceeds-expired@${idx}`);
      if (grace > netExpired) problems.push(`${c.cohortId}:grace-pending-exceeds-net-expired@${idx}`);
      // 替代续期:报了必须两件齐且和不超 lateRenewed
      let downgraded: number | null = null;
      let paused: number | null = null;
      let substitute: number | null = null;
      const hasDown = p.downgradedRenewed !== undefined;
      const hasPaused = p.pausedRenewed !== undefined;
      if (hasDown !== hasPaused) {
        problems.push(`${c.cohortId}:substitute-renewal-incomplete@${idx}`);
      } else if (hasDown && hasPaused) {
        downgraded = p.downgradedRenewed as number;
        paused = p.pausedRenewed as number;
        for (const [name, v] of [["downgradedRenewed", downgraded], ["pausedRenewed", paused]] as const) {
          if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
        }
        substitute = downgraded + paused;
        if (substitute > late) problems.push(`${c.cohortId}:substitute-renewal-exceeds-late-renewed@${idx}`);
      }
      cumDue += p.due;
      if (cumDue > c.size) problems.push(`${c.cohortId}:cumulative-due-exceeds-size@${idx}`);
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const rate = p.complete && p.due > 0 ? p.expired / p.due : null;
      const netRate = p.complete && p.due > 0 ? netExpired / p.due : null;
      const gracePendingRate = p.complete && p.due > 0 ? grace / p.due : null;
      if (p.claimedNetRate !== undefined && p.claimedNetRate !== null) {
        if (netRate === null || Math.abs(p.claimedNetRate - netRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-net-rate-mismatch@${idx}`);
        }
      }
      if (config.maxPeriodNetRate !== undefined && netRate !== null
        && netRate > config.maxPeriodNetRate + EPS) {
        problems.push(`${c.cohortId}:period-net-rate-above-cap@${idx}`);
      }
      let cumulativeNet: number | null = null;
      let cumulativeGracePending: number | null = null;
      if (p.complete) {
        cumNet += netExpired;
        cumGrace += grace;
        cumulativeNet = cumNet / c.size;
        cumulativeGracePending = cumGrace / c.size;
      }
      return {
        period: p.period, due: p.due, expired: p.expired,
        lateRenewed: late, netExpired, gracePending: grace,
        downgradedRenewed: downgraded, pausedRenewed: paused,
        substituteRenewed: substitute,
        complete: p.complete, rate, netRate, gracePendingRate,
        cumulativeNet, cumulativeGracePending,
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
      if (p.netRate === null) continue;
      if (p.netRate > strongestRate + EPS) { strongestRate = p.netRate; strongestPeriod = p.period; strongestTies = 1; }
      else if (Math.abs(p.netRate - strongestRate) <= EPS) strongestTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeNet = lastComplete?.cumulativeNet ?? null;
    const finalCumulativeGracePending = lastComplete?.cumulativeGracePending ?? null;
    // 替代占比/覆盖:只按已报完整期
    const reported = completeViews.filter((p) => p.substituteRenewed !== null);
    const substituteCoverage = completeViews.length ? reported.length / completeViews.length : null;
    const reportedLate = reported.reduce((s, p) => s + p.lateRenewed, 0);
    const reportedSub = reported.reduce((s, p) => s + (p.substituteRenewed ?? 0), 0);
    const substituteShare = reported.length && reportedLate > 0 ? reportedSub / reportedLate : null;
    // 风险分布
    const netRates = completeViews.map((p) => p.netRate).filter((r): r is number => r !== null);
    let medianNetRate: number | null = null;
    let volatility: number | null = null;
    if (netRates.length) {
      const sorted = [...netRates].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      medianNetRate = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      const mean = netRates.reduce((s, r) => s + r, 0) / netRates.length;
      volatility = Math.sqrt(netRates.reduce((s, r) => s + (r - mean) ** 2, 0) / netRates.length);
    }
    let longestZeroNetStreak = 0;
    let streak = 0;
    for (const p of completeViews) {
      if (p.netExpired === 0) { streak++; longestZeroNetStreak = Math.max(longestZeroNetStreak, streak); }
      else streak = 0;
    }
    const cumNetTotal = completeViews.reduce((s, p) => s + p.netExpired, 0);
    const concentration = cumNetTotal > 0
      ? completeViews.reduce((s, p) => s + p.netExpired ** 2, 0) / cumNetTotal ** 2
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
    if (config.maxFinalCumulativeGracePending !== undefined && finalCumulativeGracePending !== null
      && finalCumulativeGracePending > config.maxFinalCumulativeGracePending + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-grace-pending-above-ceiling`);
    }
    if (config.maxSubstituteShare !== undefined && substituteShare !== null
      && substituteShare > config.maxSubstituteShare + EPS) {
      problems.push(`${c.cohortId}:substitute-share-above-ceiling`);
    }
    if (config.maxVolatility !== undefined && volatility !== null
      && volatility > config.maxVolatility + EPS) {
      problems.push(`${c.cohortId}:volatility-above-ceiling`);
    }
    if (config.maxConcentration !== undefined && concentration !== null
      && concentration > config.maxConcentration + EPS) {
      problems.push(`${c.cohortId}:concentration-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind, termClass: c.termClass,
      segment: c.segment ?? null, size: c.size, periods,
      completePeriods: completeViews.length,
      firstNetRate, halfAge, halfCensored: halfAge === null,
      strongestPeriod, strongestTies, finalCumulativeNet,
      finalCumulativeGracePending, substituteShare, substituteCoverage,
      medianNetRate, volatility, longestZeroNetStreak, concentration,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        if (!v.segment) { excluded.push(`${v.cohortId}:incomparable-segment`); return false; }
        const ok = v.licenseKind === base.licenseKind && v.termClass === base.termClass
          && v.segment === base.segment;
        if (!ok) {
          excluded.push(v.segment !== base.segment
            ? `${v.cohortId}:incomparable-segment`
            : `${v.cohortId}:incomparable`);
        }
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseExpiryCohortV2Summary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let due = 0, expired = 0, lateRenewed = 0, gracePending = 0, count = 0;
    let cumNetTotal = 0, cumGraceTotal = 0, sizeTotal = 0;
    let subTotal = 0, subLateTotal = 0, subReported = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        due += p.due; expired += p.expired; lateRenewed += p.lateRenewed;
        gracePending += p.gracePending; count++;
        sizeTotal += v.size;
        if (p.substituteRenewed !== null) {
          subTotal += p.substituteRenewed; subLateTotal += p.lateRenewed; subReported++;
        }
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) { cumNetTotal += q.netExpired; cumGraceTotal += q.gracePending; }
        }
      }
    }
    const netExpired = expired - lateRenewed;
    merged.push({
      period: age, due, expired, lateRenewed, netExpired, gracePending,
      cohorts: count,
      rate: count > 0 && due > 0 ? expired / due : null,
      netRate: count > 0 && due > 0 ? netExpired / due : null,
      gracePendingRate: count > 0 && due > 0 ? gracePending / due : null,
      cumulativeNet: count > 0 && sizeTotal > 0 ? cumNetTotal / sizeTotal : null,
      cumulativeGracePending: count > 0 && sizeTotal > 0 ? cumGraceTotal / sizeTotal : null,
      substituteShare: subReported > 0 && subLateTotal > 0 ? subTotal / subLateTotal : null,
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

  const ranking: LicenseExpiryCohortV2Summary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeNet: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind || v.termClass !== base.termClass
        || !v.segment || v.segment !== base.segment) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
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
    v.cohortId, v.licenseKind, v.termClass, v.segment, v.size,
    v.periods.map((p) => [p.period, p.due, p.expired, p.lateRenewed,
      p.gracePending, p.downgradedRenewed, p.pausedRenewed, p.complete]),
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

export function assertLicenseExpiryCohortV2sPassed(
  cohorts: LicenseExpiryCohortV2[],
  config: LicenseExpiryCohortV2Config = {},
): LicenseExpiryCohortV2Summary {
  const summary = summarizeLicenseExpiryCohortV2s(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-expiry-cohort-v2 not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
