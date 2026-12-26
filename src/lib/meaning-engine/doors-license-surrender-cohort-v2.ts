// 意义引擎许可交回队列二版片 · 新功能(liudi-new-s4w168-1225)
//
// 定版口径:
// - 本片只定许可交回队列二版 license-surrender-cohort-v2 口径
//   模型,不真收费、不真交回/保留处置、不真联系被许可方、不碰
//   D1、不部署。金额/许可密钥原文不出现不计算,price=null。
//   默认关 fail-closed。
// - 无交回一版在册,二版自带完整口径并补五件——四对齐(许可
//   类+交回成因+渠道+客群段)、待受理分账、替代交回分账、
//   交回率风险分布、新门槛。与撤回队列分工:撤回管撤回申请
//   曲线;本片管被许可方主动交回许可——多批已进交回流程许可
//   按交回年龄对齐的交回/保留曲线。保留(交回申请被撤回/不予
//   受理)单列不冒充交回;交回后重购/重开不冲抵毛交回曲线。
//   判定备齐≠已真交回≠已收费≠已送达,不产生权益。
// - 四对齐才可比:licenseKind+surrenderReasonClass+channel+
//   segment 都相同才进合并与排名,异渠道 incomparable-channel、
//   异段 incomparable-segment 排除点名,合并混口径
//   mixed-cohorts 点名,缺渠道/缺段判 invalid 点名。标签只作
//   标签不带价格,观察窗长不写死。
// - 逐期 atRisk/surrendered/retained:恒 surrendered+retained
//   <=atRisk;首期 atRisk 不超 size;其后 atRisk 不超上期剩余
//   (在险链,已交回/已保留不回流);累计交回+累计保留不超
//   size。逐期交回率/保留率 atRisk 零恒 null,censored 率与
//   累计恒 null 且其后 complete 恒挡,声明交回率重算对版。
// - 待受理 surrenderPending:期末仍在交回流程待受理的存量,
//   仍计入未交回、不算已交回也不算保留,恒 pending<=本期剩余
//   (atRisk-surrendered-retained),超了逐期点名;待决率=
//   pending/size 重算,末期待决率上限未注入不垫判定、超限点名
//   (防靠久拖受理把交回藏成待决还报低交回率)。
// - 替代交回分账:partialSurrendered(部分交回)/
//   conditionalSurrendered(附条件交回)逐期可报,报了必须两件
//   齐且和不超当期 surrendered,不齐/超界逐期点名;没报恒
//   null 不猜,覆盖率如实报,合并替代占比按已报完整期加权。
//   部分/附条件交回永不冒充全额无条件交回、永不冲抵毛曲线。
// - 风险分布:交回率中位数(偶数取中间两数均值)、波动=总体
//   标准差、零交回最长连串(只数完整期)、交回集中度=逐期交
//   回量平方和/累计交回平方;无有效数据/累计交回为零恒 null
//   不垫。新门槛(替代占比/波动/集中度/末期待决率上限)未注
//   入不垫判定,注入超限逐件点名。
// - 累计交回率=累计 surrendered/size、累计保留率=累计
//   retained/size(非连乘);仍未交回=末完整期剩余如实报,不冒
//   充交回也不冒充保留。首期交回率单列,过半年龄未过半
//   censored null 不外推,最强期并列取最早点名并列数。合并按
//   年龄加权不简单平均;同年龄比较累计交回低靠前、并列同名
//   次、极差对版,未完整/异类/异成因/异渠道/异段排除点名。
// - 样本/成熟门未配置不下结论;逐期交回率/末期累计交回上限
//   未注入不垫判定,超限点名。声明合并累计交回/指纹(FNV-1a
//   明标不冒充签名)重算全等,空批恒不通过,原文标识/金额/密
//   钥恒挡。默认关 fail-closed,关着判定照常、passed 恒
//   false、断言抛。

export interface LicenseSurrenderCohortV2Period {
  period: number;
  atRisk: number;
  surrendered: number;
  retained?: number;
  surrenderPending?: number;
  partialSurrendered?: number;
  conditionalSurrendered?: number;
  complete: boolean;
  claimedSurrenderRate?: number | null;
}

export interface LicenseSurrenderCohortV2 {
  cohortId: string;
  licenseKind: string;
  surrenderReasonClass: string;
  channel?: string;
  segment?: string;
  size: number;
  periods: LicenseSurrenderCohortV2Period[];
}

