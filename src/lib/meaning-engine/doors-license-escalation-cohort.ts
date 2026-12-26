// 意义引擎许可升级队列片 · 新功能(liudi-new-s4w136-1225)
//
// 定版口径:
// - 本片只定许可升级队列 license-escalation-cohort 口径模型,不真收费、
//   不真升级处置、不真联系欠费方、不真追踪被许可方、不碰 D1、不部署。金额/
//   许可密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可催收队列/追回队列分工:催收队列管进催收流程后的催回/升级曲线;
//   追回队列管进追回池后的追回/放弃曲线;本片管多批已升级许可
//   按升级年龄(第几个升级期)对齐的解决/终局曲线——逐期解决率、
//   逐期终局率(转法务/转核销池)、累计解决率、累计终局率、首期
//   解决率、何时累计解决过半、哪期解决最强、末期仍在升级处置多少。
//   终局单列分账不抹升级事实,解决后新购/续期不进本曲线。判定
//   备齐≠已真升级处置≠已收费≠已送达,不产生权益、不消灭债权事实
//   本身,升级动作与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与升级成因类
//   escalationReasonClass 都相同才可比,异类/异成因逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与成因只作标签不带价格,升级门槛不写死由成因
//   类标签区分。
// - 逐期登记 atRisk(期初仍在升级处置)/resolved(该期升级后解决)/
//   terminal(该期终局处置):恒 resolved+terminal<=atRisk;首期
//   atRisk 不得超规模 size(进升级池总数);其后 atRisk 不得超
//   上期 atRisk-resolved-terminal(在险链,已解决/已终局者不
//   回流重复计数),超了逐期点名。累计 resolved+terminal 不得
//   超 size。逐期解决率=resolved/atRisk、终局处置率=terminal/
//   atRisk,atRisk 为零恒 null 不垫。声明逐期解决率与重算对版,
//   不对版逐期点名。
// - 累计解决率=累计 resolved/size、累计终局处置率=累计 terminal/
//   size(首次进升级池事件口径,非连乘);仍在升级处置=末完整期
//   atRisk-resolved-terminal 如实报,不冒充升级处置也不冒充终局处置。
//   censored 期率与累计恒 null。完整期前缀:period 从 0 连续不
//   跳期,一旦某期未走完(censored,升级期未关),其后不得再报
//   complete。
// - 首期解决率=第 0 期解决率单列;过半年龄=首个完整期累计解决
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强
//   解决期=完整期解决率最大者,并列取最早并点名并列数;无完整
//   期或解决率全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列 atRisk/resolved/
//   terminal 合计再算率,不简单平均;合并累计解决/终局率=截至
//   该年龄完整队列累计合计/该年龄参与队列规模合计;该年龄无
//   完整队列或 atRisk 合计为零合并逐期率恒 null,参与队列数与
//   合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   双对齐的队列,未完整/异类/异成因逐件点名排除;累计解决率
//   高者靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期解决率下限、末完整期累计解决率下限与累计终局率上限配置
//   注入,未注入恒 null 不垫判定,跌破/超限逐期点名,不凑线。
// - 声明合并累计解决/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。

export interface LicenseEscalationCohortPeriod {
  period: number;
  atRisk: number;
  resolved: number;
  terminal: number;
  complete: boolean;
  claimedResolutionRate?: number | null;
}

export interface LicenseEscalationCohort {
  cohortId: string;
  licenseKind: string;
  escalationReasonClass: string;
  size: number;
  periods: LicenseEscalationCohortPeriod[];
}

export interface LicenseEscalationCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodResolutionRate?: number;
  minFinalCumulativeResolution?: number;
  maxFinalCumulativeTerminal?: number;
  compareAge?: number;
  claimedMergedCumulativeResolution?: number | null;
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

export interface LicenseEscalationCohortPeriodView {
  period: number;
  atRisk: number;
  resolved: number;
  terminal: number;
  stillEscalated: number;
  complete: boolean;
  resolutionRate: number | null;
  terminalRate: number | null;
  cumulativeResolution: number | null;
  cumulativeTerminal: number | null;
}

export interface LicenseEscalationCohortView {
  cohortId: string;
  licenseKind: string;
  escalationReasonClass: string;
  size: number;
  periods: LicenseEscalationCohortPeriodView[];
  completePeriods: number;
  firstResolutionRate: number | null;
  halfResolutionAge: number | null;
  halfResolutionCensored: boolean;
  strongestResolutionPeriod: number | null;
  strongestResolutionTies: number;
  finalCumulativeResolution: number | null;
  finalCumulativeTerminal: number | null;
  stillEscalated: number | null;
}

