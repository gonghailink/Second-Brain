// 意义引擎许可审计队列二版片 · 新功能(liudi-new-s4w158-1225)
//
// 定版口径:
// - 本片只定许可审计队列二版 license-audit-cohort-v2 口径模型,
//   不真收费、不真审计/结案/确认发现处置、不真联系被许可方、不真
//   追踪用户、不碰 D1、不部署。金额/许可密钥原文不出现不计算,
//   price=null。默认关 fail-closed。
// - 与审计片/监测队列分工:审计片管单件许可审计证据齐不齐;本片管
//   多批已进入审计(附审计范围与发现确认条件)的许可按审计年龄
//   (第几个审计期)对齐的结案曲线——逐期结案率(审计完成无重大
//   发现结案)、逐期确认发现率(发现成立转处置)、累计结案率、
//   首期结案率、何时累计结案过半、哪期结案最强、末期仍在审计
//   多少。确认发现单列分账不冒充结案;结案后再次被审计不冲抵毛
//   结案曲线,也不冒充从未结案;审计期内无发现不冒充无条件许可、
//   也不冒充从未被查。未结发现 findingsOpen 单列:发现未结者仍在
//   审计、不算结案也不算确认发现,恒 findingsOpen<=仍在审计,累计
//   未结发现率超上限注入才判定(防靠挂着未结发现冒充已结案,未结
//   不冲抵毛曲线)。判定备齐≠已真审计/结案≠已收费≠已送达,不
//   产生权益,审计裁定与会计处理不在本片。
// - 队列身份双对齐:许可类 licenseKind 与审计成因类 auditReasonClass
//   都相同才可比,异类/异成因逐件点名 incomparable 排除,合并混
//   口径 mixed-cohorts 点名。类与成因只作标签不带价格,审计长不
//   写死由成因类标签区分。
// - 逐期 atRisk/cleared/flagged 在险链:cleared+flagged<=atRisk、
//   首期不超规模、其后不超上期剩余(回流点名)、累计出口超规模
//   逐期点名;逐期结案/确认率 atRisk 零恒 null,声明结案率重算
//   对版。累计结案/确认率=累计除规模(非连乘),仍在审计单列不
//   冒充结案/确认;censored 前缀率与累计恒 null、其后 complete
//   恒挡;首期结案率单列,过半年龄未过半 censored null 不外推,
//   最强结案期并列取最早点名并列数。
// - 合并按年龄加权不简单平均;同年龄比较累计结案高靠前、并列同
//   名次、极差对版,未完整/异类/异成因排除点名。样本/成熟门未
//   配置不下结论;逐期/末期结案下限与累计确认/未结发现上限未
//   注入不垫判定,跌破/超限点名。声明合并累计结案/指纹(FNV-1a
//   明标不冒充签名)重算全等,空批恒不通过,原文标识/金额/密钥
//   恒挡。默认关 fail-closed,关着判定照常、passed 恒 false、
//   断言抛。
export interface LicenseAuditCohortV2Period {
  period: number;
  atRisk: number;
  cleared: number;
  flagged: number;
  findingsOpen?: number;
  complete: boolean;
  claimedClearanceRate?: number | null;
}

export interface LicenseAuditCohortV2 {
  cohortId: string;
  licenseKind: string;
  auditReasonClass: string;
  size: number;
  periods: LicenseAuditCohortV2Period[];
}

export interface LicenseAuditCohortV2Config {
  enabled?: boolean;
  minCohortSize?: number;
  minCompletePeriods?: number;
  minPeriodClearanceRate?: number;
  minFinalCumulativeClearance?: number;
  maxFinalCumulativeFlagged?: number;
  maxFinalCumulativeFindingsOpen?: number;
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

export interface LicenseAuditCohortV2PeriodView {
  period: number;
  atRisk: number;
  cleared: number;
  flagged: number;
  findingsOpen: number;
  stillUnderAudit: number;
  complete: boolean;
  clearanceRate: number | null;
  flaggedRate: number | null;
  findingsOpenRate: number | null;
  cumulativeClearance: number | null;
  cumulativeFlagged: number | null;
  cumulativeFindingsOpen: number | null;
}

export interface LicenseAuditCohortV2View {
  cohortId: string;
  licenseKind: string;
  auditReasonClass: string;
  size: number;
  periods: LicenseAuditCohortV2PeriodView[];
  completePeriods: number;
  firstClearanceRate: number | null;
  halfClearanceAge: number | null;
  halfClearanceCensored: boolean;
  strongestClearancePeriod: number | null;
  strongestClearanceTies: number;
  finalCumulativeClearance: number | null;
  finalCumulativeFlagged: number | null;
  finalCumulativeFindingsOpen: number | null;
  stillUnderAudit: number | null;
}

export interface LicenseAuditCohortV2Summary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cohorts: LicenseAuditCohortV2View[];
  merged: {
    period: number; atRisk: number; cleared: number;
    flagged: number; findingsOpen: number; cohorts: number;
    clearanceRate: number | null; flaggedRate: number | null;
    findingsOpenRate: number | null;
    cumulativeClearance: number | null;
    cumulativeFlagged: number | null;
    cumulativeFindingsOpen: number | null;
  }[];
  mergedCumulativeClearance: number | null;
  ranking: { cohortId: string; cumulativeClearance: number; rank: number }[];
  rankingSpread: number | null;
  excluded: string[];
  problems: string[];
  fingerprint: string;
  passed: boolean;
}

