// 意义引擎许可失效队列片 · 新功能(liudi-new-s4w131-1225)
//
// 定版口径:
// - 本片只定许可失效队列 license-lapse-cohort 口径模型,不真收费、
//   不真失效处理、不真追踪被许可方、不碰 D1、不部署。金额/许可
//   密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可到期/宽限/续期队列分工:到期队列管首次到期未续,宽限
//   队列管宽限窗内补续,续期队列管逐期续期与存续;本片管宽限
//   走完仍未续、许可正式失效(lapse)的多批曲线——按队列年龄
//   对齐比较逐期失效风险、累计净失效、首期失效、何时累计过半、
//   哪期失效最强。失效后恢复(reinstated)单列分账:毛失效
//   lapsed 与净失效 netLapsed=lapsed-reinstated 分开报,恢复不
//   抹掉毛失效事实,恢复后再失效不重复进首次失效分子(由在险
//   链约束)。新购/召回不进本曲线。判定备齐≠已真失效≠已收费
//   ≠已送达,不产生权益。
// - 队列身份三对齐:许可类 licenseKind、期限类 termClass、宽限
//   类 graceClass 都相同才可比,异类/异期限/异宽限逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。三类只作标签不带价格。
// - 逐期登记 atRisk(期初未净失效在险)/lapsed(本期首次正式
//   失效)/reinstated(本期失效后恢复):恒 lapsed<=atRisk<=size;
//   atRisk 不得超 size-此前累计净失效(已净失效者不回在险,
//   恢复者已在净额里扣回);本期 reinstated 不得超截至本期
//   累计毛失效减此前累计恢复(没失效过不许恢复);累计毛失效
//   不得超 size。逐期毛风险=lapsed/atRisk,净率=
//   (lapsed-reinstated)/atRisk 可为负如实报,atRisk 为零恒
//   null 不垫。声明逐期净率与重算对版,不对版逐期点名。
// - 累计净失效率=(累计毛失效-累计恢复)/size;censored 期率与
//   累计恒 null。完整期前缀:period 从 0 连续不跳期,一旦某期
//   未走完(censored,失效窗未关),其后不得再报 complete。
// - 首期净率=第 0 期净率单列;过半年龄=首个完整期累计净失效
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推。
//   最强失效期=完整期毛风险最大者,并列取最早并点名并列数;
//   无完整期或毛风险全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列 atRisk/lapsed/
//   reinstated 合计再算率,不简单平均;合并累计净失效率=截至
//   该年龄完整队列累计净失效合计/该年龄参与队列规模合计;该
//   年龄无完整队列或 atRisk 合计为零合并率恒 null,参与队列
//   数与合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整
//   且三对齐的队列,未完整/异类/异期限/异宽限逐件点名排除;
//   累计净失效率低者靠前,并列同名次;极差=max-min,参与不足
//   两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置
//   不下结论;不足 insufficient-sample/immature,曲线照报
//   passed 恒 false。逐期毛风险上限与末完整期累计净失效率上
//   限配置注入,未注入恒 null 不垫判定,超限逐期点名,不四舍
//   五入凑线。
// - 声明合并累计/指纹重算全等,空批恒不通过。指纹 FNV-1a 轻
//   哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。

export interface LicenseLapseCohortPeriod {
  period: number;
  atRisk: number;
  lapsed: number;
  reinstated?: number;
  complete: boolean;
  claimedNetRate?: number | null;
}

export interface LicenseLapseCohort {
  cohortId: string;
  licenseKind: string;
  termClass: string;
  graceClass: string;
  size: number;
  periods: LicenseLapseCohortPeriod[];
}

export interface LicenseLapseCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodGrossRate?: number;
  maxFinalCumulativeNet?: number;
  compareAge?: number;
  claimedMergedCumulativeNet?: number | null;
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

export interface LicenseLapseCohortPeriodView {
  period: number;
  atRisk: number;
  lapsed: number;
  reinstated: number;
  netLapsed: number;
  complete: boolean;
  grossRate: number | null;
  netRate: number | null;
  cumulativeNet: number | null;
}

export interface LicenseLapseCohortView {
  cohortId: string;
  licenseKind: string;
  termClass: string;
  graceClass: string;
  size: number;
  periods: LicenseLapseCohortPeriodView[];
  completePeriods: number;
  firstNetRate: number | null;
  halfAge: number | null;
  halfCensored: boolean;
  strongestPeriod: number | null;
  strongestTies: number;
  finalCumulativeNet: number | null;
}

