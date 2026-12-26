// 意义引擎许可宽限队列片 · 新功能(liudi-new-s4w130-1225)
//
// 定版口径:
// - 本片只定许可宽限队列 license-grace-cohort 口径模型,不真收费、
//   不真宽限处理、不真追踪被许可方、不碰 D1、不部署。金额/许可
//   密钥原文不出现不计算,price=null。默认关 fail-closed。
// - 与许可到期队列/宽限单片分工:到期队列管首次到期毛净曲线;
//   宽限单片管单份许可宽限本身;本片管多批已进宽限的许可按宽限
//   年龄(第几个宽限期)对齐的治愈/失效曲线——逐期治愈率、逐期
//   失效(宽限走完未续)率、累计治愈率、累计失效率、首期治愈率、
//   何时累计治愈过半、哪期治愈最强、末期仍在宽限多少。宽限外
//   新购/召回不进本曲线,治愈不抹掉曾进宽限的事实。
//   判定备齐≠已真宽限≠已收费≠已送达,不产生权益。
// - 队列身份双对齐:许可类 licenseKind 与宽限窗类 graceWindowClass
//   都相同才可比,异类/异窗逐件点名 incomparable 排除,合并混
//   口径 mixed-cohorts 点名不冒充同口径结论。类与窗只作标签不带
//   价格,宽限天数不写死由窗类标签区分。
// - 逐期登记 atRisk(期初仍在宽限)/cured(该期宽限内补续治愈)/
//   lapsed(该期宽限走完未续失效):恒 cured+lapsed<=atRisk;首期
//   atRisk 不得超规模 size(进宽限总数);其后 atRisk 不得超上期
//   atRisk-cured-lapsed(在险链,治愈/失效者不回流重复计数),超了
//   逐期点名。累计 cured+lapsed 不得超 size。逐期治愈率=
//   cured/atRisk、失效率=lapsed/atRisk,atRisk 为零恒 null 不垫。
//   声明逐期治愈率与重算对版,不对版逐期点名。
// - 累计治愈率=累计 cured/size、累计失效率=累计 lapsed/size
//   (首次进宽限事件口径,非连乘);仍在宽限=末完整期 atRisk-
//   cured-lapsed 如实报,不冒充治愈也不冒充失效。censored 期率
//   与累计恒 null。完整期前缀:period 从 0 连续不跳期,一旦某期
//   未走完(censored,宽限期未关),其后不得再报 complete。
// - 首期治愈率=第 0 期治愈率单列;过半年龄=首个完整期累计治愈
//   率>=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强
//   治愈期=完整期治愈率最大者,并列取最早并点名并列数;无完整
//   期或治愈率全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列 atRisk/cured/lapsed 合计
//   再算率,不简单平均;合并累计治愈/失效率=截至该年龄完整队列
//   累计合计/该年龄参与队列规模合计;该年龄无完整队列或 atRisk
//   合计为零合并逐期率恒 null,参与队列数与合计如实报。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且
//   双对齐的队列,未完整/异类/异窗逐件点名排除;累计失效率低者
//   靠前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期失效率上限与末完整期累计失效率上限配置注入,未
//   注入恒 null 不垫判定,超限逐期点名,不四舍五入凑线。
// - 声明合并累计失效/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。

export interface LicenseGraceCohortPeriod {
  period: number;
  atRisk: number;
  cured: number;
  lapsed: number;
  complete: boolean;
  claimedCureRate?: number | null;
}

export interface LicenseGraceCohort {
  cohortId: string;
  licenseKind: string;
  graceWindowClass: string;
  size: number;
  periods: LicenseGraceCohortPeriod[];
}

