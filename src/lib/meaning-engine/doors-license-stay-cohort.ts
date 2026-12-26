// 意义引擎许可留驻队列片 · 新功能(liudi-new-s4w143-1225)
//
// 定版口径:
// - 本片只定许可留驻队列 license-stay-cohort 口径模型,不真收费、
//   不真留驻/解除处置、不真联系被许可方、不真追踪用户、不碰 D1、不部署。
//   金额/许可密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可保留队列/宽限队列分工:保留队列管保留确认曲线;宽限队列
//   管宽限窗内治愈/失效;本片管多批已获留驻(失效进程被暂停)的
//   许可按留驻年龄(第几个观察期)对齐的解除曲线——逐期解除率、
//   逐期留驻到期率、累计解除率、首期解除率、何时累计解除过半、
//   哪期解除最强、末期仍在留驻多少。留驻到期转失效单列分账不
//   冒充解除;解除后再次留驻不冲抵毛解除曲线,也不冒充从未解除;
//   未获留驻许可不进本队列分母。判定备齐≠已真留驻/解除≠已收费
//   ≠已送达,不产生权益,留驻裁定与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与留驻成因类
//   stayReasonClass 都相同才可比,异类/异成因逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与成因只作标签不带价格,观察窗长不写死由成因
//   类标签区分。
// - 逐期登记 atRisk(期初仍在留驻)/lifted(该期解除留驻)/
//   stayExpired(该期留驻到期转失效):恒 lifted+stayExpired<=atRisk;
//   首期 atRisk 不得超规模 size(队列许可总数);其后 atRisk 不得超
//   上期 atRisk-lifted-stayExpired(在险链,已解除/已到期者
//   不回流重复计数),超了逐期点名。累计解除+累计到期不得超 size。
//   逐期解除率=lifted/atRisk、到期率=stayExpired/atRisk,
//   atRisk 为零恒 null 不垫。声明逐期解除率与重算对版,不对版逐期点名。
// - 累计解除率=累计 lifted/size、累计到期率=累计
//   stayExpired/size(首次解除事件口径,非连乘);仍在留驻=末完整期
//   atRisk-lifted-stayExpired 如实报,不冒充解除也不冒充到期。
//   censored 期率与累计恒 null。完整期前缀:period 从 0 连续不
//   跳期,一旦某期未走完(censored,观察期未关),其后不得再报 complete。
// - 首期解除率=第 0 期解除率单列;过半年龄=首个完整期累计解除
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强
//   解除期=完整期解除率最大者,并列取最早并点名并列数;无完整
//   期或解除率全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列 atRisk/lifted/
//   stayExpired 合计再算率,不简单平均;合并累计解除与累计到期率=截至
//   该年龄完整队列累计合计/该年龄参与队列规模合计;该年龄无完整
//   队列或 atRisk 合计为零合并逐期率恒 null,参与队列数与合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   双对齐的队列,未完整/异类/异成因逐件点名排除;累计解除率
//   高者靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期解除率下限、末完整期累计解除率下限与累计到期率
//   上限配置注入,未注入恒 null 不垫判定,跌破/超限逐期点名,不凑线。
// - 声明合并累计解除/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。
export interface LicenseStayCohortPeriod {
  period: number;
  atRisk: number;
  lifted: number;
  stayExpired: number;
  complete: boolean;
  claimedLiftRate?: number | null;
}

export interface LicenseStayCohort {
  cohortId: string;
  licenseKind: string;
  stayReasonClass: string;
  size: number;
  periods: LicenseStayCohortPeriod[];
}

export interface LicenseStayCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodLiftRate?: number;
  minFinalCumulativeLift?: number;
  maxFinalCumulativeStayExpired?: number;
  compareAge?: number;
  claimedMergedCumulativeLift?: number | null;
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

export interface LicenseStayCohortPeriodView {
  period: number;
  atRisk: number;
  lifted: number;
  stayExpired: number;
  stillStayed: number;
  complete: boolean;
  liftRate: number | null;
  stayExpiredRate: number | null;
  cumulativeLift: number | null;
  cumulativeStayExpired: number | null;
}

export interface LicenseStayCohortView {
  cohortId: string;
  licenseKind: string;
  stayReasonClass: string;
  size: number;
  periods: LicenseStayCohortPeriodView[];
  completePeriods: number;
  firstLiftRate: number | null;
  halfLiftAge: number | null;
  halfLiftCensored: boolean;
  strongestLiftPeriod: number | null;
  strongestLiftTies: number;
  finalCumulativeLift: number | null;
  finalCumulativeStayExpired: number | null;
  stillStayed: number | null;
}

