// 意义引擎许可续期队列二版片 · 新功能(liudi-new-s4w163-1225)
//
// 定版口径:
// - 本片只定许可续期队列二版 license-renewal-cohort-v2 口径模型,
//   不真收费、不真续期/降级/暂停处置、不真追踪被许可方、不碰 D1、
//   不部署。金额/许可密钥原文不出现不计算,price=null。默认关
//   fail-closed。
// - 与一版分工:一版管双对齐、宽限补续分账、累计存续连乘、首续/
//   过半/最弱;二版补五件(下述四对齐/替代续期分账/风险分布/新门
//   槛),一版口径照旧:宽限期内补续 grace 单列不冲抵严格续期率,
//   过期后新购/召回不进本曲线,判定备齐≠已真续期≠已收费≠已送达,
//   不产生权益。
// - 四对齐才可比:许可类 licenseKind+期限类 termClass+渠道 channel+
//   客群段 segment 都相同才进合并与排名,异渠道 incomparable-
//   channel、异段 incomparable-segment 排除点名,合并混口径
//   mixed-cohorts 点名;缺渠道/段判 invalid。标签只作标签不带价格,
//   期限长不写死由期限类标签区分。
// - 替代续期分账:downgradedRenewed(降级续期)/pausedRenewed(暂停
//   续期)逐期可报,报了必须两件齐且和不超当期 continuing,不齐/
//   超界逐期点名;没报恒 null 不猜,覆盖率如实报,合并替代占比按
//   已报完整期加权。降级/暂停续期永不冒充原期限续期、永不冲抵毛
//   曲线与存续连乘。
// - 风险分布:续期率中位数(偶数取中间两数均值)、波动=总体标准差、
//   零续期最长连串(只数完整期)、续期集中度=逐期续期量平方和/累计
//   续期平方;无有效数据/累计续期零恒 null 不垫。
// - 新门槛(替代占比/波动/集中度上限)未注入不垫判定,注入超限逐件
//   点名且不判 invalid;逐期续期率下限与末完整期存续率下限照一版。
// - 逐期登记 due/renewed/graceRenewed:恒 continuing=renewed+
//   graceRenewed<=due<=size;首期 due 不超规模,其后 due 不超上期
//   continuing(没续上不凭空再到期),超了逐期点名。逐期续期率=
//   renewed/due,due 零恒 null;有效存续率=continuing/due 单列;声明
//   逐期率重算对版。累计存续率=逐期有效存续率连乘;censored 期率
//   与存续恒 null,其后 complete 恒挡,period 从 0 连续不跳期。
// - 首续率单列;存续过半年龄=首个完整期累计存续率<=0.5,从未跌破
//   恒 null 明标 censored 不外推。最弱续期期并列取最早点名并列数。
// - 合并按年龄加权不简单平均,合并存续=合并有效率连乘;同年龄比较
//   只排完整且四对齐队列,存续高靠前并列同名次,极差对版,参与不
//   足两个恒 null。样本/成熟门未配置不下结论,不足点名曲线照报。
// - 声明合并存续/指纹重算全等,空批恒不通过。指纹 FNV-1a 轻哈希
//   明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。
export interface LicenseRenewalCohortV2Period {
  period: number;
  due: number;
  renewed: number;
  graceRenewed?: number;
  downgradedRenewed?: number;
  pausedRenewed?: number;
  complete: boolean;
  claimedRate?: number | null;
}

export interface LicenseRenewalCohortV2 {
  cohortId: string;
  licenseKind: string;
  termClass: string;
  channel: string;
  segment: string;
  size: number;
  periods: LicenseRenewalCohortV2Period[];
}