export interface LicenseSurrenderCohortV2Config {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodSurrenderRate?: number;
  maxFinalCumulativeSurrender?: number;
  maxFinalPendingRate?: number;
  maxSubstituteShare?: number;
  maxVolatility?: number;
  maxConcentration?: number;
  compareAge?: number;
  claimedMergedCumulativeSurrender?: number | null;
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

export interface LicenseSurrenderCohortV2PeriodView {
  period: number;
  atRisk: number;
  surrendered: number;
  retained: number;
  remaining: number;
  surrenderPending: number;
  partialSurrendered: number | null;
  conditionalSurrendered: number | null;
  substituteSurrendered: number | null;
  complete: boolean;
  surrenderRate: number | null;
  retainedRate: number | null;
  pendingRate: number | null;
  cumulativeSurrender: number | null;
  cumulativeRetained: number | null;
}

export interface LicenseSurrenderCohortV2View {
  cohortId: string;
  licenseKind: string;
  surrenderReasonClass: string;
  channel: string | null;
  segment: string | null;
  size: number;
  periods: LicenseSurrenderCohortV2PeriodView[];
  completePeriods: number;
  firstSurrenderRate: number | null;
  halfAge: number | null;
  halfCensored: boolean;
  strongestPeriod: number | null;
  strongestTies: number;
  finalCumulativeSurrender: number | null;
  finalCumulativeRetained: number | null;
  stillUnsurrendered: number | null;
  finalPendingRate: number | null;
  substituteShare: number | null;
  substituteCoverage: number | null;
  medianSurrenderRate: number | null;
  volatility: number | null;
  longestZeroSurrenderStreak: number;
  concentration: number | null;
}

export interface LicenseSurrenderCohortV2Summary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseSurrenderCohortV2View[];
  merged: {
    period: number; atRisk: number; surrendered: number; retained: number;
    remaining: number; surrenderPending: number; cohorts: number;
    surrenderRate: number | null; retainedRate: number | null;
    pendingRate: number | null; cumulativeSurrender: number | null;
    cumulativeRetained: number | null;
    substituteShare: number | null; substituteCoverage: number | null;
  }[];
  mergedCumulativeSurrender: number | null;
  ranking: { cohortId: string; cumulativeSurrender: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseSurrenderCohortV2s(
  cohorts: LicenseSurrenderCohortV2[],
  config: LicenseSurrenderCohortV2Config = {},
): LicenseSurrenderCohortV2Summary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.surrenderReasonClass) {
      throw new Error("cohortId/licenseKind/surrenderReasonClass required");
    }
    if (seen.has(c.cohortId)) throw new Error(`duplicate cohort ${c.cohortId}`);
    seen.add(c.cohortId);
    if (!Number.isInteger(c.size) || c.size <= 0) {
      throw new Error(`bad size for ${c.cohortId}`);
    }
    if (!Array.isArray(c.periods) || c.periods.length === 0) {
      throw new Error(`periods required for ${c.cohortId}`);
    }
    if (!c.channel) problems.push(`${c.cohortId}:missing-channel`);
    if (!c.segment) problems.push(`${c.cohortId}:missing-segment`);
  }
  if (cohorts.length === 0) problems.push("empty-batch");

  const views: LicenseSurrenderCohortV2View[] = cohorts.map((c) => {
    let cumSurrendered = 0;
    let cumRetained = 0;
    let prevRemaining: number | null = null;
    let seenCensored = false;
    const periods: LicenseSurrenderCohortV2PeriodView[] = c.periods.map((p, idx) => {
      const retained = p.retained ?? 0;
      const pending = p.surrenderPending ?? 0;
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["surrendered", p.surrendered], ["retained", retained], ["surrenderPending", pending]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-exceeds-remaining@${idx}`);
      }
      if (p.surrendered + retained > p.atRisk) {
        problems.push(`${c.cohortId}:exits-exceed-at-risk@${idx}`);
      }
      const remaining = p.atRisk - p.surrendered - retained;
      cumSurrendered += p.surrendered;
      cumRetained += retained;
      if (cumSurrendered + cumRetained > c.size) {
        problems.push(`${c.cohortId}:cumulative-exits-exceed-size@${idx}`);
      }
      if (pending > remaining) {
        problems.push(`${c.cohortId}:surrender-pending-exceeds-remaining@${idx}`);
      }
      prevRemaining = remaining;
      // 替代交回:报了必须两件齐且和不超 surrendered
      let partial: number | null = null;
      let conditional: number | null = null;
      let substitute: number | null = null;
      const hasPartial = p.partialSurrendered !== undefined;
      const hasConditional = p.conditionalSurrendered !== undefined;
      if (hasPartial !== hasConditional) {
        problems.push(`${c.cohortId}:substitute-surrender-incomplete@${idx}`);
      } else if (hasPartial && hasConditional) {
        partial = p.partialSurrendered as number;
        conditional = p.conditionalSurrendered as number;
        for (const [name, v] of [["partialSurrendered", partial], ["conditionalSurrendered", conditional]] as const) {
          if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
        }
        substitute = partial + conditional;
        if (substitute > p.surrendered) {
          problems.push(`${c.cohortId}:substitute-surrender-exceeds-surrendered@${idx}`);
        }
      }
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const surrenderRate = p.complete && p.atRisk > 0 ? p.surrendered / p.atRisk : null;
      const retainedRate = p.complete && p.atRisk > 0 ? retained / p.atRisk : null;
      const pendingRate = p.complete ? pending / c.size : null;
      if (p.claimedSurrenderRate !== undefined && p.claimedSurrenderRate !== null) {
        if (surrenderRate === null || Math.abs(p.claimedSurrenderRate - surrenderRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-surrender-rate-mismatch@${idx}`);
        }
      }
      if (config.maxPeriodSurrenderRate !== undefined && surrenderRate !== null
        && surrenderRate > config.maxPeriodSurrenderRate + EPS) {
        problems.push(`${c.cohortId}:period-surrender-rate-above-cap@${idx}`);
      }
      return {
        period: p.period, atRisk: p.atRisk, surrendered: p.surrendered,
        retained, remaining, surrenderPending: pending,
        partialSurrendered: partial, conditionalSurrendered: conditional,
        substituteSurrendered: substitute, complete: p.complete,
        surrenderRate, retainedRate, pendingRate,
        cumulativeSurrender: p.complete ? cumSurrendered / c.size : null,
        cumulativeRetained: p.complete ? cumRetained / c.size : null,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstSurrenderRate = periods[0]?.surrenderRate ?? null;
    let halfAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeSurrender !== null && p.cumulativeSurrender >= 0.5 - EPS) { halfAge = p.period; break; }
    }
    let strongestPeriod: number | null = null;
    let strongestTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.surrenderRate === null) continue;
      if (p.surrenderRate > strongestRate + EPS) { strongestRate = p.surrenderRate; strongestPeriod = p.period; strongestTies = 1; }
      else if (Math.abs(p.surrenderRate - strongestRate) <= EPS) strongestTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeSurrender = lastComplete?.cumulativeSurrender ?? null;
    const finalCumulativeRetained = lastComplete?.cumulativeRetained ?? null;
    const stillUnsurrendered = lastComplete?.remaining ?? null;
    const finalPendingRate = lastComplete?.pendingRate ?? null;
    let subReported = 0;
    let subTotal = 0;
    let subBase = 0;
    for (const p of completeViews) {
      if (p.substituteSurrendered !== null) {
        subReported++;
        subTotal += p.substituteSurrendered;
        subBase += p.surrendered;
      }
    }
    const substituteCoverage = completeViews.length ? subReported / completeViews.length : null;
    const substituteShare = subReported > 0 && subBase > 0 ? subTotal / subBase : null;
    const rates = completeViews
      .map((p) => p.surrenderRate)
      .filter((r): r is number => r !== null);
    let medianSurrenderRate: number | null = null;
    let volatility: number | null = null;
    if (rates.length) {
      const sorted = [...rates].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      medianSurrenderRate = sorted.length % 2
        ? sorted[mid]
        : (sorted[mid - 1] + sorted[mid]) / 2;
      const mean = rates.reduce((s, r) => s + r, 0) / rates.length;
      volatility = Math.sqrt(
        rates.reduce((s, r) => s + (r - mean) ** 2, 0) / rates.length,
      );
    }
    let longestZeroSurrenderStreak = 0;
    let streak = 0;
    for (const p of completeViews) {
      streak = p.surrendered === 0 ? streak + 1 : 0;
      longestZeroSurrenderStreak = Math.max(longestZeroSurrenderStreak, streak);
    }
    const cumSurrenderTotal = completeViews.reduce((s, p) => s + p.surrendered, 0);
    const concentration = cumSurrenderTotal > 0
      ? completeViews.reduce((s, p) => s + p.surrendered ** 2, 0) / cumSurrenderTotal ** 2
      : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.maxFinalCumulativeSurrender !== undefined && finalCumulativeSurrender !== null
      && finalCumulativeSurrender > config.maxFinalCumulativeSurrender + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-above-cap`);
    }
    if (config.maxFinalPendingRate !== undefined && finalPendingRate !== null
      && finalPendingRate > config.maxFinalPendingRate + EPS) {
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
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      surrenderReasonClass: c.surrenderReasonClass,
      channel: c.channel ?? null, segment: c.segment ?? null, size: c.size, periods,
      completePeriods: completeViews.length,
      firstSurrenderRate, halfAge, halfCensored: halfAge === null,
      strongestPeriod, strongestTies, finalCumulativeSurrender,
      finalCumulativeRetained, stillUnsurrendered, finalPendingRate,
      substituteShare, substituteCoverage, medianSurrenderRate, volatility,
      longestZeroSurrenderStreak, concentration,
    };
  });

  const base = views[0];
  const sameIdentity = (v: LicenseSurrenderCohortV2View) => base
    && v.licenseKind === base.licenseKind
    && v.surrenderReasonClass === base.surrenderReasonClass
    && v.channel !== null
    && v.channel === base.channel
    && v.segment !== null
    && v.segment === base.segment;
  const exclusionTag = (v: LicenseSurrenderCohortV2View, prefix: string) => {
    const kindReason = v.licenseKind === base.licenseKind
      && v.surrenderReasonClass === base.surrenderReasonClass;
    if (kindReason && v.channel === base.channel) return `${v.cohortId}:${prefix}incomparable-segment`;
    if (kindReason && v.segment === base.segment) return `${v.cohortId}:${prefix}incomparable-channel`;
    return `${v.cohortId}:${prefix}incomparable`;
  };
  const comparable = base
    ? views.filter((v) => {
        if (sameIdentity(v)) return true;
        excluded.push(exclusionTag(v, ""));
        return false;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseSurrenderCohortV2Summary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, surrendered = 0, retained = 0, remaining = 0, pending = 0, count = 0;
    let cumSurrenderTotal = 0, cumRetainedTotal = 0, sizeTotal = 0;
    let subReported = 0, subTotal = 0, subBase = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; surrendered += p.surrendered; retained += p.retained;
        remaining += p.remaining; pending += p.surrenderPending; count++;
        sizeTotal += v.size;
        cumSurrenderTotal += v.periods.slice(0, age + 1)
          .filter((q) => q.complete)
          .reduce((s, q) => s + q.surrendered, 0);
        cumRetainedTotal += v.periods.slice(0, age + 1)
          .filter((q) => q.complete)
          .reduce((s, q) => s + q.retained, 0);
        if (p.substituteSurrendered !== null) {
          subReported++;
          subTotal += p.substituteSurrendered;
          subBase += p.surrendered;
        }
      }
    }
    merged.push({
      period: age, atRisk, surrendered, retained, remaining,
      surrenderPending: pending, cohorts: count,
      surrenderRate: count > 0 && atRisk > 0 ? surrendered / atRisk : null,
      retainedRate: count > 0 && atRisk > 0 ? retained / atRisk : null,
      pendingRate: count > 0 && sizeTotal > 0 ? pending / sizeTotal : null,
      cumulativeSurrender: count > 0 && sizeTotal > 0 ? cumSurrenderTotal / sizeTotal : null,
      cumulativeRetained: count > 0 && sizeTotal > 0 ? cumRetainedTotal / sizeTotal : null,
      substituteShare: subReported > 0 && subBase > 0 ? subTotal / subBase : null,
      substituteCoverage: count > 0 ? subReported / count : null,
    });
  }
  const mergedCumulativeSurrender = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeSurrender !== null)?.cumulativeSurrender ?? null
    : null;
  if (config.claimedMergedCumulativeSurrender !== undefined && config.claimedMergedCumulativeSurrender !== null) {
    if (mergedCumulativeSurrender === null
      || Math.abs(config.claimedMergedCumulativeSurrender - mergedCumulativeSurrender) > EPS) {
      problems.push("claimed-merged-cumulative-mismatch");
    }
  }

  const ranking: LicenseSurrenderCohortV2Summary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeSurrender: number }[] = [];
    for (const v of views) {
      if (!sameIdentity(v)) {
        excluded.push(exclusionTag(v, "compare-excluded-"));
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeSurrender === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeSurrender: p.cumulativeSurrender });
    }
    entries.sort((a, b) => a.cumulativeSurrender - b.cumulativeSurrender);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeSurrender - e.cumulativeSurrender) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeSurrender))
        - Math.min(...entries.map((e) => e.cumulativeSurrender));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.surrenderReasonClass, v.channel, v.segment, v.size,
    v.periods.map((p) => [
      p.period, p.atRisk, p.surrendered, p.retained, p.surrenderPending,
      p.partialSurrendered, p.conditionalSurrendered, p.complete,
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
    cohorts: views, merged, mergedCumulativeSurrender, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseSurrenderCohortV2sPassed(
  cohorts: LicenseSurrenderCohortV2[],
  config: LicenseSurrenderCohortV2Config = {},
): LicenseSurrenderCohortV2Summary {
  const summary = summarizeLicenseSurrenderCohortV2s(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-surrender-cohort-v2 not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
