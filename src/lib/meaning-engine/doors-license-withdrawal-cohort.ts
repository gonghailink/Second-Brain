// 意义引擎许可撤回队列片 · 新功能(liudi-new-s4w140-1225)
//
// 定版口径:
// - 本片只定许可撤回队列 license-withdrawal-cohort 口径模型,不真收费、
//   不真撤回处置、不真联系被许可方、不真追踪用户、不碰 D1、不部署。
//   金额/许可密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可关闭队列/重开队列分工:关闭队列管进关闭流程后的关闭/撤回申请曲线;
//   重开队列管已解决许可的重开曲线;本片管多批已进
//   撤回流程许可按撤回年龄(第几个观察期)对齐的撤回曲线——逐期撤回
//   率、逐期保留率、累计撤回率、首期撤回率、何时累计撤回过半、哪期
//   撤回最强、末期仍未撤回多少。保留许可(撤回申请被撤回/不予撤回)单列分账不冒充撤回;撤回
//   后重开不冲抵毛撤回曲线,也不冒充从未撤回;撤回后新购/续期不进本
//   曲线。判定备齐≠已真撤回≠已收费≠已送达,不产生权益、不消灭争议
//   事实本身,撤回处置与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与撤回成因类
//   withdrawalReasonClass 都相同才可比,异类/异成因逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与成因只作标签不带价格,观察窗长不写死由成因
//   类标签区分。
// - 逐期登记 atRisk(期初仍在撤回流程中)/withdrawn(该期撤回)/
//   retained(该期保留许可(撤回申请被撤回/不予撤回)):恒 withdrawn+retained<=atRisk;
//   首期 atRisk 不得超规模 size(进撤回流程总数);其后 atRisk
//   不得超上期 atRisk-withdrawn-retained(在险链,已撤回/已保留者
//   不回流重复计数),超了逐期点名。累计撤回+累计保留不得超
//   size。逐期撤回率=withdrawn/atRisk、保留率=retained/atRisk,
//   atRisk 为零恒 null 不垫。声明逐期撤回率与重算对版,不对版
//   逐期点名。
// - 累计撤回率=累计 withdrawn/size、累计保留率=累计 retained/size
//   (首次撤回事件口径,非连乘);仍未撤回=末完整期
//   atRisk-withdrawn-retained 如实报,不冒充撤回也不冒充保留。
//   censored 期率与累计恒 null。完整期前缀:period 从 0 连续不
//   跳期,一旦某期未走完(censored,观察期未关),其后不得再报
//   complete。
// - 首期撤回率=第 0 期撤回率单列;过半年龄=首个完整期累计撤回
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强
//   撤回期=完整期撤回率最大者,并列取最早并点名并列数;无完整
//   期或撤回率全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列 atRisk/withdrawn/retained
//   合计再算率,不简单平均;合并累计撤回与累计保留率=截至该年龄
//   完整队列累计合计/该年龄参与队列规模合计;该年龄无完整队列或
//   atRisk 合计为零合并逐期率恒 null,参与队列数与合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   双对齐的队列,未完整/异类/异成因逐件点名排除;累计撤回率
//   高者靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期撤回率下限、末完整期累计撤回率下限与累计保留率
//   上限配置注入,未注入恒 null 不垫判定,跌破/超限逐期点名,
//   不凑线。
// - 声明合并累计撤回/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。

export interface LicenseWithdrawalCohortPeriod {
  period: number;
  atRisk: number;
  withdrawn: number;
  retained: number;
  complete: boolean;
  claimedWithdrawalRate?: number | null;
}

export interface LicenseWithdrawalCohort {
  cohortId: string;
  licenseKind: string;
  withdrawalReasonClass: string;
  size: number;
  periods: LicenseWithdrawalCohortPeriod[];
}

export interface LicenseWithdrawalCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodWithdrawalRate?: number;
  minFinalCumulativeWithdrawal?: number;
  maxFinalCumulativeRetained?: number;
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

export interface LicenseWithdrawalCohortPeriodView {
  period: number;
  atRisk: number;
  withdrawn: number;
  retained: number;
  stillPending: number;
  complete: boolean;
  withdrawalRate: number | null;
  retainedRate: number | null;
  cumulativeWithdrawal: number | null;
  cumulativeRetained: number | null;
}

export interface LicenseWithdrawalCohortView {
  cohortId: string;
  licenseKind: string;
  withdrawalReasonClass: string;
  size: number;
  periods: LicenseWithdrawalCohortPeriodView[];
  completePeriods: number;
  firstWithdrawalRate: number | null;
  halfWithdrawalAge: number | null;
  halfWithdrawalCensored: boolean;
  strongestWithdrawalPeriod: number | null;
  strongestWithdrawalTies: number;
  finalCumulativeWithdrawal: number | null;
  finalCumulativeRetained: number | null;
  stillPending: number | null;
}