export interface LicenseGraceCohortConfig {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  maxPeriodLapseRate?: number;
  maxFinalCumulativeLapse?: number;
  compareAge?: number;
  claimedMergedCumulativeLapse?: number | null;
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

export interface LicenseGraceCohortPeriodView {
  period: number;
  atRisk: number;
  cured: number;
  lapsed: number;
  stillInGrace: number;
  complete: boolean;
  cureRate: number | null;
  lapseRate: number | null;
  cumulativeCure: number | null;
  cumulativeLapse: number | null;
}

export interface LicenseGraceCohortView {
  cohortId: string;
  licenseKind: string;
  graceWindowClass: string;
  size: number;
  periods: LicenseGraceCohortPeriodView[];
  completePeriods: number;
  firstCureRate: number | null;
  halfCureAge: number | null;
  halfCureCensored: boolean;
  strongestCurePeriod: number | null;
  strongestCureTies: number;
  finalCumulativeCure: number | null;
  finalCumulativeLapse: number | null;
  stillInGrace: number | null;
}

export interface LicenseGraceCohortSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseGraceCohortView[];
  merged: {
    period: number; atRisk: number; cured: number; lapsed: number;
    cohorts: number; cureRate: number | null; lapseRate: number | null;
    cumulativeCure: number | null; cumulativeLapse: number | null;
  }[];
  mergedCumulativeLapse: number | null;
  ranking: { cohortId: string; cumulativeLapse: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseGraceCohorts(
  cohorts: LicenseGraceCohort[],
  config: LicenseGraceCohortConfig = {},
): LicenseGraceCohortSummary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.graceWindowClass) {
      throw new Error("cohortId/licenseKind/graceWindowClass required");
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

  const views: LicenseGraceCohortView[] = cohorts.map((c) => {
    let cumCured = 0;
    let cumLapsed = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseGraceCohortPeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["cured", p.cured], ["lapsed", p.lapsed]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.cured + p.lapsed > p.atRisk) {
        problems.push(`${c.cohortId}:exits-exceed-at-risk@${idx}`);
      }
      const stillInGrace = p.atRisk - p.cured - p.lapsed;
      prevRemaining = stillInGrace;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const cureRate = p.complete && p.atRisk > 0 ? p.cured / p.atRisk : null;
      const lapseRate = p.complete && p.atRisk > 0 ? p.lapsed / p.atRisk : null;
      if (p.claimedCureRate !== undefined && p.claimedCureRate !== null) {
        if (cureRate === null || Math.abs(p.claimedCureRate - cureRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-cure-rate-mismatch@${idx}`);
        }
      }
      if (config.maxPeriodLapseRate !== undefined && lapseRate !== null
        && lapseRate > config.maxPeriodLapseRate + EPS) {
        problems.push(`${c.cohortId}:period-lapse-rate-above-cap@${idx}`);
      }
      let cumulativeCure: number | null = null;
      let cumulativeLapse: number | null = null;
      if (p.complete) {
        cumCured += p.cured;
        cumLapsed += p.lapsed;
        if (cumCured + cumLapsed > c.size) {
          problems.push(`${c.cohortId}:cumulative-exits-exceed-size@${idx}`);
        }
        cumulativeCure = cumCured / c.size;
        cumulativeLapse = cumLapsed / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, cured: p.cured,
        lapsed: p.lapsed, stillInGrace, complete: p.complete,
        cureRate, lapseRate, cumulativeCure, cumulativeLapse,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstCureRate = periods[0]?.cureRate ?? null;
    let halfCureAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeCure !== null && p.cumulativeCure >= 0.5 - EPS) { halfCureAge = p.period; break; }
    }
    let strongestCurePeriod: number | null = null;
    let strongestCureTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.cureRate === null) continue;
      if (p.cureRate > strongestRate + EPS) { strongestRate = p.cureRate; strongestCurePeriod = p.period; strongestCureTies = 1; }
      else if (Math.abs(p.cureRate - strongestRate) <= EPS) strongestCureTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeCure = lastComplete?.cumulativeCure ?? null;
    const finalCumulativeLapse = lastComplete?.cumulativeLapse ?? null;
    const stillInGrace = lastComplete ? lastComplete.stillInGrace : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.maxFinalCumulativeLapse !== undefined && finalCumulativeLapse !== null
      && finalCumulativeLapse > config.maxFinalCumulativeLapse + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-lapse-above-cap`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      graceWindowClass: c.graceWindowClass, size: c.size, periods,
      completePeriods: completeViews.length, firstCureRate,
      halfCureAge, halfCureCensored: halfCureAge === null,
      strongestCurePeriod, strongestCureTies,
      finalCumulativeCure, finalCumulativeLapse, stillInGrace,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.graceWindowClass === base.graceWindowClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseGraceCohortSummary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, cured = 0, lapsed = 0, count = 0;
    let cumCuredTotal = 0, cumLapsedTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; cured += p.cured; lapsed += p.lapsed; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) { cumCuredTotal += q.cured; cumLapsedTotal += q.lapsed; }
        }
      }
    }
    const cureRate = count > 0 && atRisk > 0 ? cured / atRisk : null;
    const lapseRate = count > 0 && atRisk > 0 ? lapsed / atRisk : null;
    const cumulativeCure = count > 0 && sizeTotal > 0 ? cumCuredTotal / sizeTotal : null;
    const cumulativeLapse = count > 0 && sizeTotal > 0 ? cumLapsedTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, cured, lapsed, cohorts: count,
      cureRate, lapseRate, cumulativeCure, cumulativeLapse,
    });
  }
  const mergedCumulativeLapse = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeLapse !== null)?.cumulativeLapse ?? null
    : null;
  if (config.claimedMergedCumulativeLapse !== undefined
    && config.claimedMergedCumulativeLapse !== null) {
    if (mergedCumulativeLapse === null
      || Math.abs(config.claimedMergedCumulativeLapse - mergedCumulativeLapse) > EPS) {
      problems.push("claimed-merged-cumulative-lapse-mismatch");
    }
  }

  const ranking: LicenseGraceCohortSummary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeLapse: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.graceWindowClass !== base.graceWindowClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeLapse === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeLapse: p.cumulativeLapse });
    }
    entries.sort((a, b) => a.cumulativeLapse - b.cumulativeLapse);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeLapse - e.cumulativeLapse) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeLapse))
        - Math.min(...entries.map((e) => e.cumulativeLapse));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.graceWindowClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.cured, p.lapsed, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeLapse, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseGraceCohortsPassed(
  cohorts: LicenseGraceCohort[],
  config: LicenseGraceCohortConfig = {},
): LicenseGraceCohortSummary {
  const summary = summarizeLicenseGraceCohorts(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-grace-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
