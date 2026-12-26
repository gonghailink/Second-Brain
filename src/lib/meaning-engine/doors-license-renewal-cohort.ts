// 意义引擎许可续期队列片 · 新功能(liudi-new-s4w128-1225)
//
// 定版口径:
// - 本片只定许可续期队列 license-renewal-cohort 口径模型,不真收费、
//   不真续期、不真追踪被许可方、不碰 D1、不部署。金额/许可密钥
//   原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可续期/会员续费队列片分工:许可续期片管单份许可到期续期
//   本身;会员续费队列管会员付费续费曲线;本片管多批许可逐期续期
//   曲线——按队列年龄(第几次到期)对齐比较逐期续期率、累计存续率、
//   首续率、何时存续跌破一半、哪期续期最弱。宽限期内补续单列
//   grace 分账,不冲抵严格续期率(毛口径);过期后新购/召回不进
//   本曲线。判定备齐≠已真续期≠已收费≠已送达,不产生权益。
// - 队列身份双对齐:许可类 licenseKind 与期限类 termClass 都相同
//   才可比,异类/异期限逐件点名 incomparable 排除,合并混口径
//   mixed-cohorts 点名不冒充同口径结论。类与期限只作标签不带价格。
// - 逐期登记 due(该期到期应续)/renewed(期内续上)/graceRenewed
//   (宽限补续):恒 renewed+graceRenewed<=due<=size;首期 due 不得
//   超规模,其后 due 不得超上期 continuing=renewed+graceRenewed
//   (没续上的许可不会凭空再到期),超了逐期点名。逐期续期率=
//   renewed/due,due 为零恒 null 不垫;有效存续率=continuing/due
//   单列。声明逐期率与重算对版,不对版逐期点名。
// - 累计存续率=逐期有效存续率连乘;censored 期率恒 null。完整期
//   前缀:period 从 0 连续不跳期,一旦某期未走完(censored,到期
//   窗未关),其后不得再报 complete。
// - 首续率=第 0 期续期率单列;存续过半年龄=首个完整期累计存续率
//   <=0.5 的年龄,从未跌破恒 null 明标 censored 不外推。最弱续期
//   期=完整期续期率最小者,并列取最早并点名并列数;无完整期 null。
// - 合并曲线按年龄加权:同年龄完整队列 renewed 合计/due 合计,
//   合并存续率=合并有效率连乘,不简单平均;该年龄无完整队列或
//   due 合计为零合并率恒 null,参与队列数与合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   双对齐的队列,未完整/异类/异期限逐件点名排除;累计存续率高者
//   靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期续期率下限与末完整期存续率下限配置注入,未注入恒
//   null 不垫判定,跌破逐期点名,不四舍五入凑线。
// - 声明合并存续率/指纹重算全等,空批恒不通过。指纹 FNV-1a 轻
//   哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。

export interface LicenseRenewalCohortPeriod {
  period: number;
  due: number;
  renewed: number;
  graceRenewed?: number;
  complete: boolean;
  claimedRate?: number | null;
}

export interface LicenseRenewalCohort {
  cohortId: string;
  licenseKind: string;
  termClass: string;
  size: number;
  periods: LicenseRenewalCohortPeriod[];
}

export interface LicenseRenewalCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodRate?: number;
  minFinalSurvival?: number;
  compareAge?: number;
  claimedMergedSurvival?: number | null;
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

export interface LicenseRenewalCohortPeriodView {
  period: number;
  due: number;
  renewed: number;
  graceRenewed: number;
  continuing: number;
  complete: boolean;
  rate: number | null;
  effectiveRate: number | null;
  survival: number | null;
}

export interface LicenseRenewalCohortView {
  cohortId: string;
  licenseKind: string;
  termClass: string;
  size: number;
  periods: LicenseRenewalCohortPeriodView[];
  completePeriods: number;
  firstRate: number | null;
  halfLifeAge: number | null;
  halfLifeCensored: boolean;
  weakestPeriod: number | null;
  weakestTies: number;
  finalSurvival: number | null;
}

export interface LicenseRenewalCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseRenewalCohortView[];
  merged: { period: number; due: number; renewed: number; continuing: number; cohorts: number; rate: number | null; effectiveRate: number | null; survival: number | null }[];
  mergedSurvival: number | null;
  ranking: { cohortId: string; survival: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseRenewalCohorts(
  cohorts: LicenseRenewalCohort[],
  config: LicenseRenewalCohortConfig = {},
): LicenseRenewalCohortSummary {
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
  }
  if (cohorts.length === 0) problems.push("empty-batch");

  const views: LicenseRenewalCohortView[] = cohorts.map((c) => {
    let survival = 1;
    let survivalAlive = true;
    let prevContinuing: number | null = null;
    let seenCensored = false;
    const periods: LicenseRenewalCohortPeriodView[] = c.periods.map((p, idx) => {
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
      prevContinuing = continuing;
      return {
        period: p.period, due: p.due, renewed: p.renewed,
        graceRenewed: grace, continuing, complete: p.complete,
        rate, effectiveRate, survival: periodSurvival,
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
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind, termClass: c.termClass,
      size: c.size, periods, completePeriods: completeViews.length,
      firstRate, halfLifeAge, halfLifeCensored: halfLifeAge === null,
      weakestPeriod, weakestTies, finalSurvival,
    };
  });

  // 双对齐:以首队列为口径,异类/异期限排除点名
  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind && v.termClass === base.termClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseRenewalCohortSummary["merged"] = [];
  let mergedSurvivalValue = 1;
  let mergedAlive = true;
  for (let age = 0; age < maxPeriods; age++) {
    let due = 0, renewed = 0, continuing = 0, count = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) { due += p.due; renewed += p.renewed; continuing += p.continuing; count++; }
    }
    const rate = count > 0 && due > 0 ? renewed / due : null;
    const effectiveRate = count > 0 && due > 0 ? continuing / due : null;
    let survival: number | null = null;
    if (effectiveRate !== null && mergedAlive) {
      mergedSurvivalValue *= effectiveRate;
      survival = mergedSurvivalValue;
    } else mergedAlive = false;
    merged.push({ period: age, due, renewed, continuing, cohorts: count, rate, effectiveRate, survival });
  }
  const mergedSurvival = merged.length && merged[merged.length - 1].survival !== null
    ? merged[merged.length - 1].survival
    : (merged.find((m) => m.survival !== null) ? [...merged].reverse().find((m) => m.survival !== null)!.survival : null);
  if (config.claimedMergedSurvival !== undefined && config.claimedMergedSurvival !== null) {
    if (mergedSurvival === null || Math.abs(config.claimedMergedSurvival - mergedSurvival) > EPS) {
      problems.push("claimed-merged-survival-mismatch");
    }
  }

  // 同年龄比较
  const ranking: LicenseRenewalCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; survival: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind || v.termClass !== base.termClass) {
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
    v.cohortId, v.licenseKind, v.termClass, v.size,
    v.periods.map((p) => [p.period, p.due, p.renewed, p.graceRenewed, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedSurvival, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseRenewalCohortsPassed(
  cohorts: LicenseRenewalCohort[],
  config: LicenseRenewalCohortConfig = {},
): LicenseRenewalCohortSummary {
  const summary = summarizeLicenseRenewalCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-renewal-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
