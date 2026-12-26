// 意义引擎许可减刑队列片 · 新功能(liudi-new-s4w146-1225)
//
// 定版口径:
// - 本片只定许可减刑队列 license-commutation-cohort 口径模型,不真收费、
//   不真减刑/恢复原罚处置、不真联系被许可方、不真追踪用户、不碰 D1、
//   不部署。金额/许可密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可假释/留用/留驻队列分工:假释管暂停后附条件提前恢复的期满
//   解除;留用管附条件继续使用后转正;留驻管失效暂停后解除;本片管
//   多批已获减刑(原处罚期/限制期被缩短)的许可按减刑年龄(第几个
//   减刑后观察期)对齐的期满完成曲线——逐期期满完成率、逐期恢复
//   原罚率、累计完成率、首期完成率、何时累计完成过半、哪期完成
//   最强、末期仍在减刑后限制期多少。恢复原罚单列分账不冒充期满
//   完成;期满后再次受罚不冲抵毛完成曲线,也不冒充从未完成;未获
//   减刑许可不进本队列分母,减刑不冒充无条件许可、也不冒充原罚
//   从未存在。再次减刑 furtherReduced 单列:再次减刑者仍在限制期、
//   不算完成也不算恢复原罚,恒 furtherReduced<=仍在限制期,累计
//   再次减刑率超上限注入才判定(防反复减刑把限制期减没了还报完成)。
//   判定备齐≠已真减刑/完成≠已收费≠已送达,不产生权益,减刑裁定与
//   会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与减刑成因类
//   commutationReasonClass 都相同才可比,异类/异成因逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与成因只作标签不带价格,原罚长/减幅不写死由成因
//   类标签区分。
// - 逐期登记 atRisk(期初仍在减刑后限制期)/completed(该期期满完成)/
//   reinstated(该期恢复原罚):恒 completed+reinstated<=atRisk;
//   首期 atRisk 不得超规模 size;其后 atRisk 不得超上期剩余(在险链,
//   已完成/已恢复原罚者不回流重复计数),超了逐期点名。累计完成+
//   累计恢复原罚不得超 size。逐期完成率=completed/atRisk、恢复
//   原罚率=reinstated/atRisk,atRisk 为零恒 null 不垫。声明逐期完成率
//   与重算对版,不对版逐期点名。
// - 累计完成率=累计 completed/size、累计恢复原罚率=累计
//   reinstated/size(首次完成事件口径,非连乘);仍在限制期=末完整期
//   atRisk-completed-reinstated 如实报,不冒充完成也不冒充恢复原罚。
//   censored 期率与累计恒 null。完整期前缀:period 从 0 连续不跳期,
//   一旦某期未走完(censored),其后不得再报 complete。
// - 首期完成率=第 0 期完成率单列;过半年龄=首个完整期累计完成率
//   >=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强完成期=
//   完整期完成率最大者,并列取最早并点名并列数;无完整期或完成率
//   全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列合计再算率,不简单平均;合并
//   累计率=截至该年龄完整队列累计合计/该年龄参与队列规模合计;该
//   年龄无完整队列或 atRisk 合计为零合并逐期率恒 null。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且双
//   对齐的队列,未完整/异类/异成因逐件点名排除;累计完成率高者靠
//   前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期完成率下限、末完整期累计完成率下限、累计恢复原罚率
//   与累计再次减刑率上限配置注入,未注入恒 null 不垫判定,跌破/超限
//   逐期点名,不凑线。
// - 声明合并累计完成/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。
export interface LicenseCommutationCohortPeriod {
  period: number;
  atRisk: number;
  completed: number;
  reinstated: number;
  furtherReduced?: number;
  complete: boolean;
  claimedCompletionRate?: number | null;
}

export interface LicenseCommutationCohort {
  cohortId: string;
  licenseKind: string;
  commutationReasonClass: string;
  size: number;
  periods: LicenseCommutationCohortPeriod[];
}

export interface LicenseCommutationCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodCompletionRate?: number;
  minFinalCumulativeCompletion?: number;
  maxFinalCumulativeReinstated?: number;
  maxFinalCumulativeFurtherReduction?: number;
  compareAge?: number;
  claimedMergedCumulativeCompletion?: number | null;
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

