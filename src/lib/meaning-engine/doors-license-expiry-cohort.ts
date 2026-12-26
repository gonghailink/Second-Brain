// 意义引擎许可到期队列片 · 新功能(liudi-new-s4w129-1225)
//
// 定版口径:
// - 本片只定许可到期队列 license-expiry-cohort 口径模型,不真收费、
//   不真到期处理、不真追踪被许可方、不碰 D1、不部署。金额/许可
//   密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可续期队列/到期提醒片分工:续期队列管逐期续期率与存续连乘;
//   到期提醒管单份许可临期通知;本片管多批许可首次到期流失曲线——
//   按队列年龄(第几次到期窗)对齐比较逐期到期率、累计到期率、首期
//   到期率、何时累计过半、哪期到期最强。宽限内补续单列 lateRenewed
//   分账:毛到期 expired 与净到期 netExpired=expired-lateRenewed
//   分开报,补续不抹掉毛到期事实。过期后新购/召回不进本曲线。
//   判定备齐≠已真到期≠已收费≠已送达,不产生权益。
// - 队列身份双对齐:许可类 licenseKind 与期限类 termClass 都相同
//   才可比,异类/异期限逐件点名 incomparable 排除,合并混口径
//   mixed-cohorts 点名不冒充同口径结论。类与期限只作标签不带价格。
// - 逐期登记 due(该期首次到期应处理)/expired(到期未续)/
//   lateRenewed(宽限补续):恒 lateRenewed<=expired<=due;首次到期
//   只发生一次,累计 due 不得超规模 size,超了逐期点名。逐期到期
//   率=expired/due,净到期率=netExpired/due,due 为零恒 null 不垫。
//   声明逐期净率与重算对版,不对版逐期点名。
// - 累计到期率=累计净到期/size(首次到期事件口径,非连乘);censored
//   期率与累计恒 null。完整期前缀:period 从 0 连续不跳期,一旦某
//   期未走完(censored,到期窗未关),其后不得再报 complete。
// - 首期到期率=第 0 期净到期率单列;过半年龄=首个完整期累计净
//   到期率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推。
//   最强到期期=完整期净到期率最大者,并列取最早并点名并列数;
//   无完整期 null。
// - 合并曲线按年龄加权:同年龄完整队列 expired/lateRenewed/due
//   合计再算率,不简单平均;合并累计净到期率=截至该年龄完整队列
//   累计净到期合计/该年龄参与队列规模合计;该年龄无完整队列或
//   due 合计为零合并率恒 null,参与队列数与合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   双对齐的队列,未完整/异类/异期限逐件点名排除;累计净到期率
//   低者靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期净到期率上限与末完整期累计净到期率上限配置注入,
//   未注入恒 null 不垫判定,超限逐期点名,不四舍五入凑线。
// - 声明合并累计/指纹重算全等,空批恒不通过。指纹 FNV-1a 轻
//   哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。

export interface LicenseExpiryCohortPeriod {
  period: number;
  due: number;
  expired: number;
  lateRenewed?: number;
  complete: boolean;
  claimedNetRate?: number | null;
}

export interface LicenseExpiryCohort {
  cohortId: string;
  licenseKind: string;
  termClass: string;
  size: number;
  periods: LicenseExpiryCohortPeriod[];
}

export interface LicenseExpiryCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodNetRate?: number;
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

export interface LicenseExpiryCohortPeriodView {
  period: number;
  due: number;
  expired: number;
  lateRenewed: number;
  netExpired: number;
  complete: boolean;
  rate: number | null;
  netRate: number | null;
  cumulativeNet: number | null;
}

export interface LicenseExpiryCohortView {
  cohortId: string;
  licenseKind: string;
  termClass: string;
  size: number;
  periods: LicenseExpiryCohortPeriodView[];
  completePeriods: number;
  firstNetRate: number | null;
  halfAge: number | null;
  halfCensored: boolean;
  strongestPeriod: number | null;
  strongestTies: number;
  finalCumulativeNet: number | null;
}

