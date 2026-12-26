// 意义引擎许可宽限队列二版片 · 新功能(liudi-new-s4w165-1225)
//
// 定版口径:
// - 本片只定许可宽限队列二版 license-grace-cohort-v2 口径模型,
//   不真收费、不真宽限/降级/暂停处置、不真追踪被许可方、不碰 D1、
//   不部署。金额/许可密钥原文不出现不计算,price=null。默认关
//   fail-closed。
// - 与一版分工:一版管双对齐、逐期治愈/失效、累计治愈/失效、首期/
//   过半/最强;二版补五件(下述四对齐/替代治愈分账/风险分布/新门
//   槛),一版口径照旧:宽限外新购/召回不进本曲线,治愈不抹掉曾进
//   宽限的事实,判定备齐≠已真宽限≠已收费≠已送达,不产生权益。
// - 四对齐才可比:许可类 licenseKind+宽限窗类 graceWindowClass+
//   渠道 channel+客群段 segment 都相同才进合并与排名,异渠道
//   incomparable-channel、异段 incomparable-segment 排除点名,合并
//   混口径 mixed-cohorts 点名;缺渠道/段判 invalid。标签只作标签
//   不带价格,宽限天数不写死由窗类标签区分。
// - 替代治愈分账:downgradedCured(降级治愈)/pausedCured(暂停
//   治愈)逐期可报,报了必须两件齐且和不超当期 cured,不齐/超界
//   逐期点名;没报恒 null 不猜,覆盖率如实报,合并替代占比按已报
//   完整期加权。降级/暂停治愈永不冒充原档治愈、永不冲抵毛曲线。
// - 风险分布:治愈率中位数(偶数取中间两数均值)、波动=总体标准差、
//   零治愈最长连串(只数完整期)、治愈集中度=逐期治愈量平方和/累计
//   治愈平方;无有效数据/累计治愈零恒 null 不垫。
// - 新门槛(替代占比/波动/集中度上限)未注入不垫判定,注入超限逐件
//   点名且不判 invalid;逐期失效率与末完整期累计失效率上限照一版。
// - 逐期登记 atRisk/cured/lapsed:恒 cured+lapsed<=atRisk;首期
//   atRisk 不超规模,其后不超上期剩余(治愈/失效不回流),超了逐期
//   点名。逐期治愈/失效率 atRisk 零恒 null;声明治愈率重算对版。
//   累计治愈/失效率=累计除规模(非连乘);仍在宽限单列不冒充治愈/
//   失效;censored 期率与累计恒 null,其后 complete 恒挡,period
//   从 0 连续不跳期。
// - 首期治愈率单列;过半年龄=首个完整期累计治愈率>=0.5,从未过半
//   恒 null 明标 censored 不外推。最强治愈期并列取最早点名并列数。
// - 合并按年龄加权不简单平均;同年龄比较只排完整且四对齐队列,累计
//   失效率低靠前并列同名次,极差对版,参与不足两个恒 null。样本/
//   成熟门未配置不下结论,不足点名曲线照报。
// - 声明合并累计失效/指纹重算全等,空批恒不通过。指纹 FNV-1a 轻
//   哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。

export interface LicenseGraceCohortV2Period {
  period: number;
  atRisk: number;
  cured: number;
  lapsed: number;
  downgradedCured?: number;
  pausedCured?: number;
  complete: boolean;
  claimedCureRate?: number | null;
}

export interface LicenseGraceCohortV2 {
  cohortId: string;
  licenseKind: string;
  graceWindowClass: string;
  channel: string;
  segment: string;
  size: number;
  periods: LicenseGraceCohortV2Period[];
}

