// 意义引擎许可解决队列片 · 新功能(liudi-new-s4w137-1225)
//
// 定版口径:
// - 本片只定许可解决队列 license-resolution-cohort 口径模型,不真收费、
//   不真解决处置、不真联系被许可方、不真追踪用户、不碰 D1、不部署。
//   金额/许可密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可升级队列/催收队列分工:升级队列管已升级许可的解决/终局曲线;
//   催收队列管欠费进催收后的催回/升级曲线;本片管多批已进解决池
//   (争议/权益不符/合规问题待解决)许可按解决年龄(第几个解决期)
//   对齐的解决曲线——逐期解决率、逐期未解决关闭率、毛/净累计
//   解决率、首期解决率、何时净累计解决过半、哪期解决最强、末期
//   仍在解决多少。未解决关闭(撤回/过期/终止未解决)单列分账不
//   冒充解决;解决后重开单列分账,净解决=毛解决-重开,重开不抹
//   毛曲线也不冒充新进解决池;解决后新购/续期不进本曲线。判定
//   备齐≠已真解决≠已收费≠已送达,不产生权益、不消灭争议事实
//   本身,解决动作与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与解决成因类
//   resolutionReasonClass 都相同才可比,异类/异成因逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与成因只作标签不带价格,解决门槛不写死由成因
//   类标签区分。
// - 逐期登记 atRisk(期初仍在解决,含该期重开回流)/resolved
//   (该期解决)/closedUnresolved(该期未解决关闭)/reopened
//   (该期此前已解决又重开回流):恒 resolved+closedUnresolved
//   <=atRisk;首期 atRisk 不得超规模 size(进解决池总数)且首期
//   reopened 恒为零(无此前解决可重开);其后 atRisk 不得超上期
//   atRisk-resolved-closedUnresolved+reopened(在险链,已解决/
//   已关闭者不回流重复计数,唯重开可回流),超了逐期点名。累计
//   reopened 不得超累计 resolved(没解决过不能重开)。累计净解决
//   +累计未解决关闭不得超 size。逐期解决率=resolved/atRisk、
//   未解决关闭率=closedUnresolved/atRisk,atRisk 为零恒 null
//   不垫。声明逐期解决率与重算对版,不对版逐期点名。
// - 毛累计解决率=累计 resolved/size、净累计解决率=(累计
//   resolved-累计 reopened)/size、累计未解决关闭率=累计
//   closedUnresolved/size(首次进解决池事件口径,非连乘);重开
//   占比=累计 reopened/累计 resolved,累计 resolved 为零恒
//   null。仍在解决=末完整期 atRisk-resolved-closedUnresolved
//   如实报,不冒充解决也不冒充未解决关闭。censored 期率与累计
//   恒 null。完整期前缀:period 从 0 连续不跳期,一旦某期未走完
//   (censored,解决期未关),其后不得再报 complete。
// - 首期解决率=第 0 期解决率单列;过半年龄=首个完整期净累计
//   解决率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推
//   (毛过半净未过半不算过半)。最强解决期=完整期解决率最大者,
//   并列取最早并点名并列数;无完整期或解决率全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列 atRisk/resolved/
//   closedUnresolved/reopened 合计再算率,不简单平均;合并毛/
//   净累计解决与累计未解决关闭率=截至该年龄完整队列累计合计/
//   该年龄参与队列规模合计;该年龄无完整队列或 atRisk 合计为零
//   合并逐期率恒 null,参与队列数与合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   双对齐的队列,未完整/异类/异成因逐件点名排除;净累计解决率
//   高者靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期解决率下限、末完整期净累计解决率下限、累计未解决
//   关闭率上限与重开占比上限配置注入,未注入恒 null 不垫判定,
//   跌破/超限逐期点名,不凑线。
// - 声明合并净累计解决/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。

export interface LicenseResolutionCohortPeriod {
  period: number;
  atRisk: number;
  resolved: number;
  closedUnresolved: number;
  reopened?: number;
  complete: boolean;
  claimedResolutionRate?: number | null;
}

export interface LicenseResolutionCohort {
  cohortId: string;
  licenseKind: string;
  resolutionReasonClass: string;
  size: number;
  periods: LicenseResolutionCohortPeriod[];
}

export interface LicenseResolutionCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodResolutionRate?: number;
  minFinalNetCumulativeResolution?: number;
  maxFinalCumulativeClosedUnresolved?: number;
  maxReopenRatio?: number;
  compareAge?: number;
  claimedMergedNetCumulativeResolution?: number | null;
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

