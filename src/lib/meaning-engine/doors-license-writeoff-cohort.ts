// 意义引擎许可核销队列片 · 新功能(liudi-new-s4w133-1225)
//
// 定版口径:
// - 本片只定许可核销队列 license-writeoff-cohort 口径模型,不真收费、
//   不真核销、不真追踪被许可方、不碰 D1、不部署。金额/许可密钥
//   原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可失效队列/宽限队列分工:失效队列管宽限走完未续的失效
//   曲线;宽限队列管进宽限后的治愈/失效;本片管多批已确认无法
//   恢复、进入待核销池的许可按核销年龄(第几个核销期)对齐的
//   核销/追回曲线——逐期核销率、逐期追回(核销前恢复/收回)率、
//   累计核销率、累计追回率、首期核销率、何时累计核销过半、
//   哪期核销最强、末期仍待核销多少。追回单列分账,不抹掉曾进
//   待核销池的事实;核销后新购/召回不进本曲线。
//   判定备齐≠已真核销≠已收费≠已送达,不产生权益、不消灭债权
//   事实本身,核销审批与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与核销成因类
//   writeoffReasonClass 都相同才可比,异类/异成因逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与成因只作标签不带价格,核销门槛不写死由成因
//   类标签区分。
// - 逐期登记 atRisk(期初仍待核销)/writtenOff(该期核销)/
//   recovered(该期核销前追回):恒 writtenOff+recovered<=atRisk;
//   首期 atRisk 不得超规模 size(进待核销池总数);其后 atRisk
//   不得超上期 atRisk-writtenOff-recovered(在险链,已核销/已
//   追回者不回流重复计数),超了逐期点名。累计
//   writtenOff+recovered 不得超 size。逐期核销率=
//   writtenOff/atRisk、追回率=recovered/atRisk,atRisk 为零恒
//   null 不垫。声明逐期核销率与重算对版,不对版逐期点名。
// - 累计核销率=累计 writtenOff/size、累计追回率=累计
//   recovered/size(首次进待核销池事件口径,非连乘);仍待核销=
//   末完整期 atRisk-writtenOff-recovered 如实报,不冒充核销也
//   不冒充追回。censored 期率与累计恒 null。完整期前缀:period
//   从 0 连续不跳期,一旦某期未走完(censored,核销期未关),
//   其后不得再报 complete。
// - 首期核销率=第 0 期核销率单列;过半年龄=首个完整期累计核销
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强
//   核销期=完整期核销率最大者,并列取最早并点名并列数;无完整
//   期或核销率全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列 atRisk/writtenOff/
//   recovered 合计再算率,不简单平均;合并累计核销/追回率=截至
//   该年龄完整队列累计合计/该年龄参与队列规模合计;该年龄无
//   完整队列或 atRisk 合计为零合并逐期率恒 null,参与队列数与
//   合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   双对齐的队列,未完整/异类/异成因逐件点名排除;累计核销率
//   低者靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期核销率上限与末完整期累计核销率上限配置注入,未
//   注入恒 null 不垫判定,超限逐期点名,不四舍五入凑线。
// - 声明合并累计核销/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。

export interface LicenseWriteoffCohortPeriod {
  period: number;
  atRisk: number;
  writtenOff: number;
  recovered: number;
  complete: boolean;
  claimedWriteoffRate?: number | null;
}

export interface LicenseWriteoffCohort {
  cohortId: string;
  licenseKind: string;
  writeoffReasonClass: string;
  size: number;
  periods: LicenseWriteoffCohortPeriod[];
}

export interface LicenseWriteoffCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodWriteoffRate?: number;
  maxFinalCumulativeWriteoff?: number;
  compareAge?: number;
  claimedMergedCumulativeWriteoff?: number | null;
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

export interface LicenseWriteoffCohortPeriodView {
  period: number;
  atRisk: number;
  writtenOff: number;
  recovered: number;
  stillPending: number;
  complete: boolean;
  writeoffRate: number | null;
  recoveryRate: number | null;
  cumulativeWriteoff: number | null;
  cumulativeRecovery: number | null;
}

export interface LicenseWriteoffCohortView {
  cohortId: string;
  licenseKind: string;
  writeoffReasonClass: string;
  size: number;
  periods: LicenseWriteoffCohortPeriodView[];
  completePeriods: number;
  firstWriteoffRate: number | null;
  halfWriteoffAge: number | null;
  halfWriteoffCensored: boolean;
  strongestWriteoffPeriod: number | null;
  strongestWriteoffTies: number;
  finalCumulativeWriteoff: number | null;
  finalCumulativeRecovery: number | null;
  stillPending: number | null;
}

