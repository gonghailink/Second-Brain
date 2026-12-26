// 意义引擎许可监测队列二版片 · 新功能(liudi-new-s4w157-1225)
//
// 定版口径:
// - 本片只定许可监测队列二版 license-monitoring-cohort-v2 口径模型,
//   不真收费、不真监测/解除/升级处置、不真联系被许可方、不真追踪用户、
//   不碰 D1、不部署。金额/许可密钥原文不出现不计算,price=null。
//   默认关 fail-closed。
// - 与监控片/审计/有效性队列分工:监控片管单件义务有没有在被持续
//   盯着;本片管多批已进入持续监测(附检查节奏与告警条件)的许可按
//   监测年龄(第几个监测期)对齐的解除曲线——逐期解除率(监测期满
//   确认合规解除监测)、逐期升级率(破线升级处置)、累计解除率、
//   首期解除率、何时累计解除过半、哪期解除最强、末期仍在监测
//   多少。升级单列分账不冒充解除;解除后再次被监测不冲抵毛解除
//   曲线,也不冒充从未解除;监测期内合规不冒充无条件许可、也不
//   冒充从未破线。未结告警 alertsOpen 单列:告警未结者仍在监测、
//   不算解除也不算升级,恒 alertsOpen<=仍在监测,累计未结告警率
//   超上限注入才判定(防靠挂着未结告警冒充已解除,未结不冲抵毛
//   曲线)。判定备齐≠已真监测/解除≠已收费≠已送达,不产生权益,
//   监测裁定与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与监测成因类
//   monitoringReasonClass 都相同才可比,异类/异成因逐件点名
//   incomparable 排除,合并混口径 mixed-cohorts 点名不冒充同
//   口径结论。类与成因只作标签不带价格,监测长不写死由成因类
//   标签区分。
// - 逐期登记 atRisk(期初仍在监测)/cleared(该期解除)/
//   escalated(该期升级):恒 cleared+escalated<=atRisk;首期 atRisk
//   不得超规模 size;其后 atRisk 不得超上期剩余(在险链,已解除/
//   已升级者不回流重复计数),超了逐期点名。累计解除+累计升级
//   不得超 size。逐期解除率=cleared/atRisk、升级率=
//   escalated/atRisk,atRisk 为零恒 null 不垫。声明逐期解除率与
//   重算对版,不对版逐期点名。
// - 累计解除率=累计 cleared/size、累计升级率=累计 escalated/size
//   (首次解除事件口径,非连乘);仍在监测=末完整期
//   atRisk-cleared-escalated 如实报,不冒充解除也不冒充升级。
//   censored 期率与累计恒 null。完整期前缀:period 从 0 连续不跳期,
//   一旦某期未走完(censored),其后不得再报 complete。
// - 首期解除率=第 0 期解除率单列;过半年龄=首个完整期累计解除率
//   >=0.5 的年龄,从未过半恒 null 明标 censored 不外推。最强解除期=
//   完整期解除率最大者,并列取最早并点名并列数;无完整期或解除率
//   全 null 时 null。
// - 合并曲线按年龄加权:同年龄完整队列合计再算率,不简单平均;合并
//   累计率=截至该年龄完整队列累计合计/该年龄参与队列规模合计;该
//   年龄无完整队列或 atRisk 合计为零合并逐期率恒 null。
// - 同年龄比较:比较年龄配置注入,未注入不排名;只排该年龄完整且双
//   对齐的队列,未完整/异类/异成因逐件点名排除;累计解除率高者靠
//   前,并列同名次;极差=max-min,参与不足两个恒 null。
// - 样本与成熟门:最小队列规模与最少完整期数配置注入,未配置不下
//   结论;不足 insufficient-sample/immature,曲线照报 passed 恒
//   false。逐期解除率下限、末完整期累计解除率下限、累计升级率与
//   累计未结告警率上限配置注入,未注入恒 null 不垫判定,跌破/超限
//   逐期点名,不凑线。
// - 声明合并累计解除/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希明标不冒充签名。原文标识/金额/密钥字段恒挡直接抛。
export interface LicenseMonitoringCohortV2Period {
  period: number;
  atRisk: number;
  cleared: number;
  escalated: number;
  alertsOpen?: number;
  complete: boolean;
  claimedClearanceRate?: number | null;
}

