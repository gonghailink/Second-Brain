// 意义引擎许可撤回队列二版片 · 新功能(liudi-new-s4w169-1225)
//
// 定版口径:
// - 本片只定许可撤回队列二版 license-withdrawal-cohort-v2 口径
//   模型,不真收费、不真撤回/保留处置、不真联系被许可方、不碰
//   D1、不部署。金额/许可密钥原文不出现不计算,price=null。
//   默认关 fail-closed。
// - 一版管双对齐、逐期撤回/保留曲线、累计撤回、首期/过半/最强;二版补五件——四对齐(许可
//   类+撤回成因+渠道+客群段)、待决分账、替代撤回分账、
//   撤回率风险分布、新门槛。与交回队列分工:交回管被许可方主动交回;本片管多批已进撤回流程许可按撤回年龄对齐的撤回/保留曲线。保留(撤回申请被撤回/不予撤回)单列不冒充撤回;撤回后重开不冲抵毛撤回曲线。
//   判定备齐≠已真撤回≠已收费≠已送达,不产生权益。
// - 四对齐才可比:licenseKind+withdrawalReasonClass+channel+
//   segment 都相同才进合并与排名,异渠道 incomparable-channel、
//   异段 incomparable-segment 排除点名,合并混口径
//   mixed-cohorts 点名,缺渠道/缺段判 invalid 点名。标签只作
//   标签不带价格,观察窗长不写死。
// - 逐期 atRisk/withdrawn/retained:恒 withdrawn+retained
//   <=atRisk;首期 atRisk 不超 size;其后 atRisk 不超上期剩余
//   (在险链,已撤回/已保留不回流);累计撤回+累计保留不超
//   size。逐期撤回率/保留率 atRisk 零恒 null,censored 率与
//   累计恒 null 且其后 complete 恒挡,声明撤回率重算对版。
// - 待决 withdrawalPending:期末仍在撤回流程待决的存量,
//   仍计入未撤回、不算已撤回也不算保留,恒 pending<=本期剩余
//   (atRisk-withdrawn-retained),超了逐期点名;待决率=
//   pending/size 重算,末期待决率上限未注入不垫判定、超限点名
//   (防靠久拖裁定把撤回藏成待决还报低撤回率)。
// - 替代撤回分账:partialWithdrawn(部分撤回)/
//   conditionalWithdrawn(附条件撤回)逐期可报,报了必须两件
//   齐且和不超当期 withdrawn,不齐/超界逐期点名;没报恒
//   null 不猜,覆盖率如实报,合并替代占比按已报完整期加权。
//   部分/附条件撤回永不冒充全额无条件撤回、永不冲抵毛曲线。
// - 风险分布:撤回率中位数(偶数取中间两数均值)、波动=总体
//   标准差、零撤回最长连串(只数完整期)、撤回集中度=逐期撤
//   回量平方和/累计撤回平方;无有效数据/累计撤回为零恒 null
//   不垫。新门槛(替代占比/波动/集中度/末期待决率上限)未注
//   入不垫判定,注入超限逐件点名。
// - 累计撤回率=累计 withdrawn/size、累计保留率=累计
//   retained/size(非连乘);仍未撤回=末完整期剩余如实报,不冒
//   充撤回也不冒充保留。首期撤回率单列,过半年龄未过半
//   censored null 不外推,最强期并列取最早点名并列数。合并按
//   年龄加权不简单平均;同年龄比较累计撤回高靠前、并列同名
//   次、极差对版,未完整/异类/异成因/异渠道/异段排除点名。
// - 样本/成熟门未配置不下结论;逐期/末期撤回下限与累计保留上限未注入不垫判定,跌破/超限点名。声明合并累计撤回/指纹(FNV-1a
//   明标不冒充签名)重算全等,空批恒不通过,原文标识/金额/密
//   钥恒挡。默认关 fail-closed,关着判定照常、passed 恒
//   false、断言抛。

export interface LicenseWithdrawalCohortV2Period {
  period: number;
  atRisk: number;
  withdrawn: number;
  retained?: number;
  withdrawalPending?: number;
  partialWithdrawn?: number;
  conditionalWithdrawn?: number;
  complete: boolean;
  claimedWithdrawalRate?: number | null;
}

export interface LicenseWithdrawalCohortV2 {
  cohortId: string;
  licenseKind: string;
  withdrawalReasonClass: string;
  channel?: string;
  segment?: string;
  size: number;
  periods: LicenseWithdrawalCohortV2Period[];
}

