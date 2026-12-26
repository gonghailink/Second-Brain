// 意义引擎许可关闭队列片 · 新功能(liudi-new-s4w139-1225)
//
// 定版口径:
// - 本片只定许可关闭队列 license-closure-cohort 口径模型,不真收费、
//   不真关闭处置、不真联系被许可方、不真追踪用户、不碰 D1、不部署。
//   金额/许可密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可重开队列/解决队列分工:重开队列管已解决许可的重开曲线;
//   解决队列管进解决池后的解决/未解决关闭/重开回流;本片管多批已进
//   关闭流程许可按关闭年龄(第几个观察期)对齐的关闭曲线——逐期关闭
//   率、逐期撤回率、累计关闭率、首期关闭率、何时累计关闭过半、哪期
//   关闭最强、末期仍未关闭多少。撤回关闭申请单列分账不冒充关闭;关闭
//   后重开不冲抵毛关闭曲线,也不冒充从未关闭;关闭后新购/续期不进本
//   曲线。判定备齐≠已真关闭≠已收费≠已送达,不产生权益、不消灭争议
//   事实本身,关闭处置与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与关闭成因类
//   closureReasonClass 都相同才可比,异类/异成因逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与成因只作标签不带价格,观察窗长不写死由成因
//   类标签区分。
// - 逐期登记 atRisk(期初仍在关闭流程中)/closed(该期关闭)/
//   withdrawn(该期撤回关闭申请):恒 closed+withdrawn<=atRisk;
//   首期 atRisk 不得超规模 size(进关闭流程总数);其后 atRisk
//   不得超上期 atRisk-closed-withdrawn(在险链,已关闭/已撤回者
//   不回流重复计数),超了逐期点名。累计关闭+累计撤回不得超
//   size。逐期关闭率=closed/atRisk、撤回率=withdrawn/atRisk,
//   atRisk 为零恒 null 不垫。声明逐期关闭率与重算对版,不对版
//   逐期点名。
// - 累计关闭率=累计 closed/size、累计撤回率=累计 withdrawn/size
//   (首次关闭事件口径,非连乘);仍未关闭=末完整期
//   atRisk-closed-withdrawn 如实报,不冒充关闭也不冒充撤回。
//   censored 期率与累计恒 null。完整期前缀:period 从 0 连续不
//   跳期,一旦某期未走完(censored,观察期未关),其后不得再报
//   complete。
// - 首期关闭率=第 0 期关闭率单列;过半年龄=首个完整期累计关闭
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强
//   关闭期=完整期关闭率最大者,并列取最早并点名并列数;无完整
//   期或关闭率全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列 atRisk/closed/withdrawn
//   合计再算率,不简单平均;合并累计关闭与累计撤回率=截至该年龄
//   完整队列累计合计/该年龄参与队列规模合计;该年龄无完整队列或
//   atRisk 合计为零合并逐期率恒 null,参与队列数与合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   双对齐的队列,未完整/异类/异成因逐件点名排除;累计关闭率
//   高者靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期关闭率下限、末完整期累计关闭率下限与累计撤回率
//   上限配置注入,未注入恒 null 不垫判定,跌破/超限逐期点名,
//   不凑线。
// - 声明合并累计关闭/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。

export interface LicenseClosureCohortPeriod {
  period: number;
  atRisk: number;
  closed: number;
  withdrawn: number;
  complete: boolean;
  claimedClosureRate?: number | null;
}

export interface LicenseClosureCohort {
  cohortId: string;
  licenseKind: string;
  closureReasonClass: string;
  size: number;
  periods: LicenseClosureCohortPeriod[];
}

export interface LicenseClosureCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodClosureRate?: number;
  minFinalCumulativeClosure?: number;
  maxFinalCumulativeWithdrawn?: number;
  compareAge?: number;
  claimedMergedCumulativeClosure?: number | null;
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

export interface LicenseClosureCohortPeriodView {
  period: number;
  atRisk: number;
  closed: number;
  withdrawn: number;
  stillOpen: number;
  complete: boolean;
  closureRate: number | null;
  withdrawnRate: number | null;
  cumulativeClosure: number | null;
  cumulativeWithdrawn: number | null;
}

export interface LicenseClosureCohortView {
  cohortId: string;
  licenseKind: string;
  closureReasonClass: string;
  size: number;
  periods: LicenseClosureCohortPeriodView[];
  completePeriods: number;
  firstClosureRate: number | null;
  halfClosureAge: number | null;
  halfClosureCensored: boolean;
  strongestClosurePeriod: number | null;
  strongestClosureTies: number;
  finalCumulativeClosure: number | null;
  finalCumulativeWithdrawn: number | null;
  stillOpen: number | null;
}

