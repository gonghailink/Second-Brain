// 意义引擎许可康复队列片 · 新功能(liudi-new-s4w156-1225)
//
// 定版口径:
// - 本片只定许可康复队列 license-rehabilitation-cohort 口径模型,
//   不真收费、不真康复/复发处置、不真联系被许可方、不真追踪用户、
//   不碰 D1、不部署。金额/许可密钥原文不出现不计算,price=null。
//   默认关 fail-closed。
// - 与复权/撤销/停职队列分工:复权管撤销停职后权利恢复的观察
//   确认;撤销管许可被撤销本身;停职管效力暂停待调查;本片管
//   多批已进入康复程序(附条件整改/治疗/再培训后争取恢复完全
//   许可)的许可按康复年龄(第几个康复期)对齐的完成曲线——
//   逐期完成率(该期完成康复)、逐期复发率(康复中复发退出)、
//   累计完成率、首期完成率、何时累计完成过半、哪期完成最强、
//   末期仍在康复多少。复发单列分账不冒充完成;完成后再次复发
//   不冲抵毛完成曲线,也不冒充从未完成;康复期内附条件使用
//   不冒充无条件许可、也不冒充原处罚从未存在。延期治疗
//   treatmentExtended 单列:疗程被延长者仍在康复、不算完成
//   也不算复发,恒 treatmentExtended<=仍在康复,累计延期率
//   超上限注入才判定(防靠反复延期把康复拖成无限期还报完成,
//   延期不冲抵毛曲线)。
//   判定备齐≠已真康复/完成≠已收费≠已送达,不产生权益,康复
//   裁定与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与康复成因类
//   rehabilitationReasonClass 都相同才可比,异类/异成因逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与成因只作标签不带价格,康复长不写死由成因类
//   标签区分。
// - 逐期登记 atRisk(期初仍在康复)/completed(该期完成康复)/
//   relapsed(该期复发):恒 completed+relapsed<=atRisk;
//   首期 atRisk 不得超规模 size;其后 atRisk 不得超上期剩余(在险链,
//   已完成/已复发者不回流重复计数),超了逐期点名。累计完成+
//   累计复发不得超 size。逐期完成率=completed/atRisk、复发
//   率=relapsed/atRisk,atRisk 为零恒 null 不垫。声明逐期完成率
//   与重算对版,不对版逐期点名。
// - 累计完成率=累计 completed/size、累计复发率=累计
//   relapsed/size(首次完成事件口径,非连乘);仍在康复=末完整期
//   atRisk-completed-relapsed 如实报,不冒充完成也不冒充复发。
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
//   false。逐期完成率下限、末完整期累计完成率下限、累计复发率
//   与累计延期率上限配置注入,未注入恒 null 不垫判定,跌破/超限
//   逐期点名,不凑线。
// - 声明合并累计完成/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。
export interface LicenseRehabilitationCohortPeriod {
  period: number;
  atRisk: number;
  completed: number;
  relapsed: number;
  treatmentExtended?: number;
  complete: boolean;
  claimedCompletionRate?: number | null;
}

export interface LicenseRehabilitationCohort {
  cohortId: string;
  licenseKind: string;
  rehabilitationReasonClass: string;
  size: number;
  periods: LicenseRehabilitationCohortPeriod[];
}

export interface LicenseRehabilitationCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodCompletionRate?: number;
  minFinalCumulativeCompletion?: number;
  maxFinalCumulativeRelapsed?: number;
  maxFinalCumulativeTreatmentExtended?: number;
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

export interface LicenseRehabilitationCohortPeriodView {
  period: number;
  atRisk: number;
  completed: number;
  relapsed: number;
  treatmentExtended: number;
  stillInRehabilitation: number;
  complete: boolean;
  completionRate: number | null;
  relapsedRate: number | null;
  treatmentExtendedRate: number | null;
  cumulativeCompletion: number | null;
  cumulativeRelapsed: number | null;
  cumulativeTreatmentExtended: number | null;
}

export interface LicenseRehabilitationCohortView {
  cohortId: string;
  licenseKind: string;
  rehabilitationReasonClass: string;
  size: number;
  periods: LicenseRehabilitationCohortPeriodView[];
  completePeriods: number;
  firstCompletionRate: number | null;
  halfCompletionAge: number | null;
  halfCompletionCensored: boolean;
  strongestCompletionPeriod: number | null;
  strongestCompletionTies: number;
  finalCumulativeCompletion: number | null;
  finalCumulativeRelapsed: number | null;
  finalCumulativeTreatmentExtended: number | null;
  stillInRehabilitation: number | null;
}

