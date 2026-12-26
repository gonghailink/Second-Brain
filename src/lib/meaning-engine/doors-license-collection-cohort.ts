// 意义引擎许可催收队列片 · 新功能(liudi-new-s4w135-1225)
//
// 定版口径:
// - 本片只定许可催收队列 license-collection-cohort 口径模型,不真收费、
//   不真催收、不真联系欠费方、不真追踪被许可方、不碰 D1、不部署。金额/
//   许可密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可追回队列/核销队列分工:追回队列管进追回池后的追回/放弃曲线;
//   核销队列管待核销池核销曲线;本片管多批欠费许可进入催收流程后
//   按催收年龄(第几个催收期)对齐的催回/升级曲线——逐期催回率、
//   逐期升级率(转法务/转核销池)、累计催回率、累计升级率、首期
//   催回率、何时累计催回过半、哪期催回最强、末期仍在催收多少。
//   升级单列分账不抹催收事实,催回后新购/续期不进本曲线。判定
//   备齐≠已真催收≠已收费≠已送达,不产生权益、不消灭债权事实
//   本身,催收动作与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与催收阶段类
//   collectionStageClass 都相同才可比,异类/异阶段逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与阶段只作标签不带价格,催收门槛不写死由阶段
//   类标签区分。
// - 逐期登记 atRisk(期初仍在催收)/cured(该期催回补缴)/
//   escalated(该期升级处置):恒 cured+escalated<=atRisk;首期
//   atRisk 不得超规模 size(进催收池总数);其后 atRisk 不得超
//   上期 atRisk-cured-escalated(在险链,已催收/已升级处置者不
//   回流重复计数),超了逐期点名。累计 cured+escalated 不得
//   超 size。逐期催收率=cured/atRisk、升级处置率=escalated/
//   atRisk,atRisk 为零恒 null 不垫。声明逐期催收率与重算对版,
//   不对版逐期点名。
// - 累计催收率=累计 cured/size、累计升级处置率=累计 escalated/
//   size(首次进催收池事件口径,非连乘);仍在催收=末完整期
//   atRisk-cured-escalated 如实报,不冒充催收也不冒充升级处置。
//   censored 期率与累计恒 null。完整期前缀:period 从 0 连续不
//   跳期,一旦某期未走完(censored,催收期未关),其后不得再报
//   complete。
// - 首期催收率=第 0 期催收率单列;过半年龄=首个完整期累计催收
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强
//   催收期=完整期催收率最大者,并列取最早并点名并列数;无完整
//   期或催收率全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列 atRisk/cured/
//   escalated 合计再算率,不简单平均;合并累计催收/升级处置率=截至
//   该年龄完整队列累计合计/该年龄参与队列规模合计;该年龄无
//   完整队列或 atRisk 合计为零合并逐期率恒 null,参与队列数与
//   合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   双对齐的队列,未完整/异类/异阶段逐件点名排除;累计催收率
//   高者靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期催回率下限、末完整期累计催回率下限与累计升级率上限配置
//   注入,未注入恒 null 不垫判定,跌破/超限逐期点名,不凑线。
// - 声明合并累计催收/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。

export interface LicenseCollectionCohortPeriod {
  period: number;
  atRisk: number;
  cured: number;
  escalated: number;
  complete: boolean;
  claimedCollectionRate?: number | null;
}

export interface LicenseCollectionCohort {
  cohortId: string;
  licenseKind: string;
  collectionStageClass: string;
  size: number;
  periods: LicenseCollectionCohortPeriod[];
}

export interface LicenseCollectionCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodCollectionRate?: number;
  minFinalCumulativeCollection?: number;
  maxFinalCumulativeEscalated?: number;
  compareAge?: number;
  claimedMergedCumulativeCollection?: number | null;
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

export interface LicenseCollectionCohortPeriodView {
  period: number;
  atRisk: number;
  cured: number;
  escalated: number;
  stillOutstanding: number;
  complete: boolean;
  collectionRate: number | null;
  escalatedRate: number | null;
  cumulativeCollection: number | null;
  cumulativeEscalated: number | null;
}

export interface LicenseCollectionCohortView {
  cohortId: string;
  licenseKind: string;
  collectionStageClass: string;
  size: number;
  periods: LicenseCollectionCohortPeriodView[];
  completePeriods: number;
  firstCollectionRate: number | null;
  halfCollectionAge: number | null;
  halfCollectionCensored: boolean;
  strongestCollectionPeriod: number | null;
  strongestCollectionTies: number;
  finalCumulativeCollection: number | null;
  finalCumulativeEscalated: number | null;
  stillOutstanding: number | null;
}