export interface LicenseClosureCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseClosureCohortView[];
  merged: {
    period: number; atRisk: number; closed: number;
    withdrawn: number; cohorts: number;
    closureRate: number | null; withdrawnRate: number | null;
    cumulativeClosure: number | null;
    cumulativeWithdrawn: number | null;
  }[];
  mergedCumulativeClosure: number | null;
  ranking: { cohortId: string; cumulativeClosure: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseClosureCohorts(
  cohorts: LicenseClosureCohort[],
  config: LicenseClosureCohortConfig = {},
): LicenseClosureCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.closureReasonClass) {
      throw new Error("cohortId/licenseKind/closureReasonClass required");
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

  const views: LicenseClosureCohortView[] = cohorts.map((c) => {
    let cumClosed = 0;
    let cumWithdrawn = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseClosureCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["closed", p.closed], ["withdrawn", p.withdrawn]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.closed + p.withdrawn > p.atRisk) {
        problems.push(`${c.cohortId}:exits-exceed-at-risk@${idx}`);
      }
      const stillOpen = p.atRisk - p.closed - p.withdrawn;
      prevRemaining = stillOpen;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const closureRate = p.complete && p.atRisk > 0 ? p.closed / p.atRisk : null;
      const withdrawnRate = p.complete && p.atRisk > 0 ? p.withdrawn / p.atRisk : null;
      if (p.claimedClosureRate !== undefined && p.claimedClosureRate !== null) {
        if (closureRate === null || Math.abs(p.claimedClosureRate - closureRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-closure-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodClosureRate !== undefined && closureRate !== null
        && closureRate < config.minPeriodClosureRate - EPS) {
        problems.push(`${c.cohortId}:period-closure-rate-below-floor@${idx}`);
      }
      let cumulativeClosure: number | null = null;
      let cumulativeWithdrawn: number | null = null;
      if (p.complete) {
        cumClosed += p.closed;
        cumWithdrawn += p.withdrawn;
        if (cumClosed + cumWithdrawn > c.size) {
          problems.push(`${c.cohortId}:cumulative-exits-exceed-size@${idx}`);
        }
        cumulativeClosure = cumClosed / c.size;
        cumulativeWithdrawn = cumWithdrawn / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, closed: p.closed,
        withdrawn: p.withdrawn, stillOpen,
        complete: p.complete, closureRate, withdrawnRate,
        cumulativeClosure, cumulativeWithdrawn,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstClosureRate = periods[0]?.closureRate ?? null;
    let halfClosureAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeClosure !== null && p.cumulativeClosure >= 0.5 - EPS) { halfClosureAge = p.period; break; }
    }
    let strongestClosurePeriod: number | null = null;
    let strongestClosureTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.closureRate === null) continue;
      if (p.closureRate > strongestRate + EPS) { strongestRate = p.closureRate; strongestClosurePeriod = p.period; strongestClosureTies = 1; }
      else if (Math.abs(p.closureRate - strongestRate) <= EPS) strongestClosureTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeClosure = lastComplete?.cumulativeClosure ?? null;
    const finalCumulativeWithdrawn = lastComplete?.cumulativeWithdrawn ?? null;
    const stillOpen = lastComplete ? lastComplete.stillOpen : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeClosure !== undefined && finalCumulativeClosure !== null
      && finalCumulativeClosure < config.minFinalCumulativeClosure - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-closure-below-floor`);
    }
    if (config.maxFinalCumulativeWithdrawn !== undefined && finalCumulativeWithdrawn !== null
      && finalCumulativeWithdrawn > config.maxFinalCumulativeWithdrawn + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-withdrawn-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      closureReasonClass: c.closureReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstClosureRate,
      halfClosureAge, halfClosureCensored: halfClosureAge === null,
      strongestClosurePeriod, strongestClosureTies,
      finalCumulativeClosure, finalCumulativeWithdrawn, stillOpen,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.closureReasonClass === base.closureReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseClosureCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, closed = 0, withdrawn = 0, count = 0;
    let cumClosedTotal = 0, cumWithdrawnTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; closed += p.closed;
        withdrawn += p.withdrawn; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumClosedTotal += q.closed;
            cumWithdrawnTotal += q.withdrawn;
          }
        }
      }
    }
    const closureRate = count > 0 && atRisk > 0 ? closed / atRisk : null;
    const withdrawnRate = count > 0 && atRisk > 0 ? withdrawn / atRisk : null;
    const cumulativeClosure = count > 0 && sizeTotal > 0 ? cumClosedTotal / sizeTotal : null;
    const cumulativeWithdrawn = count > 0 && sizeTotal > 0 ? cumWithdrawnTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, closed, withdrawn, cohorts: count,
      closureRate, withdrawnRate, cumulativeClosure, cumulativeWithdrawn,
    });
  }
  const mergedCumulativeClosure = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeClosure !== null)?.cumulativeClosure ?? null
    : null;
  if (config.claimedMergedCumulativeClosure !== undefined
    && config.claimedMergedCumulativeClosure !== null) {
    if (mergedCumulativeClosure === null
      || Math.abs(config.claimedMergedCumulativeClosure - mergedCumulativeClosure) > EPS) {
      problems.push("claimed-merged-cumulative-closure-mismatch");
    }
  }

  const ranking: LicenseClosureCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeClosure: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.closureReasonClass !== base.closureReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeClosure === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeClosure: p.cumulativeClosure });
    }
    entries.sort((a, b) => b.cumulativeClosure - a.cumulativeClosure);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeClosure - e.cumulativeClosure) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeClosure))
        - Math.min(...entries.map((e) => e.cumulativeClosure));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.closureReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.closed, p.withdrawn, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeClosure, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseClosureCohortsPassed(
  cohorts: LicenseClosureCohort[],
  config: LicenseClosureCohortConfig = {},
): LicenseClosureCohortSummary {
  const summary = summarizeLicenseClosureCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-closure-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