export interface LicenseWithdrawalCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseWithdrawalCohortView[];
  merged: {
    period: number; atRisk: number; withdrawn: number;
    retained: number; cohorts: number;
    withdrawalRate: number | null; retainedRate: number | null;
    cumulativeWithdrawal: number | null;
    cumulativeRetained: number | null;
  }[];
  mergedCumulativeWithdrawal: number | null;
  ranking: { cohortId: string; cumulativeWithdrawal: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseWithdrawalCohorts(
  cohorts: LicenseWithdrawalCohort[],
  config: LicenseWithdrawalCohortConfig = {},
): LicenseWithdrawalCohortSummary {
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
  }
  if (cohorts.length === 0) problems.push("empty-batch");

  const views: LicenseWithdrawalCohortView[] = cohorts.map((c) => {
    let cumWithdrawn = 0;
    let cumRetained = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseWithdrawalCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["withdrawn", p.withdrawn], ["retained", p.retained]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.withdrawn + p.retained > p.atRisk) {
        problems.push(`${c.cohortId}:exits-exceed-at-risk@${idx}`);
      }
      const stillPending = p.atRisk - p.withdrawn - p.retained;
      prevRemaining = stillPending;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const withdrawalRate = p.complete && p.atRisk > 0 ? p.withdrawn / p.atRisk : null;
      const retainedRate = p.complete && p.atRisk > 0 ? p.retained / p.atRisk : null;
      if (p.claimedWithdrawalRate !== undefined && p.claimedWithdrawalRate !== null) {
        if (withdrawalRate === null || Math.abs(p.claimedWithdrawalRate - withdrawalRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-withdrawal-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodWithdrawalRate !== undefined && withdrawalRate !== null
        && withdrawalRate < config.minPeriodWithdrawalRate - EPS) {
        problems.push(`${c.cohortId}:period-withdrawal-rate-below-floor@${idx}`);
      }
      let cumulativeWithdrawal: number | null = null;
      let cumulativeRetained: number | null = null;
      if (p.complete) {
        cumWithdrawn += p.withdrawn;
        cumRetained += p.retained;
        if (cumWithdrawn + cumRetained > c.size) {
          problems.push(`${c.cohortId}:cumulative-exits-exceed-size@${idx}`);
        }
        cumulativeWithdrawal = cumWithdrawn / c.size;
        cumulativeRetained = cumRetained / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, withdrawn: p.withdrawn,
        retained: p.retained, stillPending,
        complete: p.complete, withdrawalRate, retainedRate,
        cumulativeWithdrawal, cumulativeRetained,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstWithdrawalRate = periods[0]?.withdrawalRate ?? null;
    let halfWithdrawalAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeWithdrawal !== null && p.cumulativeWithdrawal >= 0.5 - EPS) { halfWithdrawalAge = p.period; break; }
    }
    let strongestWithdrawalPeriod: number | null = null;
    let strongestWithdrawalTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.withdrawalRate === null) continue;
      if (p.withdrawalRate > strongestRate + EPS) { strongestRate = p.withdrawalRate; strongestWithdrawalPeriod = p.period; strongestWithdrawalTies = 1; }
      else if (Math.abs(p.withdrawalRate - strongestRate) <= EPS) strongestWithdrawalTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeWithdrawal = lastComplete?.cumulativeWithdrawal ?? null;
    const finalCumulativeRetained = lastComplete?.cumulativeRetained ?? null;
    const stillPending = lastComplete ? lastComplete.stillPending : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeWithdrawal !== undefined && finalCumulativeWithdrawal !== null
      && finalCumulativeWithdrawal < config.minFinalCumulativeWithdrawal - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-withdrawal-below-floor`);
    }
    if (config.maxFinalCumulativeRetained !== undefined && finalCumulativeRetained !== null
      && finalCumulativeRetained > config.maxFinalCumulativeRetained + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-retained-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      withdrawalReasonClass: c.withdrawalReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstWithdrawalRate,
      halfWithdrawalAge, halfWithdrawalCensored: halfWithdrawalAge === null,
      strongestWithdrawalPeriod, strongestWithdrawalTies,
      finalCumulativeWithdrawal, finalCumulativeRetained, stillPending,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.withdrawalReasonClass === base.withdrawalReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseWithdrawalCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, withdrawn = 0, retained = 0, count = 0;
    let cumWithdrawnTotal = 0, cumRetainedTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; withdrawn += p.withdrawn;
        retained += p.retained; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumWithdrawnTotal += q.withdrawn;
            cumRetainedTotal += q.retained;
          }
        }
      }
    }
    const withdrawalRate = count > 0 && atRisk > 0 ? withdrawn / atRisk : null;
    const retainedRate = count > 0 && atRisk > 0 ? retained / atRisk : null;
    const cumulativeWithdrawal = count > 0 && sizeTotal > 0 ? cumWithdrawnTotal / sizeTotal : null;
    const cumulativeRetained = count > 0 && sizeTotal > 0 ? cumRetainedTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, withdrawn, retained, cohorts: count,
      withdrawalRate, retainedRate, cumulativeWithdrawal, cumulativeRetained,
    });
  }
  const mergedCumulativeWithdrawal = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeWithdrawal !== null)?.cumulativeWithdrawal ?? null
    : null;
  if (config.claimedMergedCumulativeWithdrawal !== undefined
    && config.claimedMergedCumulativeWithdrawal !== null) {
    if (mergedCumulativeWithdrawal === null
      || Math.abs(config.claimedMergedCumulativeWithdrawal - mergedCumulativeWithdrawal) > EPS) {
      problems.push("claimed-merged-cumulative-withdrawal-mismatch");
    }
  }

  const ranking: LicenseWithdrawalCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeWithdrawal: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.withdrawalReasonClass !== base.withdrawalReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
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
    v.cohortId, v.licenseKind, v.withdrawalReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.withdrawn, p.retained, p.complete]),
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

export function assertLicenseWithdrawalCohortsPassed(
  cohorts: LicenseWithdrawalCohort[],
  config: LicenseWithdrawalCohortConfig = {},
): LicenseWithdrawalCohortSummary {
  const summary = summarizeLicenseWithdrawalCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-withdrawal-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