export interface LicenseRenewalCohortV2Config {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodRate?: number;
  minFinalSurvival?: number;
  compareAge?: number;
  claimedMergedSurvival?: number | null;
  claimedFingerprint?: string;
  maxAlternativeShare?: number;
  maxVolatility?: number;
  maxConcentration?: number;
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

export interface LicenseRenewalCohortV2PeriodView {
  period: number;
  due: number;
  renewed: number;
  graceRenewed: number;
  continuing: number;
  complete: boolean;
  rate: number | null;
  effectiveRate: number | null;
  survival: number | null;
  downgradedRenewed: number | null;
  pausedRenewed: number | null;
  alternativeRenewed: number | null;
  alternativeShare: number | null;
}

export interface LicenseRenewalCohortV2View {
  cohortId: string;
  licenseKind: string;
  termClass: string;
  channel: string;
  segment: string;
  size: number;
  periods: LicenseRenewalCohortV2PeriodView[];
  completePeriods: number;
  firstRate: number | null;
  halfLifeAge: number | null;
  halfLifeCensored: boolean;
  weakestPeriod: number | null;
  weakestTies: number;
  finalSurvival: number | null;
  medianRate: number | null;
  volatility: number | null;
  longestZeroStreak: number;
  concentration: number | null;
  alternativeCoverage: number | null;
  alternativeShare: number | null;
}

export interface LicenseRenewalCohortV2Summary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseRenewalCohortV2View[];
  merged: { period: number; due: number; renewed: number; continuing: number; cohorts: number; rate: number | null; effectiveRate: number | null; survival: number | null; alternativeRenewed: number | null; alternativeContinuing: number; alternativeShare: number | null }[];
  mergedAlternativeShare: number | null;
  mergedSurvival: number | null;
  ranking: { cohortId: string; survival: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseRenewalCohortV2s(
  cohorts: LicenseRenewalCohortV2[],
  config: LicenseRenewalCohortV2Config = {},
): LicenseRenewalCohortV2Summary {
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
    if (!c.channel || !c.segment) problems.push(`${c.cohortId}:invalid-missing-channel-or-segment`);
    if (!Number.isInteger(c.size) || c.size <= 0) {
      throw new Error(`bad size for ${c.cohortId}`);
    }
    if (!Array.isArray(c.periods) || c.periods.length === 0) {
      throw new Error(`periods required for ${c.cohortId}`);
    }
  }
  if (cohorts.length === 0) problems.push("empty-batch");

  const views: LicenseRenewalCohortV2View[] = cohorts.map((c) => {
    let survival = 1;
    let survivalAlive = true;
    let prevContinuing: number | null = null;
    let seenCensored = false;
    const periods: LicenseRenewalCohortV2PeriodView[] = c.periods.map((p, idx) => {
      const grace = p.graceRenewed ?? 0;
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["due", p.due], ["renewed", p.renewed], ["graceRenewed", grace]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      const continuing = p.renewed + grace;
      if (continuing > p.due) problems.push(`${c.cohortId}:continuing-exceeds-due@${idx}`);
      if (p.due > c.size) problems.push(`${c.cohortId}:due-exceeds-size@${idx}`);
      if (prevContinuing !== null && p.due > prevContinuing) {
        problems.push(`${c.cohortId}:due-exceeds-continuing@${idx}`);
      }
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const rate = p.complete && p.due > 0 ? p.renewed / p.due : null;
      const effectiveRate = p.complete && p.due > 0 ? continuing / p.due : null;
      if (p.claimedRate !== undefined && p.claimedRate !== null) {
        if (rate === null || Math.abs(p.claimedRate - rate) > EPS) {
          problems.push(`${c.cohortId}:claimed-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodRate !== undefined && rate !== null && rate < config.minPeriodRate - EPS) {
        problems.push(`${c.cohortId}:period-rate-below-floor@${idx}`);
      }
      let periodSurvival: number | null = null;
      if (p.complete && effectiveRate !== null && survivalAlive) {
        survival *= effectiveRate;
        periodSurvival = survival;
      } else {
        survivalAlive = false;
      }
      let downgradedRenewed: number | null = null;
      let pausedRenewed: number | null = null;
      let alternativeRenewed: number | null = null;
      let alternativeShare: number | null = null;
      const hasDown = p.downgradedRenewed !== undefined;
      const hasPaused = p.pausedRenewed !== undefined;
      if (hasDown !== hasPaused) {
        problems.push(`${c.cohortId}:alternative-renewal-incomplete@${idx}`);
      } else if (hasDown && hasPaused) {
        for (const [name, v] of [["downgradedRenewed", p.downgradedRenewed], ["pausedRenewed", p.pausedRenewed]] as const) {
          if (!Number.isInteger(v) || (v as number) < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
        }
        downgradedRenewed = p.downgradedRenewed as number;
        pausedRenewed = p.pausedRenewed as number;
        alternativeRenewed = downgradedRenewed + pausedRenewed;
        if (alternativeRenewed > continuing) {
          problems.push(`${c.cohortId}:alternative-renewal-exceeds-continuing@${idx}`);
        }
        alternativeShare = p.complete && continuing > 0 ? alternativeRenewed / continuing : null;
      }
      prevContinuing = continuing;
      return {
        period: p.period, due: p.due, renewed: p.renewed,
        graceRenewed: grace, continuing, complete: p.complete,
        rate, effectiveRate, survival: periodSurvival,
        downgradedRenewed, pausedRenewed, alternativeRenewed, alternativeShare,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstRate = periods[0]?.rate ?? null;
    let halfLifeAge: number | null = null;
    for (const p of completeViews) {
      if (p.survival !== null && p.survival <= 0.5 + EPS) { halfLifeAge = p.period; break; }
    }
    let weakestPeriod: number | null = null;
    let weakestTies = 0;
    let weakestRate = Infinity;
    for (const p of completeViews) {
      if (p.rate === null) continue;
      if (p.rate < weakestRate - EPS) { weakestRate = p.rate; weakestPeriod = p.period; weakestTies = 1; }
      else if (Math.abs(p.rate - weakestRate) <= EPS) weakestTies++;
    }
    const finalSurvival = completeViews.length
      ? completeViews[completeViews.length - 1].survival
      : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalSurvival !== undefined && finalSurvival !== null
      && finalSurvival < config.minFinalSurvival - EPS) {
      problems.push(`${c.cohortId}:final-survival-below-floor`);
    }
    const rates = completeViews.map((p) => p.rate).filter((r): r is number => r !== null);
    const sortedRates = [...rates].sort((a, b) => a - b);
    const medianRate = sortedRates.length === 0 ? null
      : sortedRates.length % 2 === 1 ? sortedRates[(sortedRates.length - 1) / 2]
      : (sortedRates[sortedRates.length / 2 - 1] + sortedRates[sortedRates.length / 2]) / 2;
    const meanRate = rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null;
    const volatility = meanRate === null ? null
      : Math.sqrt(rates.reduce((a, r) => a + (r - meanRate) ** 2, 0) / rates.length);
    let longestZeroStreak = 0;
    let zeroStreak = 0;
    for (const p of periods) {
      if (p.complete && p.renewed === 0) { zeroStreak++; longestZeroStreak = Math.max(longestZeroStreak, zeroStreak); }
      else zeroStreak = 0;
    }
    const totalRenewed = completeViews.reduce((a, p) => a + p.renewed, 0);
    const concentration = totalRenewed > 0
      ? completeViews.reduce((a, p) => a + p.renewed ** 2, 0) / totalRenewed ** 2 : null;
    const reported = completeViews.filter((p) => p.alternativeRenewed !== null);
    const alternativeCoverage = completeViews.length ? reported.length / completeViews.length : null;
    const reportedContinuing = reported.reduce((a, p) => a + p.continuing, 0);
    const alternativeShare = reported.length && reportedContinuing > 0
      ? reported.reduce((a, p) => a + (p.alternativeRenewed as number), 0) / reportedContinuing : null;
    if (config.maxAlternativeShare !== undefined && alternativeShare !== null
      && alternativeShare > config.maxAlternativeShare + EPS) {
      problems.push(`${c.cohortId}:alternative-share-above-ceiling`);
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
      channel: c.channel, segment: c.segment,
      size: c.size, periods, completePeriods: completeViews.length,
      firstRate, halfLifeAge, halfLifeCensored: halfLifeAge === null,
      weakestPeriod, weakestTies, finalSurvival,
      medianRate, volatility, longestZeroStreak, concentration,
      alternativeCoverage, alternativeShare,
    };
  });

  // 四对齐:以首队列为口径,异类/异期限/异渠道/异段排除点名
  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        if (!base.channel || !base.segment || !v.channel || !v.segment) {
          if (v !== base) excluded.push(`${v.cohortId}:incomparable`);
          return v === base;
        }
        if (v.licenseKind !== base.licenseKind || v.termClass !== base.termClass) {
          excluded.push(`${v.cohortId}:incomparable`); return false;
        }
        if (v.channel !== base.channel) {
          excluded.push(`${v.cohortId}:incomparable-channel`); return false;
        }
        if (v.segment !== base.segment) {
          excluded.push(`${v.cohortId}:incomparable-segment`); return false;
        }
        return true;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseRenewalCohortV2Summary["merged"] = [];
  let mergedSurvivalValue = 1;
  let mergedAlive = true;
  for (let age = 0; age < maxPeriods; age++) {
    let due = 0, renewed = 0, continuing = 0, count = 0;
    let alternativeRenewed = 0, alternativeContinuing = 0, alternativeReported = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        due += p.due; renewed += p.renewed; continuing += p.continuing; count++;
        if (p.alternativeRenewed !== null) {
          alternativeRenewed += p.alternativeRenewed;
          alternativeContinuing += p.continuing;
          alternativeReported++;
        }
      }
    }
    const rate = count > 0 && due > 0 ? renewed / due : null;
    const effectiveRate = count > 0 && due > 0 ? continuing / due : null;
    let survival: number | null = null;
    if (effectiveRate !== null && mergedAlive) {
      mergedSurvivalValue *= effectiveRate;
      survival = mergedSurvivalValue;
    } else mergedAlive = false;
    merged.push({
      period: age, due, renewed, continuing, cohorts: count, rate, effectiveRate, survival,
      alternativeRenewed: alternativeReported ? alternativeRenewed : null,
      alternativeContinuing,
      alternativeShare: alternativeReported && alternativeContinuing > 0
        ? alternativeRenewed / alternativeContinuing : null,
    });
  }
  const mergedSurvival = merged.length && merged[merged.length - 1].survival !== null
    ? merged[merged.length - 1].survival
    : (merged.find((m) => m.survival !== null) ? [...merged].reverse().find((m) => m.survival !== null)!.survival : null);
  const mergedAltContinuing = merged.reduce((a, m) => a + m.alternativeContinuing, 0);
  const mergedAlternativeShare = mergedAltContinuing > 0
    ? merged.reduce((a, m) => a + (m.alternativeRenewed ?? 0), 0) / mergedAltContinuing : null;
  if (config.claimedMergedSurvival !== undefined && config.claimedMergedSurvival !== null) {
    if (mergedSurvival === null || Math.abs(config.claimedMergedSurvival - mergedSurvival) > EPS) {
      problems.push("claimed-merged-survival-mismatch");
    }
  }

  // 同年龄比较
  const ranking: LicenseRenewalCohortV2Summary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; survival: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind || v.termClass !== base.termClass
        || v.channel !== base.channel || v.segment !== base.segment
        || !v.channel || !v.segment) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.survival === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, survival: p.survival });
    }
    entries.sort((a, b) => b.survival - a.survival);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].survival - e.survival) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.survival))
        - Math.min(...entries.map((e) => e.survival));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.termClass, v.channel, v.segment, v.size,
    v.periods.map((p) => [p.period, p.due, p.renewed, p.graceRenewed, p.downgradedRenewed, p.pausedRenewed, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedSurvival, mergedAlternativeShare, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseRenewalCohortV2sPassed(
  cohorts: LicenseRenewalCohortV2[],
  config: LicenseRenewalCohortV2Config = {},
): LicenseRenewalCohortV2Summary {
  const summary = summarizeLicenseRenewalCohortV2s(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-renewal-cohort-v2 not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