export interface LicenseGraceCohortV2Config {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodLapseRate?: number;
  maxFinalCumulativeLapse?: number;
  compareAge?: number;
  claimedMergedCumulativeLapse?: number | null;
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

export interface LicenseGraceCohortV2PeriodView {
  period: number;
  atRisk: number;
  cured: number;
  lapsed: number;
  stillInGrace: number;
  complete: boolean;
  cureRate: number | null;
  lapseRate: number | null;
  cumulativeCure: number | null;
  cumulativeLapse: number | null;
  downgradedCured: number | null;
  pausedCured: number | null;
  alternativeCured: number | null;
  alternativeShare: number | null;
}

export interface LicenseGraceCohortV2View {
  cohortId: string;
  licenseKind: string;
  graceWindowClass: string;
  channel: string;
  segment: string;
  size: number;
  periods: LicenseGraceCohortV2PeriodView[];
  completePeriods: number;
  firstCureRate: number | null;
  halfCureAge: number | null;
  halfCureCensored: boolean;
  strongestCurePeriod: number | null;
  strongestCureTies: number;
  finalCumulativeCure: number | null;
  finalCumulativeLapse: number | null;
  stillInGrace: number | null;
  medianRate: number | null;
  volatility: number | null;
  longestZeroStreak: number;
  concentration: number | null;
  alternativeCoverage: number | null;
  alternativeShare: number | null;
}

export interface LicenseGraceCohortV2Summary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseGraceCohortV2View[];
  merged: {
    period: number; atRisk: number; cured: number; lapsed: number;
    cohorts: number; cureRate: number | null; lapseRate: number | null;
    cumulativeCure: number | null; cumulativeLapse: number | null;
    alternativeCured: number | null; alternativeBase: number;
    alternativeShare: number | null;
  }[];
  mergedCumulativeLapse: number | null;
  mergedAlternativeShare: number | null;
  ranking: { cohortId: string; cumulativeLapse: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseGraceCohortV2s(
  cohorts: LicenseGraceCohortV2[],
  config: LicenseGraceCohortV2Config = {},
): LicenseGraceCohortV2Summary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.graceWindowClass) {
      throw new Error("cohortId/licenseKind/graceWindowClass required");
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

  const views: LicenseGraceCohortV2View[] = cohorts.map((c) => {
    let cumCured = 0;
    let cumLapsed = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseGraceCohortV2PeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["cured", p.cured], ["lapsed", p.lapsed]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.cured + p.lapsed > p.atRisk) {
        problems.push(`${c.cohortId}:exits-exceed-at-risk@${idx}`);
      }
      const stillInGrace = p.atRisk - p.cured - p.lapsed;
      prevRemaining = stillInGrace;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const cureRate = p.complete && p.atRisk > 0 ? p.cured / p.atRisk : null;
      const lapseRate = p.complete && p.atRisk > 0 ? p.lapsed / p.atRisk : null;
      if (p.claimedCureRate !== undefined && p.claimedCureRate !== null) {
        if (cureRate === null || Math.abs(p.claimedCureRate - cureRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-cure-rate-mismatch@${idx}`);
        }
      }
      if (config.maxPeriodLapseRate !== undefined && lapseRate !== null
        && lapseRate > config.maxPeriodLapseRate + EPS) {
        problems.push(`${c.cohortId}:period-lapse-rate-above-cap@${idx}`);
      }
      let cumulativeCure: number | null = null;
      let cumulativeLapse: number | null = null;
      if (p.complete) {
        cumCured += p.cured;
        cumLapsed += p.lapsed;
        if (cumCured + cumLapsed > c.size) {
          problems.push(`${c.cohortId}:cumulative-exits-exceed-size@${idx}`);
        }
        cumulativeCure = cumCured / c.size;
        cumulativeLapse = cumLapsed / c.size;
      }
      let downgradedCured: number | null = null;
      let pausedCured: number | null = null;
      let alternativeCured: number | null = null;
      let alternativeShare: number | null = null;
      const hasDown = p.downgradedCured !== undefined;
      const hasPaused = p.pausedCured !== undefined;
      if (hasDown !== hasPaused) {
        problems.push(`${c.cohortId}:alternative-cure-incomplete@${idx}`);
      } else if (hasDown && hasPaused) {
        for (const [name, v] of [["downgradedCured", p.downgradedCured], ["pausedCured", p.pausedCured]] as const) {
          if (!Number.isInteger(v) || (v as number) < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
        }
        downgradedCured = p.downgradedCured as number;
        pausedCured = p.pausedCured as number;
        alternativeCured = downgradedCured + pausedCured;
        if (alternativeCured > p.cured) {
          problems.push(`${c.cohortId}:alternative-cure-exceeds-cured@${idx}`);
        }
        alternativeShare = p.complete && p.cured > 0 ? alternativeCured / p.cured : null;
      }
      return {
        period: p.period, atRisk: p.atRisk, cured: p.cured,
        lapsed: p.lapsed, stillInGrace, complete: p.complete,
        cureRate, lapseRate, cumulativeCure, cumulativeLapse,
        downgradedCured, pausedCured, alternativeCured, alternativeShare,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstCureRate = periods[0]?.cureRate ?? null;
    let halfCureAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeCure !== null && p.cumulativeCure >= 0.5 - EPS) { halfCureAge = p.period; break; }
    }
    let strongestCurePeriod: number | null = null;
    let strongestCureTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.cureRate === null) continue;
      if (p.cureRate > strongestRate + EPS) { strongestRate = p.cureRate; strongestCurePeriod = p.period; strongestCureTies = 1; }
      else if (Math.abs(p.cureRate - strongestRate) <= EPS) strongestCureTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeCure = lastComplete?.cumulativeCure ?? null;
    const finalCumulativeLapse = lastComplete?.cumulativeLapse ?? null;
    const stillInGrace = lastComplete ? lastComplete.stillInGrace : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.maxFinalCumulativeLapse !== undefined && finalCumulativeLapse !== null
      && finalCumulativeLapse > config.maxFinalCumulativeLapse + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-lapse-above-cap`);
    }
    const rates = completeViews.map((p) => p.cureRate).filter((r): r is number => r !== null);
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
      if (p.complete && p.cured === 0) { zeroStreak++; longestZeroStreak = Math.max(longestZeroStreak, zeroStreak); }
      else zeroStreak = 0;
    }
    const totalCured = completeViews.reduce((a, p) => a + p.cured, 0);
    const concentration = totalCured > 0
      ? completeViews.reduce((a, p) => a + p.cured ** 2, 0) / totalCured ** 2 : null;
    const reported = completeViews.filter((p) => p.alternativeCured !== null);
    const alternativeCoverage = completeViews.length ? reported.length / completeViews.length : null;
    const reportedCured = reported.reduce((a, p) => a + p.cured, 0);
    const alternativeShare = reported.length && reportedCured > 0
      ? reported.reduce((a, p) => a + (p.alternativeCured as number), 0) / reportedCured : null;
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
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      graceWindowClass: c.graceWindowClass, channel: c.channel, segment: c.segment,
      size: c.size, periods, completePeriods: completeViews.length,
      firstCureRate, halfCureAge, halfCureCensored: halfCureAge === null,
      strongestCurePeriod, strongestCureTies,
      finalCumulativeCure, finalCumulativeLapse, stillInGrace,
      medianRate, volatility, longestZeroStreak, concentration,
      alternativeCoverage, alternativeShare,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        if (!base.channel || !base.segment || !v.channel || !v.segment) {
          if (v !== base) excluded.push(`${v.cohortId}:incomparable`);
          return v === base;
        }
        if (v.licenseKind !== base.licenseKind || v.graceWindowClass !== base.graceWindowClass) {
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
  const merged: LicenseGraceCohortV2Summary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, cured = 0, lapsed = 0, count = 0;
    let cumCuredTotal = 0, cumLapsedTotal = 0, sizeTotal = 0;
    let alternativeCured = 0, alternativeBase = 0, alternativeReported = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; cured += p.cured; lapsed += p.lapsed; count++;
        sizeTotal += v.size;
        if (p.alternativeCured !== null) {
          alternativeCured += p.alternativeCured;
          alternativeBase += p.cured;
          alternativeReported++;
        }
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) { cumCuredTotal += q.cured; cumLapsedTotal += q.lapsed; }
        }
      }
    }
    merged.push({
      period: age, atRisk, cured, lapsed, cohorts: count,
      cureRate: count > 0 && atRisk > 0 ? cured / atRisk : null,
      lapseRate: count > 0 && atRisk > 0 ? lapsed / atRisk : null,
      cumulativeCure: count > 0 && sizeTotal > 0 ? cumCuredTotal / sizeTotal : null,
      cumulativeLapse: count > 0 && sizeTotal > 0 ? cumLapsedTotal / sizeTotal : null,
      alternativeCured: alternativeReported ? alternativeCured : null,
      alternativeBase,
      alternativeShare: alternativeReported && alternativeBase > 0
        ? alternativeCured / alternativeBase : null,
    });
  }
  const mergedCumulativeLapse = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeLapse !== null)?.cumulativeLapse ?? null
    : null;
  const mergedAltBase = merged.reduce((a, m) => a + m.alternativeBase, 0);
  const mergedAlternativeShare = mergedAltBase > 0
    ? merged.reduce((a, m) => a + (m.alternativeCured ?? 0), 0) / mergedAltBase : null;
  if (config.claimedMergedCumulativeLapse !== undefined
    && config.claimedMergedCumulativeLapse !== null) {
    if (mergedCumulativeLapse === null
      || Math.abs(config.claimedMergedCumulativeLapse - mergedCumulativeLapse) > EPS) {
      problems.push("claimed-merged-cumulative-lapse-mismatch");
    }
  }

  const ranking: LicenseGraceCohortV2Summary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeLapse: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind || v.graceWindowClass !== base.graceWindowClass
        || v.channel !== base.channel || v.segment !== base.segment
        || !v.channel || !v.segment) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeLapse === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeLapse: p.cumulativeLapse });
    }
    entries.sort((a, b) => a.cumulativeLapse - b.cumulativeLapse);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeLapse - e.cumulativeLapse) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeLapse))
        - Math.min(...entries.map((e) => e.cumulativeLapse));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.graceWindowClass, v.channel, v.segment, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.cured, p.lapsed, p.downgradedCured, p.pausedCured, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeLapse, mergedAlternativeShare,
    ranking, rankingSpread, excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseGraceCohortV2sPassed(
  cohorts: LicenseGraceCohortV2[],
  config: LicenseGraceCohortV2Config = {},
): LicenseGraceCohortV2Summary {
  const summary = summarizeLicenseGraceCohortV2s(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-grace-cohort-v2 not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
