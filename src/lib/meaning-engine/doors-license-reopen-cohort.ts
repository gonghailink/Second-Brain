// 意义引擎许可重开队列片 · 新功能(liudi-new-s4w138-1225)
//
// 定版口径:
// - 本片只定许可重开队列 license-reopen-cohort 口径模型,不真收费、
//   不真重开处置、不真联系被许可方、不真追踪用户、不碰 D1、不部署。
//   金额/许可密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可解决队列/升级队列分工:解决队列管进解决池后的解决/未解决
//   关闭/重开回流曲线;升级队列管已升级许可的解决/终局曲线;本片
//   管多批已解决许可按解决后年龄(第几个观察期)对齐的重开曲线——
//   逐期重开率、逐期终局关闭率、累计重开率、首期重开率、何时
//   累计重开过半、哪期重开最强、末期仍保持解决多少。终局关闭
//   (观察窗走完/保障期满未重开)单列分账不冒充重开;重开后再次
//   解决不冲抵毛重开曲线,也不冒充从未重开;重开后新购/续期不进
//   本曲线。判定备齐≠已真重开≠已收费≠已送达,不产生权益、不
//   消灭争议事实本身,重开处置与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与重开成因类
//   reopenReasonClass 都相同才可比,异类/异成因逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与成因只作标签不带价格,观察窗长不写死由成因
//   类标签区分。
// - 逐期登记 atRisk(期初仍保持解决且在观察中)/reopened(该期
//   重开)/closedFinal(该期终局关闭):恒 reopened+closedFinal
//   <=atRisk;首期 atRisk 不得超规模 size(已解决总数);其后
//   atRisk 不得超上期 atRisk-reopened-closedFinal(在险链,已
//   重开/已终局者不回流重复计数),超了逐期点名。累计重开+累计
//   终局关闭不得超 size。逐期重开率=reopened/atRisk、终局关闭
//   率=closedFinal/atRisk,atRisk 为零恒 null 不垫。声明逐期
//   重开率与重算对版,不对版逐期点名。
// - 累计重开率=累计 reopened/size、累计终局关闭率=累计
//   closedFinal/size(首次重开事件口径,非连乘);仍保持解决=
//   末完整期 atRisk-reopened-closedFinal 如实报,不冒充重开也
//   不冒充终局关闭。censored 期率与累计恒 null。完整期前缀:
//   period 从 0 连续不跳期,一旦某期未走完(censored,观察期未
//   关),其后不得再报 complete。
// - 首期重开率=第 0 期重开率单列;过半年龄=首个完整期累计重开
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强
//   重开期=完整期重开率最大者,并列取最早并点名并列数;无完整
//   期或重开率全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列 atRisk/reopened/
//   closedFinal 合计再算率,不简单平均;合并累计重开与累计终局
//   关闭率=截至该年龄完整队列累计合计/该年龄参与队列规模合计;
//   该年龄无完整队列或 atRisk 合计为零合并逐期率恒 null,参与
//   队列数与合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   双对齐的队列,未完整/异类/异成因逐件点名排除;累计重开率
//   低者靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期重开率上限、末完整期累计重开率上限与累计终局
//   关闭率上限配置注入,未注入恒 null 不垫判定,超限逐期点名,
//   不凑线。
// - 声明合并累计重开/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。

export interface LicenseReopenCohortPeriod {
  period: number;
  atRisk: number;
  reopened: number;
  closedFinal: number;
  complete: boolean;
  claimedReopenRate?: number | null;
}

export interface LicenseReopenCohort {
  cohortId: string;
  licenseKind: string;
  reopenReasonClass: string;
  size: number;
  periods: LicenseReopenCohortPeriod[];
}

export interface LicenseReopenCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodReopenRate?: number;
  maxFinalCumulativeReopen?: number;
  maxFinalCumulativeClosedFinal?: number;
  compareAge?: number;
  claimedMergedCumulativeReopen?: number | null;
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

export interface LicenseReopenCohortPeriodView {
  period: number;
  atRisk: number;
  reopened: number;
  closedFinal: number;
  stillResolved: number;
  complete: boolean;
  reopenRate: number | null;
  closedFinalRate: number | null;
  cumulativeReopen: number | null;
  cumulativeClosedFinal: number | null;
}

export interface LicenseReopenCohortView {
  cohortId: string;
  licenseKind: string;
  reopenReasonClass: string;
  size: number;
  periods: LicenseReopenCohortPeriodView[];
  completePeriods: number;
  firstReopenRate: number | null;
  halfReopenAge: number | null;
  halfReopenCensored: boolean;
  strongestReopenPeriod: number | null;
  strongestReopenTies: number;
  finalCumulativeReopen: number | null;
  finalCumulativeClosedFinal: number | null;
  stillResolved: number | null;
}