export interface LicenseWithdrawalCohortV2Config {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodWithdrawalRate?: number;
  minFinalCumulativeWithdrawal?: number;
  maxFinalCumulativeRetained?: number;
  maxFinalPendingRate?: number;
  maxSubstituteShare?: number;
  maxVolatility?: number;
  maxConcentration?: number;
  compareAge?: number;
  claimedMergedCumulativeWithdrawal?: number | null;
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

export interface LicenseWithdrawalCohortV2PeriodView {
  period: number;
  atRisk: number;
  withdrawn: number;
  retained: number;
  remaining: number;
  withdrawalPending: number;
  partialWithdrawn: number | null;
  conditionalWithdrawn: number | null;
  substituteWithdrawn: number | null;
  complete: boolean;
  withdrawalRate: number | null;
  retainedRate: number | null;
  pendingRate: number | null;
  cumulativeWithdrawal: number | null;
  cumulativeRetained: number | null;
}

export interface LicenseWithdrawalCohortV2View {
  cohortId: string;
  licenseKind: string;
  withdrawalReasonClass: string;
  channel: string | null;
  segment: string | null;
  size: number;
  periods: LicenseWithdrawalCohortV2PeriodView[];
  completePeriods: number;
  firstWithdrawalRate: number | null;
  halfAge: number | null;
  halfCensored: boolean;
  strongestPeriod: number | null;
  strongestTies: number;
  finalCumulativeWithdrawal: number | null;
  finalCumulativeRetained: number | null;
  stillUnwithdrawn: number | null;
  finalPendingRate: number | null;
  substituteShare: number | null;
  substituteCoverage: number | null;
  medianWithdrawalRate: number | null;
  volatility: number | null;
  longestZeroWithdrawalStreak: number;
  concentration: number | null;
}

export interface LicenseWithdrawalCohortV2Summary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseWithdrawalCohortV2View[];
  merged: {
    period: number; atRisk: number; withdrawn: number; retained: number;
    remaining: number; withdrawalPending: number; cohorts: number;
    withdrawalRate: number | null; retainedRate: number | null;
    pendingRate: number | null; cumulativeWithdrawal: number | null;
    cumulativeRetained: number | null;
    substituteShare: number | null; substituteCoverage: number | null;
  }[];
  mergedCumulativeWithdrawal: number | null;
  ranking: { cohortId: string; cumulativeWithdrawal: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseWithdrawalCohortV2s(
  cohorts: LicenseWithdrawalCohortV2[],
  config: LicenseWithdrawalCohortV2Config = {},
): LicenseWithdrawalCohortV2Summary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.withdrawalReasonClass) {
      throw new Error("cohortId/licenseKind/withdrawalReasonClass required");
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

  const views: LicenseWithdrawalCohortV2View[] = cohorts.map((c) => {
    let cumWithdrawn = 0;
    let cumRetained = 0;
    let prevRemaining: number | null = null;
    let seenCensored = false;
    const periods: LicenseWithdrawalCohortV2PeriodView[] = c.periods.map((p, idx) => {
      const retained = p.retained ?? 0;
      const pending = p.withdrawalPending ?? 0;
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["withdrawn", p.withdrawn], ["retained", retained], ["withdrawalPending", pending]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-exceeds-remaining@${idx}`);
      }
      if (p.withdrawn + retained > p.atRisk) {
        problems.push(`${c.cohortId}:exits-exceed-at-risk@${idx}`);
      }
      const remaining = p.atRisk - p.withdrawn - retained;
      cumWithdrawn += p.withdrawn;
      cumRetained += retained;
      if (cumWithdrawn + cumRetained > c.size) {
        problems.push(`${c.cohortId}:cumulative-exits-exceed-size@${idx}`);
      }
      if (pending > remaining) {
        problems.push(`${c.cohortId}:withdrawal-pending-exceeds-remaining@${idx}`);
      }
      prevRemaining = remaining;
      // 替代撤回:报了必须两件齐且和不超 withdrawn
      let partial: number | null = null;
      let conditional: number | null = null;
      let substitute: number | null = null;
      const hasPartial = p.partialWithdrawn !== undefined;
      const hasConditional = p.conditionalWithdrawn !== undefined;
      if (hasPartial !== hasConditional) {
        problems.push(`${c.cohortId}:substitute-withdrawal-incomplete@${idx}`);
      } else if (hasPartial && hasConditional) {
        partial = p.partialWithdrawn as number;
        conditional = p.conditionalWithdrawn as number;
        for (const [name, v] of [["partialWithdrawn", partial], ["conditionalWithdrawn", conditional]] as const) {
          if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
        }
        substitute = partial + conditional;
        if (substitute > p.withdrawn) {
          problems.push(`${c.cohortId}:substitute-withdrawal-exceeds-withdrawn@${idx}`);
        }
      }
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const withdrawalRate = p.complete && p.atRisk > 0 ? p.withdrawn / p.atRisk : null;
      const retainedRate = p.complete && p.atRisk > 0 ? retained / p.atRisk : null;
      const pendingRate = p.complete ? pending / c.size : null;
      if (p.claimedWithdrawalRate !== undefined && p.claimedWithdrawalRate !== null) {
        if (withdrawalRate === null || Math.abs(p.claimedWithdrawalRate - withdrawalRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-withdrawal-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodWithdrawalRate !== undefined && withdrawalRate !== null
        && withdrawalRate < config.minPeriodWithdrawalRate - EPS) {
        problems.push(`${c.cohortId}:period-withdrawal-rate-below-floor@${idx}`);
      }
      return {
        period: p.period, atRisk: p.atRisk, withdrawn: p.withdrawn,
        retained, remaining, withdrawalPending: pending,
        partialWithdrawn: partial, conditionalWithdrawn: conditional,
        substituteWithdrawn: substitute, complete: p.complete,
        withdrawalRate, retainedRate, pendingRate,
        cumulativeWithdrawal: p.complete ? cumWithdrawn / c.size : null,
        cumulativeRetained: p.complete ? cumRetained / c.size : null,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstWithdrawalRate = periods[0]?.withdrawalRate ?? null;
    let halfAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeWithdrawal !== null && p.cumulativeWithdrawal >= 0.5 - EPS) { halfAge = p.period; break; }
    }
    let strongestPeriod: number | null = null;
    let strongestTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.withdrawalRate === null) continue;
      if (p.withdrawalRate > strongestRate + EPS) { strongestRate = p.withdrawalRate; strongestPeriod = p.period; strongestTies = 1; }
      else if (Math.abs(p.withdrawalRate - strongestRate) <= EPS) strongestTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeWithdrawal = lastComplete?.cumulativeWithdrawal ?? null;
    const finalCumulativeRetained = lastComplete?.cumulativeRetained ?? null;
    const stillUnwithdrawn = lastComplete?.remaining ?? null;
    const finalPendingRate = lastComplete?.pendingRate ?? null;
    let subReported = 0;
    let subTotal = 0;
    let subBase = 0;
    for (const p of completeViews) {
      if (p.substituteWithdrawn !== null) {
        subReported++;
        subTotal += p.substituteWithdrawn;
        subBase += p.withdrawn;
      }
    }
    const substituteCoverage = completeViews.length ? subReported / completeViews.length : null;
    const substituteShare = subReported > 0 && subBase > 0 ? subTotal / subBase : null;
    const rates = completeViews
      .map((p) => p.withdrawalRate)
      .filter((r): r is number => r !== null);
    let medianWithdrawalRate: number | null = null;
    let volatility: number | null = null;
    if (rates.length) {
      const sorted = [...rates].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      medianWithdrawalRate = sorted.length % 2
        ? sorted[mid]
        : (sorted[mid - 1] + sorted[mid]) / 2;
      const mean = rates.reduce((s, r) => s + r, 0) / rates.length;
      volatility = Math.sqrt(
        rates.reduce((s, r) => s + (r - mean) ** 2, 0) / rates.length,
      );
    }
    let longestZeroWithdrawalStreak = 0;
    let streak = 0;
    for (const p of completeViews) {
      streak = p.withdrawn === 0 ? streak + 1 : 0;
      longestZeroWithdrawalStreak = Math.max(longestZeroWithdrawalStreak, streak);
    }
    const cumWithdrawalTotal = completeViews.reduce((s, p) => s + p.withdrawn, 0);
    const concentration = cumWithdrawalTotal > 0
      ? completeViews.reduce((s, p) => s + p.withdrawn ** 2, 0) / cumWithdrawalTotal ** 2
      : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeWithdrawal !== undefined && finalCumulativeWithdrawal !== null
      && finalCumulativeWithdrawal < config.minFinalCumulativeWithdrawal - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-below-floor`);
    }
    if (config.maxFinalCumulativeRetained !== undefined && finalCumulativeRetained !== null
      && finalCumulativeRetained > config.maxFinalCumulativeRetained + EPS) {
      problems.push(`${c.cohortId}:final-retained-above-cap`);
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
      withdrawalReasonClass: c.withdrawalReasonClass,
      channel: c.channel ?? null, segment: c.segment ?? null, size: c.size, periods,
      completePeriods: completeViews.length,
      firstWithdrawalRate, halfAge, halfCensored: halfAge === null,
      strongestPeriod, strongestTies, finalCumulativeWithdrawal,
      finalCumulativeRetained, stillUnwithdrawn, finalPendingRate,
      substituteShare, substituteCoverage, medianWithdrawalRate, volatility,
      longestZeroWithdrawalStreak, concentration,
    };
  });

  const base = views[0];
  const sameIdentity = (v: LicenseWithdrawalCohortV2View) => base
    && v.licenseKind === base.licenseKind
    && v.withdrawalReasonClass === base.withdrawalReasonClass
    && v.channel !== null
    && v.channel === base.channel
    && v.segment !== null
    && v.segment === base.segment;
  const exclusionTag = (v: LicenseWithdrawalCohortV2View, prefix: string) => {
    const kindReason = v.licenseKind === base.licenseKind
      && v.withdrawalReasonClass === base.withdrawalReasonClass;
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
  const merged: LicenseWithdrawalCohortV2Summary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, withdrawn = 0, retained = 0, remaining = 0, pending = 0, count = 0;
    let cumWithdrawalTotal = 0, cumRetainedTotal = 0, sizeTotal = 0;
    let subReported = 0, subTotal = 0, subBase = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; withdrawn += p.withdrawn; retained += p.retained;
        remaining += p.remaining; pending += p.withdrawalPending; count++;
        sizeTotal += v.size;
        cumWithdrawalTotal += v.periods.slice(0, age + 1)
          .filter((q) => q.complete)
          .reduce((s, q) => s + q.withdrawn, 0);
        cumRetainedTotal += v.periods.slice(0, age + 1)
          .filter((q) => q.complete)
          .reduce((s, q) => s + q.retained, 0);
        if (p.substituteWithdrawn !== null) {
          subReported++;
          subTotal += p.substituteWithdrawn;
          subBase += p.withdrawn;
        }
      }
    }
    merged.push({
      period: age, atRisk, withdrawn, retained, remaining,
      withdrawalPending: pending, cohorts: count,
      withdrawalRate: count > 0 && atRisk > 0 ? withdrawn / atRisk : null,
      retainedRate: count > 0 && atRisk > 0 ? retained / atRisk : null,
      pendingRate: count > 0 && sizeTotal > 0 ? pending / sizeTotal : null,
      cumulativeWithdrawal: count > 0 && sizeTotal > 0 ? cumWithdrawalTotal / sizeTotal : null,
      cumulativeRetained: count > 0 && sizeTotal > 0 ? cumRetainedTotal / sizeTotal : null,
      substituteShare: subReported > 0 && subBase > 0 ? subTotal / subBase : null,
      substituteCoverage: count > 0 ? subReported / count : null,
    });
  }
  const mergedCumulativeWithdrawal = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeWithdrawal !== null)?.cumulativeWithdrawal ?? null
    : null;
  if (config.claimedMergedCumulativeWithdrawal !== undefined && config.claimedMergedCumulativeWithdrawal !== null) {
    if (mergedCumulativeWithdrawal === null
      || Math.abs(config.claimedMergedCumulativeWithdrawal - mergedCumulativeWithdrawal) > EPS) {
      problems.push("claimed-merged-cumulative-mismatch");
    }
  }

  const ranking: LicenseWithdrawalCohortV2Summary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeWithdrawal: number }[] = [];
    for (const v of views) {
      if (!sameIdentity(v)) {
        excluded.push(exclusionTag(v, "compare-excluded-"));
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeWithdrawal === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeWithdrawal: p.cumulativeWithdrawal });
    }
    entries.sort((a, b) => b.cumulativeWithdrawal - a.cumulativeWithdrawal);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeWithdrawal - e.cumulativeWithdrawal) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeWithdrawal))
        - Math.min(...entries.map((e) => e.cumulativeWithdrawal));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.withdrawalReasonClass, v.channel, v.segment, v.size,
    v.periods.map((p) => [
      p.period, p.atRisk, p.withdrawn, p.retained, p.withdrawalPending,
      p.partialWithdrawn, p.conditionalWithdrawn, p.complete,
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
    cohorts: views, merged, mergedCumulativeWithdrawal, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseWithdrawalCohortV2sPassed(
  cohorts: LicenseWithdrawalCohortV2[],
  config: LicenseWithdrawalCohortV2Config = {},
): LicenseWithdrawalCohortV2Summary {
  const summary = summarizeLicenseWithdrawalCohortV2s(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-withdrawal-cohort-v2 not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