export interface LicenseWriteoffCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseWriteoffCohortView[];
  merged: {
    period: number; atRisk: number; writtenOff: number; recovered: number;
    cohorts: number; writeoffRate: number | null; recoveryRate: number | null;
    cumulativeWriteoff: number | null; cumulativeRecovery: number | null;
  }[];
  mergedCumulativeWriteoff: number | null;
  ranking: { cohortId: string; cumulativeWriteoff: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseWriteoffCohorts(
  cohorts: LicenseWriteoffCohort[],
  config: LicenseWriteoffCohortConfig = {},
): LicenseWriteoffCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.writeoffReasonClass) {
      throw new Error("cohortId/licenseKind/writeoffReasonClass required");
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

  const views: LicenseWriteoffCohortView[] = cohorts.map((c) => {
    let cumWrittenOff = 0;
    let cumRecovered = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseWriteoffCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["writtenOff", p.writtenOff], ["recovered", p.recovered]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.writtenOff + p.recovered > p.atRisk) {
        problems.push(`${c.cohortId}:exits-exceed-at-risk@${idx}`);
      }
      const stillPending = p.atRisk - p.writtenOff - p.recovered;
      prevRemaining = stillPending;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const writeoffRate = p.complete && p.atRisk > 0 ? p.writtenOff / p.atRisk : null;
      const recoveryRate = p.complete && p.atRisk > 0 ? p.recovered / p.atRisk : null;
      if (p.claimedWriteoffRate !== undefined && p.claimedWriteoffRate !== null) {
        if (writeoffRate === null || Math.abs(p.claimedWriteoffRate - writeoffRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-writeoff-rate-mismatch@${idx}`);
        }
      }
      if (config.maxPeriodWriteoffRate !== undefined && writeoffRate !== null
        && writeoffRate > config.maxPeriodWriteoffRate + EPS) {
        problems.push(`${c.cohortId}:period-writeoff-rate-above-cap@${idx}`);
      }
      let cumulativeWriteoff: number | null = null;
      let cumulativeRecovery: number | null = null;
      if (p.complete) {
        cumWrittenOff += p.writtenOff;
        cumRecovered += p.recovered;
        if (cumWrittenOff + cumRecovered > c.size) {
          problems.push(`${c.cohortId}:cumulative-exits-exceed-size@${idx}`);
        }
        cumulativeWriteoff = cumWrittenOff / c.size;
        cumulativeRecovery = cumRecovered / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, writtenOff: p.writtenOff,
        recovered: p.recovered, stillPending, complete: p.complete,
        writeoffRate, recoveryRate, cumulativeWriteoff, cumulativeRecovery,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstWriteoffRate = periods[0]?.writeoffRate ?? null;
    let halfWriteoffAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeWriteoff !== null && p.cumulativeWriteoff >= 0.5 - EPS) { halfWriteoffAge = p.period; break; }
    }
    let strongestWriteoffPeriod: number | null = null;
    let strongestWriteoffTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.writeoffRate === null) continue;
      if (p.writeoffRate > strongestRate + EPS) { strongestRate = p.writeoffRate; strongestWriteoffPeriod = p.period; strongestWriteoffTies = 1; }
      else if (Math.abs(p.writeoffRate - strongestRate) <= EPS) strongestWriteoffTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeWriteoff = lastComplete?.cumulativeWriteoff ?? null;
    const finalCumulativeRecovery = lastComplete?.cumulativeRecovery ?? null;
    const stillPending = lastComplete ? lastComplete.stillPending : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.maxFinalCumulativeWriteoff !== undefined && finalCumulativeWriteoff !== null
      && finalCumulativeWriteoff > config.maxFinalCumulativeWriteoff + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-writeoff-above-cap`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      writeoffReasonClass: c.writeoffReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstWriteoffRate,
      halfWriteoffAge, halfWriteoffCensored: halfWriteoffAge === null,
      strongestWriteoffPeriod, strongestWriteoffTies,
      finalCumulativeWriteoff, finalCumulativeRecovery, stillPending,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.writeoffReasonClass === base.writeoffReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseWriteoffCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, writtenOff = 0, recovered = 0, count = 0;
    let cumWrittenOffTotal = 0, cumRecoveredTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; writtenOff += p.writtenOff; recovered += p.recovered; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) { cumWrittenOffTotal += q.writtenOff; cumRecoveredTotal += q.recovered; }
        }
      }
    }
    const writeoffRate = count > 0 && atRisk > 0 ? writtenOff / atRisk : null;
    const recoveryRate = count > 0 && atRisk > 0 ? recovered / atRisk : null;
    const cumulativeWriteoff = count > 0 && sizeTotal > 0 ? cumWrittenOffTotal / sizeTotal : null;
    const cumulativeRecovery = count > 0 && sizeTotal > 0 ? cumRecoveredTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, writtenOff, recovered, cohorts: count,
      writeoffRate, recoveryRate, cumulativeWriteoff, cumulativeRecovery,
    });
  }
  const mergedCumulativeWriteoff = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeWriteoff !== null)?.cumulativeWriteoff ?? null
    : null;
  if (config.claimedMergedCumulativeWriteoff !== undefined
    && config.claimedMergedCumulativeWriteoff !== null) {
    if (mergedCumulativeWriteoff === null
      || Math.abs(config.claimedMergedCumulativeWriteoff - mergedCumulativeWriteoff) > EPS) {
      problems.push("claimed-merged-cumulative-writeoff-mismatch");
    }
  }

  const ranking: LicenseWriteoffCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeWriteoff: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.writeoffReasonClass !== base.writeoffReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeWriteoff === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeWriteoff: p.cumulativeWriteoff });
    }
    entries.sort((a, b) => a.cumulativeWriteoff - b.cumulativeWriteoff);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeWriteoff - e.cumulativeWriteoff) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeWriteoff))
        - Math.min(...entries.map((e) => e.cumulativeWriteoff));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.writeoffReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.writtenOff, p.recovered, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeWriteoff, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseWriteoffCohortsPassed(
  cohorts: LicenseWriteoffCohort[],
  config: LicenseWriteoffCohortConfig = {},
): LicenseWriteoffCohortSummary {
  const summary = summarizeLicenseWriteoffCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-writeoff-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