export interface LicenseLapseCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseLapseCohortView[];
  merged: { period: number; atRisk: number; lapsed: number; reinstated: number; netLapsed: number; cohorts: number; grossRate: number | null; netRate: number | null; cumulativeNet: number | null }[];
  mergedCumulativeNet: number | null;
  ranking: { cohortId: string; cumulativeNet: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseLapseCohorts(
  cohorts: LicenseLapseCohort[],
  config: LicenseLapseCohortConfig = {},
): LicenseLapseCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.termClass || !c.graceClass) {
      throw new Error("cohortId/licenseKind/termClass/graceClass required");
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

  const views: LicenseLapseCohortView[] = cohorts.map((c) => {
    let cumLapsed = 0;
    let cumReinstated = 0;
    let seenCensored = false;
    const periods: LicenseLapseCohortPeriodView[] = c.periods.map((p, idx) => {
      const reinstated = p.reinstated ?? 0;
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["lapsed", p.lapsed], ["reinstated", reinstated]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      const netBefore = cumLapsed - cumReinstated;
      if (p.atRisk > c.size) problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      if (p.atRisk > c.size - netBefore) problems.push(`${c.cohortId}:at-risk-exceeds-unlapsed@${idx}`);
      if (p.lapsed > p.atRisk) problems.push(`${c.cohortId}:lapsed-exceeds-at-risk@${idx}`);
      cumLapsed += p.lapsed;
      if (cumLapsed > c.size) problems.push(`${c.cohortId}:cumulative-lapsed-exceeds-size@${idx}`);
      if (reinstated > cumLapsed - cumReinstated) {
        problems.push(`${c.cohortId}:reinstated-exceeds-lapsed@${idx}`);
      }
      cumReinstated += reinstated;
      const netLapsed = p.lapsed - reinstated;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const grossRate = p.complete && p.atRisk > 0 ? p.lapsed / p.atRisk : null;
      const netRate = p.complete && p.atRisk > 0 ? netLapsed / p.atRisk : null;
      if (p.claimedNetRate !== undefined && p.claimedNetRate !== null) {
        if (netRate === null || Math.abs(p.claimedNetRate - netRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-net-rate-mismatch@${idx}`);
        }
      }
      if (config.maxPeriodGrossRate !== undefined && grossRate !== null
        && grossRate > config.maxPeriodGrossRate + EPS) {
        problems.push(`${c.cohortId}:period-gross-rate-above-cap@${idx}`);
      }
      const cumulativeNet = p.complete ? (cumLapsed - cumReinstated) / c.size : null;
      return {
        period: p.period, atRisk: p.atRisk, lapsed: p.lapsed,
        reinstated, netLapsed, complete: p.complete,
        grossRate, netRate, cumulativeNet,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstNetRate = periods[0]?.netRate ?? null;
    let halfAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeNet !== null && p.cumulativeNet >= 0.5 - EPS) { halfAge = p.period; break; }
    }
    let strongestPeriod: number | null = null;
    let strongestTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.grossRate === null) continue;
      if (p.grossRate > strongestRate + EPS) { strongestRate = p.grossRate; strongestPeriod = p.period; strongestTies = 1; }
      else if (Math.abs(p.grossRate - strongestRate) <= EPS) strongestTies++;
    }
    const finalCumulativeNet = completeViews.length
      ? completeViews[completeViews.length - 1].cumulativeNet
      : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.maxFinalCumulativeNet !== undefined && finalCumulativeNet !== null
      && finalCumulativeNet > config.maxFinalCumulativeNet + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-above-cap`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind, termClass: c.termClass,
      graceClass: c.graceClass, size: c.size, periods,
      completePeriods: completeViews.length,
      firstNetRate, halfAge, halfCensored: halfAge === null,
      strongestPeriod, strongestTies, finalCumulativeNet,
    };
  });

  const base = views[0];
  const sameIdentity = (v: LicenseLapseCohortView) => base
    && v.licenseKind === base.licenseKind
    && v.termClass === base.termClass
    && v.graceClass === base.graceClass;
  const comparable = base
    ? views.filter((v) => {
        const ok = sameIdentity(v);
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseLapseCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, lapsed = 0, reinstated = 0, count = 0;
    let cumNetTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; lapsed += p.lapsed; reinstated += p.reinstated; count++;
        sizeTotal += v.size;
        cumNetTotal += v.periods.slice(0, age + 1)
          .filter((q) => q.complete)
          .reduce((s, q) => s + q.netLapsed, 0);
      }
    }
    const netLapsed = lapsed - reinstated;
    const grossRate = count > 0 && atRisk > 0 ? lapsed / atRisk : null;
    const netRate = count > 0 && atRisk > 0 ? netLapsed / atRisk : null;
    const cumulativeNet = count > 0 && sizeTotal > 0 ? cumNetTotal / sizeTotal : null;
    merged.push({ period: age, atRisk, lapsed, reinstated, netLapsed, cohorts: count, grossRate, netRate, cumulativeNet });
  }
  const mergedCumulativeNet = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeNet !== null)?.cumulativeNet ?? null
    : null;
  if (config.claimedMergedCumulativeNet !== undefined && config.claimedMergedCumulativeNet !== null) {
    if (mergedCumulativeNet === null
      || Math.abs(config.claimedMergedCumulativeNet - mergedCumulativeNet) > EPS) {
      problems.push("claimed-merged-cumulative-mismatch");
    }
  }

  const ranking: LicenseLapseCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeNet: number }[] = [];
    for (const v of views) {
      if (!sameIdentity(v)) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeNet === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeNet: p.cumulativeNet });
    }
    entries.sort((a, b) => a.cumulativeNet - b.cumulativeNet);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeNet - e.cumulativeNet) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeNet))
        - Math.min(...entries.map((e) => e.cumulativeNet));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.termClass, v.graceClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.lapsed, p.reinstated, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeNet, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseLapseCohortsPassed(
  cohorts: LicenseLapseCohort[],
  config: LicenseLapseCohortConfig = {},
): LicenseLapseCohortSummary {
  const summary = summarizeLicenseLapseCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-lapse-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