export interface LicenseCommutationCohortPeriodView {
  period: number;
  atRisk: number;
  completed: number;
  reinstated: number;
  furtherReduced: number;
  stillUnderReducedSanction: number;
  complete: boolean;
  completionRate: number | null;
  reinstatedRate: number | null;
  furtherReductionRate: number | null;
  cumulativeCompletion: number | null;
  cumulativeReinstated: number | null;
  cumulativeFurtherReduction: number | null;
}

export interface LicenseCommutationCohortView {
  cohortId: string;
  licenseKind: string;
  commutationReasonClass: string;
  size: number;
  periods: LicenseCommutationCohortPeriodView[];
  completePeriods: number;
  firstCompletionRate: number | null;
  halfCompletionAge: number | null;
  halfCompletionCensored: boolean;
  strongestCompletionPeriod: number | null;
  strongestCompletionTies: number;
  finalCumulativeCompletion: number | null;
  finalCumulativeReinstated: number | null;
  finalCumulativeFurtherReduction: number | null;
  stillUnderReducedSanction: number | null;
}

export interface LicenseCommutationCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseCommutationCohortView[];
  merged: {
    period: number; atRisk: number; completed: number;
    reinstated: number; furtherReduced: number; cohorts: number;
    completionRate: number | null; reinstatedRate: number | null;
    furtherReductionRate: number | null;
    cumulativeCompletion: number | null;
    cumulativeReinstated: number | null;
    cumulativeFurtherReduction: number | null;
  }[];
  mergedCumulativeCompletion: number | null;
  ranking: { cohortId: string; cumulativeCompletion: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseCommutationCohorts(
  cohorts: LicenseCommutationCohort[],
  config: LicenseCommutationCohortConfig = {},
): LicenseCommutationCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.commutationReasonClass) {
      throw new Error("cohortId/licenseKind/commutationReasonClass required");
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

  const views: LicenseCommutationCohortView[] = cohorts.map((c) => {
    let cumCompletiond = 0;
    let cumReinstated = 0;
    let cumFurtherReductions = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseCommutationCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["completed", p.completed], ["reinstated", p.reinstated]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.completed + p.reinstated > p.atRisk) {
        problems.push(`${c.cohortId}:commutation-exits-exceed-at-risk@${idx}`);
      }
      const stillUnderReducedSanction = p.atRisk - p.completed - p.reinstated;
      const furtherReduced = p.furtherReduced ?? 0;
      if (!Number.isInteger(furtherReduced) || furtherReduced < 0) throw new Error(`bad furtherReduced for ${c.cohortId}@${idx}`);
      if (furtherReduced > stillUnderReducedSanction) problems.push(`${c.cohortId}:further-reduced-exceeds-still-under-reduced-sanction@${idx}`);
      prevRemaining = stillUnderReducedSanction;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const completionRate = p.complete && p.atRisk > 0 ? p.completed / p.atRisk : null;
      const reinstatedRate = p.complete && p.atRisk > 0 ? p.reinstated / p.atRisk : null;
      const furtherReductionRate = p.complete && p.atRisk > 0 ? furtherReduced / p.atRisk : null;
      if (p.claimedCompletionRate !== undefined && p.claimedCompletionRate !== null) {
        if (completionRate === null || Math.abs(p.claimedCompletionRate - completionRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-completion-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodCompletionRate !== undefined && completionRate !== null
        && completionRate < config.minPeriodCompletionRate - EPS) {
        problems.push(`${c.cohortId}:period-completion-rate-below-floor@${idx}`);
      }
      let cumulativeCompletion: number | null = null;
      let cumulativeReinstated: number | null = null;
      let cumulativeFurtherReduction: number | null = null;
      if (p.complete) {
        cumCompletiond += p.completed;
        cumReinstated += p.reinstated;
        cumFurtherReductions += furtherReduced;
        if (cumCompletiond + cumReinstated > c.size) {
          problems.push(`${c.cohortId}:cumulative-commutation-exits-exceed-size@${idx}`);
        }
        cumulativeCompletion = cumCompletiond / c.size;
        cumulativeReinstated = cumReinstated / c.size;
        cumulativeFurtherReduction = cumFurtherReductions / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, completed: p.completed,
        reinstated: p.reinstated, furtherReduced, stillUnderReducedSanction,
        complete: p.complete, completionRate, reinstatedRate, furtherReductionRate,
        cumulativeCompletion, cumulativeReinstated, cumulativeFurtherReduction,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstCompletionRate = periods[0]?.completionRate ?? null;
    let halfCompletionAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeCompletion !== null && p.cumulativeCompletion >= 0.5 - EPS) { halfCompletionAge = p.period; break; }
    }
    let strongestCompletionPeriod: number | null = null;
    let strongestCompletionTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.completionRate === null) continue;
      if (p.completionRate > strongestRate + EPS) { strongestRate = p.completionRate; strongestCompletionPeriod = p.period; strongestCompletionTies = 1; }
      else if (Math.abs(p.completionRate - strongestRate) <= EPS) strongestCompletionTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeCompletion = lastComplete?.cumulativeCompletion ?? null;
    const finalCumulativeReinstated = lastComplete?.cumulativeReinstated ?? null;
    const finalCumulativeFurtherReduction = lastComplete?.cumulativeFurtherReduction ?? null;
    const stillUnderReducedSanction = lastComplete ? lastComplete.stillUnderReducedSanction : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeCompletion !== undefined && finalCumulativeCompletion !== null
      && finalCumulativeCompletion < config.minFinalCumulativeCompletion - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-completion-below-floor`);
    }
    if (config.maxFinalCumulativeReinstated !== undefined && finalCumulativeReinstated !== null
      && finalCumulativeReinstated > config.maxFinalCumulativeReinstated + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-commutation-reinstated-above-ceiling`);
    }
    if (config.maxFinalCumulativeFurtherReduction !== undefined && finalCumulativeFurtherReduction !== null
      && finalCumulativeFurtherReduction > config.maxFinalCumulativeFurtherReduction + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-further-reduction-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      commutationReasonClass: c.commutationReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstCompletionRate,
      halfCompletionAge, halfCompletionCensored: halfCompletionAge === null,
      strongestCompletionPeriod, strongestCompletionTies,
      finalCumulativeCompletion, finalCumulativeReinstated, finalCumulativeFurtherReduction, stillUnderReducedSanction,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.commutationReasonClass === base.commutationReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseCommutationCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, completed = 0, reinstated = 0, furtherReduced = 0, count = 0;
    let cumCompletiondTotal = 0, cumReinstatedTotal = 0, cumFurtherReductionsTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; completed += p.completed;
        reinstated += p.reinstated; furtherReduced += p.furtherReduced; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumCompletiondTotal += q.completed;
            cumReinstatedTotal += q.reinstated;
            cumFurtherReductionsTotal += q.furtherReduced;
          }
        }
      }
    }
    const completionRate = count > 0 && atRisk > 0 ? completed / atRisk : null;
    const reinstatedRate = count > 0 && atRisk > 0 ? reinstated / atRisk : null;
    const furtherReductionRate = count > 0 && atRisk > 0 ? furtherReduced / atRisk : null;
    const cumulativeCompletion = count > 0 && sizeTotal > 0 ? cumCompletiondTotal / sizeTotal : null;
    const cumulativeReinstated = count > 0 && sizeTotal > 0 ? cumReinstatedTotal / sizeTotal : null;
    const cumulativeFurtherReduction = count > 0 && sizeTotal > 0 ? cumFurtherReductionsTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, completed, reinstated, furtherReduced, cohorts: count,
      completionRate, reinstatedRate, furtherReductionRate, cumulativeCompletion, cumulativeReinstated, cumulativeFurtherReduction,
    });
  }
  const mergedCumulativeCompletion = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeCompletion !== null)?.cumulativeCompletion ?? null
    : null;
  if (config.claimedMergedCumulativeCompletion !== undefined
    && config.claimedMergedCumulativeCompletion !== null) {
    if (mergedCumulativeCompletion === null
      || Math.abs(config.claimedMergedCumulativeCompletion - mergedCumulativeCompletion) > EPS) {
      problems.push("claimed-merged-cumulative-completion-mismatch");
    }
  }

  const ranking: LicenseCommutationCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeCompletion: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.commutationReasonClass !== base.commutationReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeCompletion === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeCompletion: p.cumulativeCompletion });
    }
    entries.sort((a, b) => b.cumulativeCompletion - a.cumulativeCompletion);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeCompletion - e.cumulativeCompletion) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeCompletion))
        - Math.min(...entries.map((e) => e.cumulativeCompletion));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.commutationReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.completed, p.reinstated, p.furtherReduced, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeCompletion, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseCommutationCohortsPassed(
  cohorts: LicenseCommutationCohort[],
  config: LicenseCommutationCohortConfig = {},
): LicenseCommutationCohortSummary {
  const summary = summarizeLicenseCommutationCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-commutation-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