export function summarizeLicenseAuditCohortV2s(
  cohorts: LicenseAuditCohortV2[],
  config: LicenseAuditCohortV2Config = {},
): LicenseAuditCohortV2Summary {
  assertNoForbidden(cohorts, "cohorts");
  assertNoForbidden(config, "config");
  const enabled = config.enabled === true;
  const problems: string[] = [];
  const excluded: string[] = [];

  if (!Array.isArray(cohorts)) throw new Error("cohorts must be an array");
  const seen = new Set<string>();
  for (const c of cohorts) {
    if (!c.cohortId || !c.licenseKind || !c.auditReasonClass) {
      throw new Error("cohortId/licenseKind/auditReasonClass required");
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

  const views: LicenseAuditCohortV2View[] = cohorts.map((c) => {
    let cumCleared = 0;
    let cumFlagged = 0;
    let cumFindingsOpen = 0;
    let seenCensored = false;
    let prevRemaining: number | null = null;
    const periods: LicenseAuditCohortV2PeriodView[] = c.periods.map((p, idx) => {
      if (p.period !== idx) problems.push(`${c.cohortId}:period-gap@${idx}`);
      for (const [name, v] of [["atRisk", p.atRisk], ["cleared", p.cleared], ["flagged", p.flagged]] as const) {
        if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${name} for ${c.cohortId}@${idx}`);
      }
      if (idx === 0 && p.atRisk > c.size) {
        problems.push(`${c.cohortId}:at-risk-exceeds-size@${idx}`);
      }
      if (prevRemaining !== null && p.atRisk > prevRemaining) {
        problems.push(`${c.cohortId}:at-risk-chain-broken@${idx}`);
      }
      if (p.cleared + p.flagged > p.atRisk) {
        problems.push(`${c.cohortId}:audit-exits-exceed-at-risk@${idx}`);
      }
      const stillUnderAudit = p.atRisk - p.cleared - p.flagged;
      const findingsOpen = p.findingsOpen ?? 0;
      if (!Number.isInteger(findingsOpen) || findingsOpen < 0) throw new Error(`bad findingsOpen for ${c.cohortId}@${idx}`);
      if (findingsOpen > stillUnderAudit) problems.push(`${c.cohortId}:findings-open-exceed-still-under-audit@${idx}`);
      prevRemaining = stillUnderAudit;
      if (seenCensored && p.complete) problems.push(`${c.cohortId}:complete-after-censored@${idx}`);
      if (!p.complete) seenCensored = true;
      const clearanceRate = p.complete && p.atRisk > 0 ? p.cleared / p.atRisk : null;
      const flaggedRate = p.complete && p.atRisk > 0 ? p.flagged / p.atRisk : null;
      const findingsOpenRate = p.complete && p.atRisk > 0 ? findingsOpen / p.atRisk : null;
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
      let cumulativeFlagged: number | null = null;
      let cumulativeFindingsOpen: number | null = null;
      if (p.complete) {
        cumCleared += p.cleared;
        cumFlagged += p.flagged;
        cumFindingsOpen += findingsOpen;
        if (cumCleared + cumFlagged > c.size) {
          problems.push(`${c.cohortId}:cumulative-audit-exits-exceed-size@${idx}`);
        }
        cumulativeClearance = cumCleared / c.size;
        cumulativeFlagged = cumFlagged / c.size;
        cumulativeFindingsOpen = cumFindingsOpen / c.size;
      }
      return {
        period: p.period, atRisk: p.atRisk, cleared: p.cleared,
        flagged: p.flagged, findingsOpen, stillUnderAudit,
        complete: p.complete, clearanceRate, flaggedRate, findingsOpenRate,
        cumulativeClearance, cumulativeFlagged, cumulativeFindingsOpen,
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
    const finalCumulativeFlagged = lastComplete?.cumulativeFlagged ?? null;
    const finalCumulativeFindingsOpen = lastComplete?.cumulativeFindingsOpen ?? null;
    const stillUnderAudit = lastComplete ? lastComplete.stillUnderAudit : null;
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
    if (config.maxFinalCumulativeFlagged !== undefined && finalCumulativeFlagged !== null
      && finalCumulativeFlagged > config.maxFinalCumulativeFlagged + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-audit-flagged-above-ceiling`);
    }
    if (config.maxFinalCumulativeFindingsOpen !== undefined && finalCumulativeFindingsOpen !== null
      && finalCumulativeFindingsOpen > config.maxFinalCumulativeFindingsOpen + EPS) {
      problems.push(`${c.cohortId}:final-cumulative-findings-open-above-ceiling`);
    }
    return {
      cohortId: c.cohortId, licenseKind: c.licenseKind,
      auditReasonClass: c.auditReasonClass, size: c.size, periods,
      completePeriods: completeViews.length, firstClearanceRate,
      halfClearanceAge, halfClearanceCensored: halfClearanceAge === null,
      strongestClearancePeriod, strongestClearanceTies,
      finalCumulativeClearance, finalCumulativeFlagged, finalCumulativeFindingsOpen, stillUnderAudit,
    };
  });

  const base = views[0];
  const comparable = base
    ? views.filter((v) => {
        const ok = v.licenseKind === base.licenseKind
          && v.auditReasonClass === base.auditReasonClass;
        if (!ok) excluded.push(`${v.cohortId}:incomparable`);
        return ok;
      })
    : [];
  if (base && comparable.length !== views.length) problems.push("mixed-cohorts");

  const maxPeriods = comparable.reduce((m, v) => Math.max(m, v.periods.length), 0);
  const merged: LicenseAuditCohortV2Summary["merged"] = [];
  for (let age = 0; age < maxPeriods; age++) {
    let atRisk = 0, cleared = 0, flagged = 0, findingsOpen = 0, count = 0;
    let cumClearedTotal = 0, cumFlaggedTotal = 0, cumFindingsOpenTotal = 0, sizeTotal = 0;
    for (const v of comparable) {
      const p = v.periods[age];
      if (p && p.complete) {
        atRisk += p.atRisk; cleared += p.cleared;
        flagged += p.flagged; findingsOpen += p.findingsOpen; count++;
        sizeTotal += v.size;
        for (const q of v.periods.slice(0, age + 1)) {
          if (q.complete) {
            cumClearedTotal += q.cleared;
            cumFlaggedTotal += q.flagged;
            cumFindingsOpenTotal += q.findingsOpen;
          }
        }
      }
    }
    const clearanceRate = count > 0 && atRisk > 0 ? cleared / atRisk : null;
    const flaggedRate = count > 0 && atRisk > 0 ? flagged / atRisk : null;
    const findingsOpenRate = count > 0 && atRisk > 0 ? findingsOpen / atRisk : null;
    const cumulativeClearance = count > 0 && sizeTotal > 0 ? cumClearedTotal / sizeTotal : null;
    const cumulativeFlagged = count > 0 && sizeTotal > 0 ? cumFlaggedTotal / sizeTotal : null;
    const cumulativeFindingsOpen = count > 0 && sizeTotal > 0 ? cumFindingsOpenTotal / sizeTotal : null;
    merged.push({
      period: age, atRisk, cleared, flagged, findingsOpen, cohorts: count,
      clearanceRate, flaggedRate, findingsOpenRate, cumulativeClearance, cumulativeFlagged, cumulativeFindingsOpen,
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

  const ranking: LicenseAuditCohortV2Summary["ranking"] = [];
  let rankingSpread: number | null = null;
  if (config.compareAge !== undefined && base) {
    const age = config.compareAge;
    const entries: { cohortId: string; cumulativeClearance: number }[] = [];
    for (const v of views) {
      if (v.licenseKind !== base.licenseKind
        || v.auditReasonClass !== base.auditReasonClass) {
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
    v.cohortId, v.licenseKind, v.auditReasonClass, v.size,
    v.periods.map((p) => [p.period, p.atRisk, p.cleared, p.flagged, p.findingsOpen, p.complete]),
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

export function assertLicenseAuditCohortV2sPassed(
  cohorts: LicenseAuditCohortV2[],
  config: LicenseAuditCohortV2Config = {},
): LicenseAuditCohortV2Summary {
  const summary = summarizeLicenseAuditCohortV2s(cohorts, config);
  if (!summary.passed) {
    throw new Error(`license-audit-cohort not passed: ${summary.problems.join(",") || "disabled-or-ungated"}`);
  }
  return summary;
}