export interface LicenseResolutionCohortPeriodView {
  period: number;
  atRisk: number;
  resolved: number;
  closedUnresolved: number;
  reopened: number;
  stillInResolution: number;
  complete: boolean;
  resolutionRate: number | null;
  closedUnresolvedRate: number | null;
  grossCumulativeResolution: number | null;
  netCumulativeResolution: number | null;
  cumulativeClosedUnresolved: number | null;
  reopenRatio: number | null;
}

export interface LicenseResolutionCohortView {
  cohortId: string;
  licenseKind: string;
  resolutionReasonClass: string;
  size: number;
  periods: LicenseResolutionCohortPeriodView[];
  completePeriods: number;
  firstResolutionRate: number | null;
  halfResolutionAge: number | null;
  halfResolutionCensored: boolean;
  strongestResolutionPeriod: number | null;
  strongestResolutionTies: number;
  finalGrossCumulativeResolution: number | null;
  finalNetCumulativeResolution: number | null;
  finalCumulativeClosedUnresolved: number | null;
  finalReopenRatio: number | null;
  stillInResolution: number | null;
}

export interface LicenseResolutionCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseResolutionCohortView[];
  merged: {
    period: number; atRisk: number; resolved: number;
    closedUnresolved: number; reopened: number;
    cohorts: number; resolutionRate: number | null;
    closedUnresolvedRate: number | null;
    grossCumulativeResolution: number | null;
    netCumulativeResolution: number | null;
    cumulativeClosedUnresolved: number | null;
  }[];
  mergedNetCumulativeResolution: number | null;
  ranking: { cohortId: string; netCumulativeResolution: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseResolutionCohorts(
  cohorts: LicenseResolutionCohort[],
  config: LicenseResolutionCohortConfig = {},
): LicenseResolutionCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.resolutionReasonClass) {
      throw new Error("cohortId/licenseKind/resolutionReasonClass required");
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

  const views: LicenseResolutionCohortView[] = cohorts.map((c) => {
    let cumResolved = 0;
    let cumClosed = 0;
    let cumReopened = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseResolutionCohortPeriodView[] = c.periods.map((p, idx) => {
      const reopened = p.reopened ?? 0;
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["resolved", p.resolved], ["closedUnresolved", p.closedUnresolved], ["reopened", reopened]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (idx === 0 && reopened > 0) {
        problems.push(`${c.cohortId}:reopened-without-prior-resolution@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining + reopened) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.resolved + p.closedUnresolved > p.atRisk) {
        problems.push(`${c.cohortId}:exits-exceed-at-risk@${idx}`);
      }
      const stillInResolution = p.atRisk - p.resolved - p.closedUnresolved;
      prevRemaining = stillInResolution;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const resolutionRate = p.complete && p.atRisk > 0 ? p.resolved / p.atRisk : null;
      const closedUnresolvedRate = p.complete && p.atRisk > 0 ? p.closedUnresolved / p.atRisk : null;
      if (p.claimedResolutionRate !== undefined && p.claimedResolutionRate !== null) {
        if (resolutionRate === null || Math.abs(p.claimedResolutionRate - resolutionRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-resolution-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodResolutionRate !== undefined && resolutionRate !== null
        && resolutionRate < config.minPeriodResolutionRate - EPS) {
        problems.push(`${c.cohortId}:period-resolution-rate-below-floor@${idx}`);
      }
      let grossCumulativeResolution: number | null = null;
      let netCumulativeResolution: number | null = null;
      let cumulativeClosedUnresolved: number | null = null;
      let reopenRatio: number | null = null;
      if (p.complete) {
        cumResolved += p.resolved;
        cumClosed += p.closedUnresolved;
        cumReopened += reopened;
        if (cumReopened > cumResolved) {
          problems.push(`${c.cohortId}:reopened-exceeds-resolved@${idx}`);
        }
        if (cumResolved - cumReopened + cumClosed > c.size) {
          problems.push(`${c.cohortId}:cumulative-exits-exceed-size@${idx}`);
        }
        grossCumulativeResolution = cumResolved / c.size;
        netCumulativeResolution = (cumResolved - cumReopened) / c.size;
        cumulativeClosedUnresolved = cumClosed / c.size;
        reopenRatio = cumResolved > 0 ? cumReopened / cumResolved : null;
        if (config.maxReopenRatio !== undefined && reopenRatio !== null
          && reopenRatio > config.maxReopenRatio + EPS) {
          problems.push(`${c.cohortId}:reopen-ratio-above-ceiling@${idx}`);
        }
      }
      return {
        period: p.period, atRisk: p.atRisk, resolved: p.resolved,
        closedUnresolved: p.closedUnresolved, reopened, stillInResolution,
        complete: p.complete, resolutionRate, closedUnresolvedRate,
        grossCumulativeResolution, netCumulativeResolution,
        cumulativeClosedUnresolved, reopenRatio,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstResolutionRate = periods[0]?.resolutionRate ?? null;
    let halfResolutionAge: number | null = null;
    for (const p of completeViews) {
      if (p.netCumulativeResolution !== null && p.netCumulativeResolution >= 0.5 - EPS) { halfResolutionAge = p.period; break; }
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
    const finalGrossCumulativeResolution = lastComplete?.grossCumulativeResolution ?? null;
    const finalNetCumulativeResolution = lastComplete?.netCumulativeResolution ?? null;
    const finalCumulativeClosedUnresolved = lastComplete?.cumulativeClosedUnresolved ?? null;
    const finalReopenRatio = lastComplete?.reopenRatio ?? null;
    const stillInResolution = lastComplete ? lastComplete.stillInResolution : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalNetCumulativeResolution !== undefined && finalNetCumulativeResolution !== null
      && finalNetCumulativeResolution < config.minFinalNetCumulativeResolution - EPS) {
      problems.push(`${c.cohortId}:final-net-cumulative-resolution-below-floor`);
    }
    if (config.maxFinalCumulativeClosedUnresolved !== undefined && finalCumulativeClosedUnresolved !== null
      && finalCumulativeClosedUnresolved > config.maxFinalCumulativeClosedUnresolved + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-closed-unresolved-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      resolutionReasonClass: c.resolutionReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstResolutionRate,
      halfResolutionAge, halfResolutionCensored: halfResolutionAge === null,
      strongestResolutionPeriod, strongestResolutionTies,
      finalGrossCumulativeResolution, finalNetCumulativeResolution,
      finalCumulativeClosedUnresolved, finalReopenRatio, stillInResolution,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.resolutionReasonClass === base.resolutionReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseResolutionCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, resolved = 0, closedUnresolved = 0, reopened = 0, count = 0;
    let cumResolvedTotal = 0, cumClosedTotal = 0, cumReopenedTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; resolved += p.resolved;
        closedUnresolved += p.closedUnresolved; reopened += p.reopened; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumResolvedTotal += q.resolved;
            cumClosedTotal += q.closedUnresolved;
            cumReopenedTotal += q.reopened;
          }
        }
      }
    }
    const resolutionRate = count > 0 && atRisk > 0 ? resolved / atRisk : null;
    const closedUnresolvedRate = count > 0 && atRisk > 0 ? closedUnresolved / atRisk : null;
    const grossCumulativeResolution = count > 0 && sizeTotal > 0 ? cumResolvedTotal / sizeTotal : null;
    const netCumulativeResolution = count > 0 && sizeTotal > 0
      ? (cumResolvedTotal - cumReopenedTotal) / sizeTotal : null;
    const cumulativeClosedUnresolved = count > 0 && sizeTotal > 0 ? cumClosedTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, resolved, closedUnresolved, reopened, cohorts: count,
      resolutionRate, closedUnresolvedRate, grossCumulativeResolution,
      netCumulativeResolution, cumulativeClosedUnresolved,
    });
  }
  const mergedNetCumulativeResolution = merged.length
    ? [...merged].reverse().find((m) => m.netCumulativeResolution !== null)?.netCumulativeResolution ?? null
    : null;
  if (config.claimedMergedNetCumulativeResolution !== undefined
    && config.claimedMergedNetCumulativeResolution !== null) {
    if (mergedNetCumulativeResolution === null
      || Math.abs(config.claimedMergedNetCumulativeResolution - mergedNetCumulativeResolution) > EPS) {
      problems.push("claimed-merged-net-cumulative-resolution-mismatch");
    }
  }

  const ranking: LicenseResolutionCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; netCumulativeResolution: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.resolutionReasonClass !== base.resolutionReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.netCumulativeResolution === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, netCumulativeResolution: p.netCumulativeResolution });
    }
    entries.sort((a, b) => b.netCumulativeResolution - a.netCumulativeResolution);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].netCumulativeResolution - e.netCumulativeResolution) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.netCumulativeResolution))
        - Math.min(...entries.map((e) => e.netCumulativeResolution));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.resolutionReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.resolved, p.closedUnresolved, p.reopened, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedNetCumulativeResolution, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseResolutionCohortsPassed(
  cohorts: LicenseResolutionCohort[],
  config: LicenseResolutionCohortConfig = {},
): LicenseResolutionCohortSummary {
  const summary = summarizeLicenseResolutionCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-resolution-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