export interface LicenseMonitoringCohortV2 {
  cohortId: string;
  licenseKind: string;
  monitoringReasonClass: string;
  size: number;
  periods: LicenseMonitoringCohortV2Period[];
}

export interface LicenseMonitoringCohortV2Config {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodClearanceRate?: number;
  minFinalCumulativeClearance?: number;
  maxFinalCumulativeEscalated?: number;
  maxFinalCumulativeAlertsOpen?: number;
  compareAge?: number;
  claimedMergedCumulativeClearance?: number | null;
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

export interface LicenseMonitoringCohortV2PeriodView {
  period: number;
  atRisk: number;
  cleared: number;
  escalated: number;
  alertsOpen: number;
  stillMonitored: number;
  complete: boolean;
  clearanceRate: number | null;
  escalatedRate: number | null;
  alertsOpenRate: number | null;
  cumulativeClearance: number | null;
  cumulativeEscalated: number | null;
  cumulativeAlertsOpen: number | null;
}

export interface LicenseMonitoringCohortV2View {
  cohortId: string;
  licenseKind: string;
  monitoringReasonClass: string;
  size: number;
  periods: LicenseMonitoringCohortV2PeriodView[];
  completePeriods: number;
  firstClearanceRate: number | null;
  halfClearanceAge: number | null;
  halfClearanceCensored: boolean;
  strongestClearancePeriod: number | null;
  strongestClearanceTies: number;
  finalCumulativeClearance: number | null;
  finalCumulativeEscalated: number | null;
  finalCumulativeAlertsOpen: number | null;
  stillMonitored: number | null;
}

export interface LicenseMonitoringCohortV2Summary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseMonitoringCohortV2View[];
  merged: {
    period: number; atRisk: number; cleared: number;
    escalated: number; alertsOpen: number; cohorts: number;
    clearanceRate: number | null; escalatedRate: number | null;
    alertsOpenRate: number | null;
    cumulativeClearance: number | null;
    cumulativeEscalated: number | null;
    cumulativeAlertsOpen: number | null;
  }[];
  mergedCumulativeClearance: number | null;
  ranking: { cohortId: string; cumulativeClearance: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseMonitoringCohortV2s(
  cohorts: LicenseMonitoringCohortV2[],
  config: LicenseMonitoringCohortV2Config = {},
): LicenseMonitoringCohortV2Summary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.monitoringReasonClass) {
      throw new Error("cohortId/licenseKind/monitoringReasonClass required");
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

  const views: LicenseMonitoringCohortV2View[] = cohorts.map((c) => {
    let cumCleared = 0;
    let cumEscalated = 0;
    let cumAlertsOpen = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseMonitoringCohortV2PeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["cleared", p.cleared], ["escalated", p.escalated]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.cleared + p.escalated > p.atRisk) {
        problems.push(`${c.cohortId}:monitoring-exits-exceed-at-risk@${idx}`);
      }
      const stillMonitored = p.atRisk - p.cleared - p.escalated;
      const alertsOpen = p.alertsOpen ?? 0;
      if (!Number.isInteger(alertsOpen) || alertsOpen < 0) throw new Error(`bad alertsOpen for ${c.cohortId}@${idx}`);
      if (alertsOpen > stillMonitored) problems.push(`${c.cohortId}:alerts-open-exceed-still-monitored@${idx}`);
      prevRemaining = stillMonitored;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const clearanceRate = p.complete && p.atRisk > 0 ? p.cleared / p.atRisk : null;
      const escalatedRate = p.complete && p.atRisk > 0 ? p.escalated / p.atRisk : null;
      const alertsOpenRate = p.complete && p.atRisk > 0 ? alertsOpen / p.atRisk : null;
      if (p.claimedClearanceRate !== undefined && p.claimedClearanceRate !== null) {
        if (clearanceRate === null || Math.abs(p.claimedClearanceRate - clearanceRate) > EPS) {
          problems.push(`${c.cohortId}:claimed-clearance-rate-mismatch@${idx}`);
        }
      }
      if (config.minPeriodClearanceRate !== undefined && clearanceRate !== null
        && clearanceRate < config.minPeriodClearanceRate - EPS) {
        problems.push(`${c.cohortId}:period-clearance-rate-below-floor@${idx}`);
      }
      let cumulativeClearance: number | null = null;
      let cumulativeEscalated: number | null = null;
      let cumulativeAlertsOpen: number | null = null;
      if (p.complete) {
        cumCleared += p.cleared;
        cumEscalated += p.escalated;
        cumAlertsOpen += alertsOpen;
        if (cumCleared + cumEscalated > c.size) {
          problems.push(`${c.cohortId}:cumulative-monitoring-exits-exceed-size@${idx}`);
        }
        cumulativeClearance = cumCleared / c.size;
        cumulativeEscalated = cumEscalated / c.size;
        cumulativeAlertsOpen = cumAlertsOpen / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, cleared: p.cleared,
        escalated: p.escalated, alertsOpen, stillMonitored,
        complete: p.complete, clearanceRate, escalatedRate, alertsOpenRate,
        cumulativeClearance, cumulativeEscalated, cumulativeAlertsOpen,
      };
    });
    const completeViews = periods.filter((p) => p.complete);
    const firstClearanceRate = periods[0]?.clearanceRate ?? null;
    let halfClearanceAge: number | null = null;
    for (const p of completeViews) {
      if (p.cumulativeClearance !== null && p.cumulativeClearance >= 0.5 - EPS) { halfClearanceAge = p.period; break; }
    }
    let strongestClearancePeriod: number | null = null;
    let strongestClearanceTies = 0;
    let strongestRate = -Infinity;
    for (const p of completeViews) {
      if (p.clearanceRate === null) continue;
      if (p.clearanceRate > strongestRate + EPS) { strongestRate = p.clearanceRate; strongestClearancePeriod = p.period; strongestClearanceTies = 1; }
      else if (Math.abs(p.clearanceRate - strongestRate) <= EPS) strongestClearanceTies++;
    }
    const lastComplete = completeViews.length ? completeViews[completeViews.length - 1] : null;
    const finalCumulativeClearance = lastComplete?.cumulativeClearance ?? null;
    const finalCumulativeEscalated = lastComplete?.cumulativeEscalated ?? null;
    const finalCumulativeAlertsOpen = lastComplete?.cumulativeAlertsOpen ?? null;
    const stillMonitored = lastComplete ? lastComplete.stillMonitored : null;
    if (config.minCohortSize !== undefined && c.size < config.minCohortSize) {
      problems.push(`${c.cohortId}:insufficient-sample`);
    }
    if (config.minCompletePeriods !== undefined && completeViews.length < config.minCompletePeriods) {
      problems.push(`${c.cohortId}:immature`);
    }
    if (config.minFinalCumulativeClearance !== undefined && finalCumulativeClearance !== null
      && finalCumulativeClearance < config.minFinalCumulativeClearance - EPS) {
      problems.push(`${c.cohortId}:final-cumulative-clearance-below-floor`);
    }
    if (config.maxFinalCumulativeEscalated !== undefined && finalCumulativeEscalated !== null
      && finalCumulativeEscalated > config.maxFinalCumulativeEscalated + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-monitoring-escalated-above-ceiling`);
    }
    if (config.maxFinalCumulativeAlertsOpen !== undefined && finalCumulativeAlertsOpen !== null
      && finalCumulativeAlertsOpen > config.maxFinalCumulativeAlertsOpen + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-alerts-open-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      monitoringReasonClass: c.monitoringReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstClearanceRate,
      halfClearanceAge, halfClearanceCensored: halfClearanceAge === null,
      strongestClearancePeriod, strongestClearanceTies,
      finalCumulativeClearance, finalCumulativeEscalated, finalCumulativeAlertsOpen, stillMonitored,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.monitoringReasonClass === base.monitoringReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseMonitoringCohortV2Summary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, cleared = 0, escalated = 0, alertsOpen = 0, count = 0;
    let cumClearedTotal = 0, cumEscalatedTotal = 0, cumAlertsOpenTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; cleared += p.cleared;
        escalated += p.escalated; alertsOpen += p.alertsOpen; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumClearedTotal += q.cleared;
            cumEscalatedTotal += q.escalated;
            cumAlertsOpenTotal += q.alertsOpen;
          }
        }
      }
    }
    const clearanceRate = count > 0 && atRisk > 0 ? cleared / atRisk : null;
    const escalatedRate = count > 0 && atRisk > 0 ? escalated / atRisk : null;
    const alertsOpenRate = count > 0 && atRisk > 0 ? alertsOpen / atRisk : null;
    const cumulativeClearance = count > 0 && sizeTotal > 0 ? cumClearedTotal / sizeTotal : null;
    const cumulativeEscalated = count > 0 && sizeTotal > 0 ? cumEscalatedTotal / sizeTotal : null;
    const cumulativeAlertsOpen = count > 0 && sizeTotal > 0 ? cumAlertsOpenTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, cleared, escalated, alertsOpen, cohorts: count,
      clearanceRate, escalatedRate, alertsOpenRate, cumulativeClearance, cumulativeEscalated, cumulativeAlertsOpen,
    });
  }
  const mergedCumulativeClearance = merged.length
    ? [...merged].reverse().find((m) => m.cumulativeClearance !== null)?.cumulativeClearance ?? null
    : null;
  if (config.claimedMergedCumulativeClearance !== undefined
    && config.claimedMergedCumulativeClearance !== null) {
    if (mergedCumulativeClearance === null
      || Math.abs(config.claimedMergedCumulativeClearance - mergedCumulativeClearance) > EPS) {
      problems.push("claimed-merged-cumulative-clearance-mismatch");
    }
  }

  const ranking: LicenseMonitoringCohortV2Summary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeClearance: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.monitoringReasonClass !== base.monitoringReasonClass) {
        excluded.push(`${v.cohortId}:compare-excluded-incomparable`);
        continue;
      }
      const p = v.periods[age];
      if (!p || !p.complete || p.cumulativeClearance === null) {
        excluded.push(`${v.cohortId}:compare-excluded-incomplete`);
        continue;
      }
      entries.push({ cohortId: v.cohortId, cumulativeClearance: p.cumulativeClearance });
    }
    entries.sort((a, b) => b.cumulativeClearance - a.cumulativeClearance);
    entries.forEach((e, i) => {
      const rank = i > 0 && Math.abs(entries[i - 1].cumulativeClearance - e.cumulativeClearance) <= EPS
        ? ranking[i - 1].rank
        : i + 1;
      ranking.push({ ...e, rank });
    });
    if (entries.length >= 2) {
      rankingSpread = Math.max(...entries.map((e) => e.cumulativeClearance))
        - Math.min(...entries.map((e) => e.cumulativeClearance));
    }
  }

  const fingerprint = fnv1a(JSON.stringify(views.map((v) => [
    v.cohortId, v.licenseKind, v.monitoringReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.cleared, p.escalated, p.alertsOpen, p.complete]),
  ])));
  if (config.claimedFingerprint !== undefined && config.claimedFingerprint !== fingerprint) {
    problems.push("claimed-fingerprint-mismatch");
  }

  const gatesConfigured = config.minCohortSize !== undefined
    && config.minCompletePeriods !== undefined;
  const passed = enabled && cohorts.length > 0 && problems.length === 0 && gatesConfigured;

  return {
    enabled, delivered: false, accepted: false, price: null, chainClosed: false,
    cohorts: views, merged, mergedCumulativeClearance, ranking, rankingSpread,
    excluded, problems, fingerprint, passed,
  };
}

export function assertLicenseMonitoringCohortV2sPassed(
  cohorts: LicenseMonitoringCohortV2[],
  config: LicenseMonitoringCohortV2Config = {},
): LicenseMonitoringCohortV2Summary {
  const summary = summarizeLicenseMonitoringCohortV2s(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-monitoring-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