export interface LicenseRehabilitationCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseRehabilitationCohortView[];
  merged: {
    period: number; atRisk: number; completed: number;
    relapsed: number; treatmentExtended: number; cohorts: number;
    completionRate: number | null; relapsedRate: number | null;
    treatmentExtendedRate: number | null;
    cumulativeCompletion: number | null;
    cumulativeRelapsed: number | null;
    cumulativeTreatmentExtended: number | null;
  }[];
  mergedCumulativeCompletion: number | null;
  ranking: { cohortId: string; cumulativeCompletion: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseRehabilitationCohorts(
  cohorts: LicenseRehabilitationCohort[],
  config: LicenseRehabilitationCohortConfig = {},
): LicenseRehabilitationCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.rehabilitationReasonClass) {
      throw new Error("cohortId/licenseKind/rehabilitationReasonClass required");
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

  const views: LicenseRehabilitationCohortView[] = cohorts.map((c) => {
    let cumCompleted = 0;
    let cumRelapsed = 0;
    let cumTreatmentExtended = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseRehabilitationCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["completed", p.completed], ["relapsed", p.relapsed]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.completed + p.relapsed > p.atRisk) {
        problems.push(`${c.cohortId}:rehabilitation-exits-exceed-at-risk@${idx}`);
      }
      const stillInRehabilitation = p.atRisk - p.completed - p.relapsed;
      const treatmentExtended = p.treatmentExtended ?? 0;
      if (!Number.isInteger(treatmentExtended) || treatmentExtended < 0) throw new Error(`bad treatmentExtended for ${c.cohortId}@${idx}`);
      if (treatmentExtended > stillInRehabilitation) problems.push(`${c.cohortId}:treatment-extended-exceed-still-in-rehabilitation@${idx}`);
      prevRemaining = stillInRehabilitation;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const completionRate = p.complete && p.atRisk > 0 ? p.completed / p.atRisk : null;
      const relapsedRate = p.complete && p.atRisk > 0 ? p.relapsed / p.atRisk : null;
      const treatmentExtendedRate = p.complete && p.atRisk > 0 ? treatmentExtended / p.atRisk : null;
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
      let cumulativeRelapsed: number | null = null;
      let cumulativeTreatmentExtended: number | null = null;
      if (p.complete) {
        cumCompleted += p.completed;
        cumRelapsed += p.relapsed;
        cumTreatmentExtended += treatmentExtended;
        if (cumCompleted + cumRelapsed > c.size) {
          problems.push(`${c.cohortId}:cumulative-rehabilitation-exits-exceed-size@${idx}`);
        }
        cumulativeCompletion = cumCompleted / c.size;
        cumulativeRelapsed = cumRelapsed / c.size;
        cumulativeTreatmentExtended = cumTreatmentExtended / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, completed: p.completed,
        relapsed: p.relapsed, treatmentExtended, stillInRehabilitation,
        complete: p.complete, completionRate, relapsedRate, treatmentExtendedRate,
        cumulativeCompletion, cumulativeRelapsed, cumulativeTreatmentExtended,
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
    const finalCumulativeRelapsed = lastComplete?.cumulativeRelapsed ?? null;
    const finalCumulativeTreatmentExtended = lastComplete?.cumulativeTreatmentExtended ?? null;
    const stillInRehabilitation = lastComplete ? lastComplete.stillInRehabilitation : null;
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
    if (config.maxFinalCumulativeRelapsed !== undefined && finalCumulativeRelapsed !== null
      && finalCumulativeRelapsed > config.maxFinalCumulativeRelapsed + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-rehabilitation-relapsed-above-ceiling`);
    }
    if (config.maxFinalCumulativeTreatmentExtended !== undefined && finalCumulativeTreatmentExtended !== null
      && finalCumulativeTreatmentExtended > config.maxFinalCumulativeTreatmentExtended + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-treatment-extended-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      rehabilitationReasonClass: c.rehabilitationReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstCompletionRate,
      halfCompletionAge, halfCompletionCensored: halfCompletionAge === null,
      strongestCompletionPeriod, strongestCompletionTies,
      finalCumulativeCompletion, finalCumulativeRelapsed, finalCumulativeTreatmentExtended, stillInRehabilitation,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.rehabilitationReasonClass === base.rehabilitationReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseRehabilitationCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, completed = 0, relapsed = 0, treatmentExtended = 0, count = 0;
    let cumCompletedTotal = 0, cumRelapsedTotal = 0, cumTreatmentExtendedTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; completed += p.completed;
        relapsed += p.relapsed; treatmentExtended += p.treatmentExtended; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumCompletedTotal += q.completed;
            cumRelapsedTotal += q.relapsed;
            cumTreatmentExtendedTotal += q.treatmentExtended;
          }
        }
      }
    }
    const completionRate = count > 0 && atRisk > 0 ? completed / atRisk : null;
    const relapsedRate = count > 0 && atRisk > 0 ? relapsed / atRisk : null;
    const treatmentExtendedRate = count > 0 && atRisk > 0 ? treatmentExtended / atRisk : null;
    const cumulativeCompletion = count > 0 && sizeTotal > 0 ? cumCompletedTotal / sizeTotal : null;
    const cumulativeRelapsed = count > 0 && sizeTotal > 0 ? cumRelapsedTotal / sizeTotal : null;
    const cumulativeTreatmentExtended = count > 0 && sizeTotal > 0 ? cumTreatmentExtendedTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, completed, relapsed, treatmentExtended, cohorts: count,
      completionRate, relapsedRate, treatmentExtendedRate, cumulativeCompletion, cumulativeRelapsed, cumulativeTreatmentExtended,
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

  const ranking: LicenseRehabilitationCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeCompletion: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.rehabilitationReasonClass !== base.rehabilitationReasonClass) {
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
    v.cohortId, v.licenseKind, v.rehabilitationReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.completed, p.relapsed, p.treatmentExtended, p.complete]),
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

export function assertLicenseRehabilitationCohortsPassed(
  cohorts: LicenseRehabilitationCohort[],
  config: LicenseRehabilitationCohortConfig = {},
): LicenseRehabilitationCohortSummary {
  const summary = summarizeLicenseRehabilitationCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-rehabilitation-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