export interface LicenseCollectionCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseCollectionCohortView[];
  merged: {
    period: number; atRisk: number; cured: number; escalated: number;
    cohorts: number; collectionRate: number | null; escalatedRate: number | null;
    cumulativeCollection: number | null; cumulativeEscalated: number | null;
  }[];
  mergedCumulativeCollection: number | null;
  ranking: { cohortId: string; cumulativeCollection: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseCollectionCohorts(
  cohorts: LicenseCollectionCohort[],
  config: LicenseCollectionCohortConfig = {},
): LicenseCollectionCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.collectionStageClass) {
      throw new Error("cohortId/licenseKind/collectionStageClass required");
    }
    if (seen.has(c.cohortId)) throw new Error(`duplicate cohort ${c.cohortId}`);
    seen.add(c.cohortId);
    if (!Number.isInteger(c.size) || c.size <= 0) {
      throw new Error(`bad size for ${c.cohortId}`);
    }
    if (!Array.isArray(c.periods) || c.periods.length === 0) {
      throw new Error(`periods required for ${c.cohortId}`);
    }
  }
  if (cohorts.length === 0) problems.push("empty-batch");

  const views: LicenseCollectionCohortView[] = cohorts.map((c) => {
    let cumCured = 0;
    let cumEscalated = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseCollectionCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["cured", p.cured], ["escalated", p.escalated]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.cured + p.escalated > p.atRisk) {
        problems.push(`${c.cohortId}:exits-exceed-at-risk@${idx}`);
      }
      const stillOutstanding = p.atRisk - p.cured - p.escalated;
      prevRemaining = stillOutstanding;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const collectionRate = p.complete && p.atRisk > 0 ? p.cured / p.atRisk : null;
      const escalatedRate = p.complete && p.atRisk > 0 ? p.escalated / p.atRisk : null;
      if (p.claimedCollectionRate !== undefined && p.claimedCollectionRate !== null) {
        if (collectionRate === null || Math.abs(p.claimedCollectionRate - collectionRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-collection-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodCollectionRate !== undefined && collectionRate !== null
        && collectionRate < config.minPeriodCollectionRate - EPS) {
        problems.push(`${c.cohortId}:period-collection-rate-below-floor@${idx}`);
      }
      let cumulativeCollection: number | null = null;
      let cumulativeEscalated: number | null = null;
      if (p.complete) {
        cumCured += p.cured;
        cumEscalated += p.escalated;
        if (cumCured + cumEscalated > c.size) {
          problems.push(`${c.cohortId}:cumulative-exits-exceed-size@${idx}`);
        }
        cumulativeCollection = cumCured / c.size;
        cumulativeEscalated = cumEscalated / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, cured: p.cured,
        escalated: p.escalated, stillOutstanding, complete: p.complete,
        collectionRate, escalatedRate, cumulativeCollection, cumulativeEscalated,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstCollectionRate = periods[0]?.collectionRate ?? null;
    let halfCollectionAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeCollection !== null && p.cumulativeCollection >= 0.5 - EPS) { halfCollectionAge = p.period; break; }
    }
    let strongestCollectionPeriod: number | null = null;
    let strongestCollectionTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.collectionRate === null) continue;
      if (p.collectionRate > strongestRate + EPS) { strongestRate = p.collectionRate; strongestCollectionPeriod = p.period; strongestCollectionTies = 1; }
      else if (Math.abs(p.collectionRate - strongestRate) <= EPS) strongestCollectionTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeCollection = lastComplete?.cumulativeCollection ?? null;
    const finalCumulativeEscalated = lastComplete?.cumulativeEscalated ?? null;
    const stillOutstanding = lastComplete ? lastComplete.stillOutstanding : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeCollection !== undefined && finalCumulativeCollection !== null
      && finalCumulativeCollection < config.minFinalCumulativeCollection - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-collection-below-floor`);
    }
    if (config.maxFinalCumulativeEscalated !== undefined && finalCumulativeEscalated !== null
      && finalCumulativeEscalated > config.maxFinalCumulativeEscalated + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-escalated-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      collectionStageClass: c.collectionStageClass, size: c.size, periods,
      completePeriods: completeViews.length, firstCollectionRate,
      halfCollectionAge, halfCollectionCensored: halfCollectionAge === null,
      strongestCollectionPeriod, strongestCollectionTies,
      finalCumulativeCollection, finalCumulativeEscalated, stillOutstanding,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.collectionStageClass === base.collectionStageClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseCollectionCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, cured = 0, escalated = 0, count = 0;
    let cumCuredTotal = 0, cumEscalatedTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; cured += p.cured; escalated += p.escalated; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) { cumCuredTotal += q.cured; cumEscalatedTotal += q.escalated; }
        }
      }
    }
    const collectionRate = count > 0 && atRisk > 0 ? cured / atRisk : null;
    const escalatedRate = count > 0 && atRisk > 0 ? escalated / atRisk : null;
    const cumulativeCollection = count > 0 && sizeTotal > 0 ? cumCuredTotal / sizeTotal : null;
    const cumulativeEscalated = count > 0 && sizeTotal > 0 ? cumEscalatedTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, cured, escalated, cohorts: count,
      collectionRate, escalatedRate, cumulativeCollection, cumulativeEscalated,
    });
  }
  const mergedCumulativeCollection = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeCollection !== null)?.cumulativeCollection ?? null
    : null;
  if (config.claimedMergedCumulativeCollection !== undefined
    && config.claimedMergedCumulativeCollection !== null) {
    if (mergedCumulativeCollection === null
      || Math.abs(config.claimedMergedCumulativeCollection - mergedCumulativeCollection) > EPS) {
      problems.push("claimed-merged-cumulative-collection-mismatch");
    }
  }

  const ranking: LicenseCollectionCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeCollection: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.collectionStageClass !== base.collectionStageClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeCollection === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeCollection: p.cumulativeCollection });
    }
    entries.sort((a, b) => b.cumulativeCollection - a.cumulativeCollection);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeCollection - e.cumulativeCollection) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeCollection))
        - Math.min(...entries.map((e) => e.cumulativeCollection));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.collectionStageClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.cured, p.escalated, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeCollection, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseCollectionCohortsPassed(
  cohorts: LicenseCollectionCohort[],
  config: LicenseCollectionCohortConfig = {},
): LicenseCollectionCohortSummary {
  const summary = summarizeLicenseCollectionCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-collection-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