export interface LicenseReopenCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseReopenCohortView[];
  merged: {
    period: number; atRisk: number; reopened: number;
    closedFinal: number; cohorts: number;
    reopenRate: number | null; closedFinalRate: number | null;
    cumulativeReopen: number | null;
    cumulativeClosedFinal: number | null;
  }[];
  mergedCumulativeReopen: number | null;
  ranking: { cohortId: string; cumulativeReopen: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseReopenCohorts(
  cohorts: LicenseReopenCohort[],
  config: LicenseReopenCohortConfig = {},
): LicenseReopenCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.reopenReasonClass) {
      throw new Error("cohortId/licenseKind/reopenReasonClass required");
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

  const views: LicenseReopenCohortView[] = cohorts.map((c) => {
    let cumReopened = 0;
    let cumClosed = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseReopenCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["reopened", p.reopened], ["closedFinal", p.closedFinal]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.reopened + p.closedFinal > p.atRisk) {
        problems.push(`${c.cohortId}:exits-exceed-at-risk@${idx}`);
      }
      const stillResolved = p.atRisk - p.reopened - p.closedFinal;
      prevRemaining = stillResolved;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const reopenRate = p.complete && p.atRisk > 0 ? p.reopened / p.atRisk : null;
      const closedFinalRate = p.complete && p.atRisk > 0 ? p.closedFinal / p.atRisk : null;
      if (p.claimedReopenRate !== undefined && p.claimedReopenRate !== null) {
        if (reopenRate === null || Math.abs(p.claimedReopenRate - reopenRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-reopen-rate-mismatch@${idx}`);
        }
      }
      if (config.maxPeriodReopenRate !== undefined && reopenRate !== null
        && reopenRate > config.maxPeriodReopenRate + EPS) {
        problems.push(`${c.cohortId}:period-reopen-rate-above-ceiling@${idx}`);
      }
      let cumulativeReopen: number | null = null;
      let cumulativeClosedFinal: number | null = null;
      if (p.complete) {
        cumReopened += p.reopened;
        cumClosed += p.closedFinal;
        if (cumReopened + cumClosed > c.size) {
          problems.push(`${c.cohortId}:cumulative-exits-exceed-size@${idx}`);
        }
        cumulativeReopen = cumReopened / c.size;
        cumulativeClosedFinal = cumClosed / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, reopened: p.reopened,
        closedFinal: p.closedFinal, stillResolved,
        complete: p.complete, reopenRate, closedFinalRate,
        cumulativeReopen, cumulativeClosedFinal,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstReopenRate = periods[0]?.reopenRate ?? null;
    let halfReopenAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeReopen !== null && p.cumulativeReopen >= 0.5 - EPS) { halfReopenAge = p.period; break; }
    }
    let strongestReopenPeriod: number | null = null;
    let strongestReopenTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.reopenRate === null) continue;
      if (p.reopenRate > strongestRate + EPS) { strongestRate = p.reopenRate; strongestReopenPeriod = p.period; strongestReopenTies = 1; }
      else if (Math.abs(p.reopenRate - strongestRate) <= EPS) strongestReopenTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeReopen = lastComplete?.cumulativeReopen ?? null;
    const finalCumulativeClosedFinal = lastComplete?.cumulativeClosedFinal ?? null;
    const stillResolved = lastComplete ? lastComplete.stillResolved : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.maxFinalCumulativeReopen !== undefined && finalCumulativeReopen !== null
      && finalCumulativeReopen > config.maxFinalCumulativeReopen + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-reopen-above-ceiling`);
    }
    if (config.maxFinalCumulativeClosedFinal !== undefined && finalCumulativeClosedFinal !== null
      && finalCumulativeClosedFinal > config.maxFinalCumulativeClosedFinal + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-closed-final-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      reopenReasonClass: c.reopenReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstReopenRate,
      halfReopenAge, halfReopenCensored: halfReopenAge === null,
      strongestReopenPeriod, strongestReopenTies,
      finalCumulativeReopen, finalCumulativeClosedFinal, stillResolved,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.reopenReasonClass === base.reopenReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseReopenCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, reopened = 0, closedFinal = 0, count = 0;
    let cumReopenedTotal = 0, cumClosedTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; reopened += p.reopened;
        closedFinal += p.closedFinal; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumReopenedTotal += q.reopened;
            cumClosedTotal += q.closedFinal;
          }
        }
      }
    }
    const reopenRate = count > 0 && atRisk > 0 ? reopened / atRisk : null;
    const closedFinalRate = count > 0 && atRisk > 0 ? closedFinal / atRisk : null;
    const cumulativeReopen = count > 0 && sizeTotal > 0 ? cumReopenedTotal / sizeTotal : null;
    const cumulativeClosedFinal = count > 0 && sizeTotal > 0 ? cumClosedTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, reopened, closedFinal, cohorts: count,
      reopenRate, closedFinalRate, cumulativeReopen, cumulativeClosedFinal,
    });
  }
  const mergedCumulativeReopen = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeReopen !== null)?.cumulativeReopen ?? null
    : null;
  if (config.claimedMergedCumulativeReopen !== undefined
    && config.claimedMergedCumulativeReopen !== null) {
    if (mergedCumulativeReopen === null
      || Math.abs(config.claimedMergedCumulativeReopen - mergedCumulativeReopen) > EPS) {
      problems.push("claimed-merged-cumulative-reopen-mismatch");
    }
  }

  const ranking: LicenseReopenCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeReopen: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.reopenReasonClass !== base.reopenReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeReopen === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeReopen: p.cumulativeReopen });
    }
    entries.sort((a, b) => a.cumulativeReopen - b.cumulativeReopen);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeReopen - e.cumulativeReopen) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeReopen))
        - Math.min(...entries.map((e) => e.cumulativeReopen));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.reopenReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.reopened, p.closedFinal, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeReopen, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseReopenCohortsPassed(
  cohorts: LicenseReopenCohort[],
  config: LicenseReopenCohortConfig = {},
): LicenseReopenCohortSummary {
  const summary = summarizeLicenseReopenCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-reopen-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