export interface LicenseStayCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseStayCohortView[];
  merged: {
    period: number; atRisk: number; lifted: number;
    stayExpired: number; cohorts: number;
    liftRate: number | null; stayExpiredRate: number | null;
    cumulativeLift: number | null;
    cumulativeStayExpired: number | null;
  }[];
  mergedCumulativeLift: number | null;
  ranking: { cohortId: string; cumulativeLift: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseStayCohorts(
  cohorts: LicenseStayCohort[],
  config: LicenseStayCohortConfig = {},
): LicenseStayCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.stayReasonClass) {
      throw new Error("cohortId/licenseKind/stayReasonClass required");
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

  const views: LicenseStayCohortView[] = cohorts.map((c) => {
    let cumRetainedConfirmed = 0;
    let cumStayExpired = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseStayCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["lifted", p.lifted], ["stayExpired", p.stayExpired]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.lifted + p.stayExpired > p.atRisk) {
        problems.push(`${c.cohortId}:stay-exits-exceed-at-risk@${idx}`);
      }
      const stillStayed = p.atRisk - p.lifted - p.stayExpired;
      prevRemaining = stillStayed;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const liftRate = p.complete && p.atRisk > 0 ? p.lifted / p.atRisk : null;
      const stayExpiredRate = p.complete && p.atRisk > 0 ? p.stayExpired / p.atRisk : null;
      if (p.claimedLiftRate !== undefined && p.claimedLiftRate !== null) {
        if (liftRate === null || Math.abs(p.claimedLiftRate - liftRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-lift-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodLiftRate !== undefined && liftRate !== null
        && liftRate < config.minPeriodLiftRate - EPS) {
        problems.push(`${c.cohortId}:period-lift-rate-below-floor@${idx}`);
      }
      let cumulativeLift: number | null = null;
      let cumulativeStayExpired: number | null = null;
      if (p.complete) {
        cumRetainedConfirmed += p.lifted;
        cumStayExpired += p.stayExpired;
        if (cumRetainedConfirmed + cumStayExpired > c.size) {
          problems.push(`${c.cohortId}:cumulative-stay-exits-exceed-size@${idx}`);
        }
        cumulativeLift = cumRetainedConfirmed / c.size;
        cumulativeStayExpired = cumStayExpired / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, lifted: p.lifted,
        stayExpired: p.stayExpired, stillStayed,
        complete: p.complete, liftRate, stayExpiredRate,
        cumulativeLift, cumulativeStayExpired,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstLiftRate = periods[0]?.liftRate ?? null;
    let halfLiftAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeLift !== null && p.cumulativeLift >= 0.5 - EPS) { halfLiftAge = p.period; break; }
    }
    let strongestLiftPeriod: number | null = null;
    let strongestLiftTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.liftRate === null) continue;
      if (p.liftRate > strongestRate + EPS) { strongestRate = p.liftRate; strongestLiftPeriod = p.period; strongestLiftTies = 1; }
      else if (Math.abs(p.liftRate - strongestRate) <= EPS) strongestLiftTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeLift = lastComplete?.cumulativeLift ?? null;
    const finalCumulativeStayExpired = lastComplete?.cumulativeStayExpired ?? null;
    const stillStayed = lastComplete ? lastComplete.stillStayed : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeLift !== undefined && finalCumulativeLift !== null
      && finalCumulativeLift < config.minFinalCumulativeLift - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-lift-below-floor`);
    }
    if (config.maxFinalCumulativeStayExpired !== undefined && finalCumulativeStayExpired !== null
      && finalCumulativeStayExpired > config.maxFinalCumulativeStayExpired + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-stay-expired-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      stayReasonClass: c.stayReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstLiftRate,
      halfLiftAge, halfLiftCensored: halfLiftAge === null,
      strongestLiftPeriod, strongestLiftTies,
      finalCumulativeLift, finalCumulativeStayExpired, stillStayed,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.stayReasonClass === base.stayReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseStayCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, lifted = 0, stayExpired = 0, count = 0;
    let cumRetainedConfirmedTotal = 0, cumStayExpiredTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; lifted += p.lifted;
        stayExpired += p.stayExpired; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumRetainedConfirmedTotal += q.lifted;
            cumStayExpiredTotal += q.stayExpired;
          }
        }
      }
    }
    const liftRate = count > 0 && atRisk > 0 ? lifted / atRisk : null;
    const stayExpiredRate = count > 0 && atRisk > 0 ? stayExpired / atRisk : null;
    const cumulativeLift = count > 0 && sizeTotal > 0 ? cumRetainedConfirmedTotal / sizeTotal : null;
    const cumulativeStayExpired = count > 0 && sizeTotal > 0 ? cumStayExpiredTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, lifted, stayExpired, cohorts: count,
      liftRate, stayExpiredRate, cumulativeLift, cumulativeStayExpired,
    });
  }
  const mergedCumulativeLift = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeLift !== null)?.cumulativeLift ?? null
    : null;
  if (config.claimedMergedCumulativeLift !== undefined
    && config.claimedMergedCumulativeLift !== null) {
    if (mergedCumulativeLift === null
      || Math.abs(config.claimedMergedCumulativeLift - mergedCumulativeLift) > EPS) {
      problems.push("claimed-merged-cumulative-lift-mismatch");
    }
  }

  const ranking: LicenseStayCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeLift: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.stayReasonClass !== base.stayReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeLift === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeLift: p.cumulativeLift });
    }
    entries.sort((a, b) => b.cumulativeLift - a.cumulativeLift);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeLift - e.cumulativeLift) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeLift))
        - Math.min(...entries.map((e) => e.cumulativeLift));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.stayReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.lifted, p.stayExpired, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeLift, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseStayCohortsPassed(
  cohorts: LicenseStayCohort[],
  config: LicenseStayCohortConfig = {},
): LicenseStayCohortSummary {
  const summary = summarizeLicenseStayCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-stay-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