export interface LicenseEscalationCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseEscalationCohortView[];
  merged: {
    period: number; atRisk: number; resolved: number; terminal: number;
    cohorts: number; resolutionRate: number | null; terminalRate: number | null;
    cumulativeResolution: number | null; cumulativeTerminal: number | null;
  }[];
  mergedCumulativeResolution: number | null;
  ranking: { cohortId: string; cumulativeResolution: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseEscalationCohorts(
  cohorts: LicenseEscalationCohort[],
  config: LicenseEscalationCohortConfig = {},
): LicenseEscalationCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.escalationReasonClass) {
      throw new Error("cohortId/licenseKind/escalationReasonClass required");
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

  const views: LicenseEscalationCohortView[] = cohorts.map((c) => {
    let cumCured = 0;
    let cumTerminal = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseEscalationCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["resolved", p.resolved], ["terminal", p.terminal]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.resolved + p.terminal > p.atRisk) {
        problems.push(`${c.cohortId}:exits-exceed-at-risk@${idx}`);
      }
      const stillEscalated = p.atRisk - p.resolved - p.terminal;
      prevRemaining = stillEscalated;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const resolutionRate = p.complete && p.atRisk > 0 ? p.resolved / p.atRisk : null;
      const terminalRate = p.complete && p.atRisk > 0 ? p.terminal / p.atRisk : null;
      if (p.claimedResolutionRate !== undefined && p.claimedResolutionRate !== null) {
        if (resolutionRate === null || Math.abs(p.claimedResolutionRate - resolutionRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-resolution-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodResolutionRate !== undefined && resolutionRate !== null
        && resolutionRate < config.minPeriodResolutionRate - EPS) {
        problems.push(`${c.cohortId}:period-resolution-rate-below-floor@${idx}`);
      }
      let cumulativeResolution: number | null = null;
      let cumulativeTerminal: number | null = null;
      if (p.complete) {
        cumCured += p.resolved;
        cumTerminal += p.terminal;
        if (cumCured + cumTerminal > c.size) {
          problems.push(`${c.cohortId}:cumulative-exits-exceed-size@${idx}`);
        }
        cumulativeResolution = cumCured / c.size;
        cumulativeTerminal = cumTerminal / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, resolved: p.resolved,
        terminal: p.terminal, stillEscalated, complete: p.complete,
        resolutionRate, terminalRate, cumulativeResolution, cumulativeTerminal,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstResolutionRate = periods[0]?.resolutionRate ?? null;
    let halfResolutionAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeResolution !== null && p.cumulativeResolution >= 0.5 - EPS) { halfResolutionAge = p.period; break; }
    }
    let strongestResolutionPeriod: number | null = null;
    let strongestResolutionTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.resolutionRate === null) continue;
      if (p.resolutionRate > strongestRate + EPS) { strongestRate = p.resolutionRate; strongestResolutionPeriod = p.period; strongestResolutionTies = 1; }
      else if (Math.abs(p.resolutionRate - strongestRate) <= EPS) strongestResolutionTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeResolution = lastComplete?.cumulativeResolution ?? null;
    const finalCumulativeTerminal = lastComplete?.cumulativeTerminal ?? null;
    const stillEscalated = lastComplete ? lastComplete.stillEscalated : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeResolution !== undefined && finalCumulativeResolution !== null
      && finalCumulativeResolution < config.minFinalCumulativeResolution - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-resolution-below-floor`);
    }
    if (config.maxFinalCumulativeTerminal !== undefined && finalCumulativeTerminal !== null
      && finalCumulativeTerminal > config.maxFinalCumulativeTerminal + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-terminal-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      escalationReasonClass: c.escalationReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstResolutionRate,
      halfResolutionAge, halfResolutionCensored: halfResolutionAge === null,
      strongestResolutionPeriod, strongestResolutionTies,
      finalCumulativeResolution, finalCumulativeTerminal, stillEscalated,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.escalationReasonClass === base.escalationReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseEscalationCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, resolved = 0, terminal = 0, count = 0;
    let cumCuredTotal = 0, cumTerminalTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; resolved += p.resolved; terminal += p.terminal; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) { cumCuredTotal += q.resolved; cumTerminalTotal += q.terminal; }
        }
      }
    }
    const resolutionRate = count > 0 && atRisk > 0 ? resolved / atRisk : null;
    const terminalRate = count > 0 && atRisk > 0 ? terminal / atRisk : null;
    const cumulativeResolution = count > 0 && sizeTotal > 0 ? cumCuredTotal / sizeTotal : null;
    const cumulativeTerminal = count > 0 && sizeTotal > 0 ? cumTerminalTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, resolved, terminal, cohorts: count,
      resolutionRate, terminalRate, cumulativeResolution, cumulativeTerminal,
    });
  }
  const mergedCumulativeResolution = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeResolution !== null)?.cumulativeResolution ?? null
    : null;
  if (config.claimedMergedCumulativeResolution !== undefined
    && config.claimedMergedCumulativeResolution !== null) {
    if (mergedCumulativeResolution === null
      || Math.abs(config.claimedMergedCumulativeResolution - mergedCumulativeResolution) > EPS) {
      problems.push("claimed-merged-cumulative-resolution-mismatch");
    }
  }

  const ranking: LicenseEscalationCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeResolution: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.escalationReasonClass !== base.escalationReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeResolution === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeResolution: p.cumulativeResolution });
    }
    entries.sort((a, b) => b.cumulativeResolution - a.cumulativeResolution);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeResolution - e.cumulativeResolution) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeResolution))
        - Math.min(...entries.map((e) => e.cumulativeResolution));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.escalationReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.resolved, p.terminal, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeResolution, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseEscalationCohortsPassed(
  cohorts: LicenseEscalationCohort[],
  config: LicenseEscalationCohortConfig = {},
): LicenseEscalationCohortSummary {
  const summary = summarizeLicenseEscalationCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-escalation-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