export interface LicenseExpiryCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseExpiryCohortView[];
  merged: { period: number; due: number; expired: number; lateRenewed: number; netExpired: number; cohorts: number; rate: number | null; netRate: number | null; cumulativeNet: number | null }[];
  mergedCumulativeNet: number | null;
  ranking: { cohortId: string; cumulativeNet: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseExpiryCohorts(
  cohorts: LicenseExpiryCohort[],
  config: LicenseExpiryCohortConfig = {},
): LicenseExpiryCohortSummary {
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

  const views: LicenseExpiryCohortView[] = cohorts.map((c) => {
    let cumDue = 0;
    let cumNet = 0;
    let seenCensored = false;
    const periods: LicenseExpiryCohortPeriodView[] = c.periods.map((p, idx) => {
      const late = p.lateRenewed ?? 0;
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["due", p.due], ["expired", p.expired], ["lateRenewed", late]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      const netExpired = p.expired - late;
      if (p.expired > p.due) problems.push(`${c.cohortId}:expired-exceeds-due@${idx}`);
      if (late > p.expired) problems.push(`${c.cohortId}:late-exceeds-expired@${idx}`);
      cumDue += p.due;
      if (cumDue > c.size) problems.push(`${c.cohortId}:cumulative-due-exceeds-size@${idx}`);
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const rate = p.complete && p.due > 0 ? p.expired / p.due : null;
      const netRate = p.complete && p.due > 0 ? netExpired / p.due : null;
      if (p.claimedNetRate !== undefined && p.claimedNetRate !== null) {
        if (netRate === null || Math.abs(p.claimedNetRate - netRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-net-rate-mismatch@${idx}`);
        }
      }
      if (config.maxPeriodNetRate !== undefined && netRate !== null
        && netRate > config.maxPeriodNetRate + EPS) {
        problems.push(`${c.cohortId}:period-net-rate-above-cap@${idx}`);
      }
      let cumulativeNet: number | null = null;
      if (p.complete) {
        cumNet += netExpired;
        cumulativeNet = cumNet / c.size;
      }
      return {
        period: p.period, due: p.due, expired: p.expired,
        lateRenewed: late, netExpired, complete: p.complete,
        rate, netRate, cumulativeNet,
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
      if (p.netRate === null) continue;
      if (p.netRate > strongestRate + EPS) { strongestRate = p.netRate; strongestPeriod = p.period; strongestTies = 1; }
      else if (Math.abs(p.netRate - strongestRate) <= EPS) strongestTies++;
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
      size: c.size, periods, completePeriods: completeViews.length,
      firstNetRate, halfAge, halfCensored: halfAge === null,
      strongestPeriod, strongestTies, finalCumulativeNet,
    };
  });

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
  const merged: LicenseExpiryCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let due = 0, expired = 0, lateRenewed = 0, count = 0;
    let cumNetTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        due += p.due; expired += p.expired; lateRenewed += p.lateRenewed; count++;
        sizeTotal += v.size;
        cumNetTotal += v.periods.slice(0, age + 1)
          .filter((q) => q.complete)
          .reduce((s, q) => s + q.netExpired, 0);
      }
    }
    const netExpired = expired - lateRenewed;
    const rate = count > 0 && due > 0 ? expired / due : null;
    const netRate = count > 0 && due > 0 ? netExpired / due : null;
    const cumulativeNet = count > 0 && sizeTotal > 0 ? cumNetTotal / sizeTotal : null;
    merged.push({ period: age, due, expired, lateRenewed, netExpired, cohorts: count, rate, netRate, cumulativeNet });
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

  const ranking: LicenseExpiryCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeNet: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind || v.termClass !== base.termClass) {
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
    v.cohortId, v.licenseKind, v.termClass, v.size,
    v.periods.map((p) => [p.period, p.due, p.expired, p.lateRenewed, p.complete]),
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

export function assertLicenseExpiryCohortsPassed(
  cohorts: LicenseExpiryCohort[],
  config: LicenseExpiryCohortConfig = {},
): LicenseExpiryCohortSummary {
  const summary = summarizeLicenseExpiryCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-expiry-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
