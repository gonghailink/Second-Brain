// 意义引擎源探活口径 · 真接线新功能片 (liudi-new-s2w109-1225, 2026-12-25)
//
// 管"一扇源现在活没活、探活证据够不够新、连败到什么程度判
// 宕机、恢复要连成几次才算活、探活有没有按节律在跑、是不是
// 在抖动":与健康分分工——健康分管多维打分定级,本片只答探活
// 这一问的当前状态;与熔断/退避分工——那两片管失败后停不停、
// 等多久,本片只产出 alive/degraded/down/recovering/stale 的
// 判读供它们消费,不自己停抓也不自己重试;与维护/黑窗分工——
// 那两片管计划内不可用,本片管计划外探到的死活,维护期探活
// 失败不许在本片洗白,调用方须先过维护/黑窗账再喂本片。
// - 探活种类三类固定登记:connectivity(连通)/schema(结构)/
//   freshness(新鲜度),种类外直接抛不自创;schema-mismatch
//   结果只许出现在 schema 探活,出现在其它种类逐件点名
//   outcome-kind-mismatch,不拿连通探活冒充结构核验。
// - 结果六类固定登记:ok/timeout/http-error/schema-mismatch/
//   auth-rejected/dns-error,结果外直接抛。ok 带状态码时状态
//   码须 2xx,失败结果带 2xx 状态码逐件点名
//   status-outcome-inconsistent,不采信自相矛盾的探活记录。
// - 连败判宕带迟滞:尾部连续失败达 downThreshold(可配)判
//   down;尾部有失败但未达阈值判 degraded,不一失败就报宕
//   也不连败了还报活。宕机后恢复须尾部连续 ok 达
//   recoverySuccesses(可配)才判 alive,未达判 recovering——
//   一次探通不冒充已恢复,防抖动期反复翻牌。
// - 新鲜度硬门:最近一次探活距今超 staleAfterMinutes(可配)
//   判 stale——旧探活证明不了现在活着,stale 时 passed 与
//   fetchAllowed 恒 false;无任何探活登记判
//   unknown-no-evidence,没探过≠活着。未来时刻探活直接抛。
// - 节律账:相邻探活间隔超 intervalMinutes*gapFactor(可配)
//   逐段点名 missedProbeGaps,探活停摆不许靠最后一次 ok
//   一直冒充活着;间隔为零/倒置(同刻重复探)逐件点名
//   duplicate-instant,不双计同刻探活刷连成数。
// - 抖动账:窗口内 ok↔失败翻转次数超 flapThreshold(可配)
//   判 flapping 并恒不通过——一会儿活一会儿死的源不许按
//   alive 放行抓取,须先稳住再判。
// - 延迟账:ok 探活延迟超 latencyLimitMs(可配)逐件点名
//   slowProbes 并判 degraded;ok 未登记延迟明标
//   latencyUnregistered 计数,不垫延迟判定;失败探活带延迟
//   不计入慢探活(失败本身已是挡因)。
// - 鉴权拒绝单独点名:auth-rejected 出现即点名 authRejected
//   并恒不通过——凭证/许可问题不许靠重试探活洗掉,须走
//   许可/凭证账处理后再探;本片不持凭证、不真探。
// - 证据必填防双计:sourceId+evidenceRef 必填,每条探活
//   probeId+evidenceRef 必填,probeId 重复直接抛;探活记录
//   的 sourceId 与本源不一致直接抛,不串源借探活。
// - 参数全可配不写死:默认值只是口径起点不冒充定版数值;
//   坏阈值/坏间隔/坏新鲜度/坏延迟上限直接抛,downThreshold
//   须不小于 2(单次失败不判宕),recoverySuccesses 须不
//   小于 1,gapFactor 须大于 1。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   (状态/连败数/抖动/节律照常点名)但 passed 恒 false、
//   fetchAllowed 恒 false、断言恒抛,不垫放行。
// - 本片只判读探活不真抓、不真探、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进探活账
//   冒充实测。

export type SourceProbeKind = "connectivity" | "schema" | "freshness";
export type SourceProbeOutcome =
  | "ok"
  | "timeout"
  | "http-error"
  | "schema-mismatch"
  | "auth-rejected"
  | "dns-error";

export interface SourceProbeRecord {
  probeId: string;
  sourceId?: string;
  kind: SourceProbeKind;
  outcome: SourceProbeOutcome;
  probedAt: string;
  evidenceRef: string;
  latencyMs?: number;
  statusCode?: number;
}

export interface SourceProbeInput {
  sourceId: string;
  evidenceRef: string;
  probes: SourceProbeRecord[];
}

export interface SourceProbeOptions {
  now: string;
  enabled?: boolean;
  downThreshold?: number;
  recoverySuccesses?: number;
  staleAfterMinutes?: number;
  intervalMinutes?: number;
  gapFactor?: number;
  flapThreshold?: number;
  latencyLimitMs?: number;
}

export type SourceProbeStatus =
  | "alive"
  | "degraded"
  | "down"
  | "recovering"
  | "stale"
  | "unknown-no-evidence";

export interface SourceProbeVerdict {
  sourceId: string;
  status: SourceProbeStatus;
  probeCount: number;
  lastProbedAt: string | null;
  lastOutcome: SourceProbeOutcome | null;
  consecutiveFailures: number;
  consecutiveSuccesses: number;
  flapCount: number;
  flapping: boolean;
  missedProbeGaps: Array<{ from: string; to: string; gapMinutes: number }>;
  duplicateInstants: string[];
  slowProbes: string[];
  latencyUnregistered: number;
  authRejected: string[];
  outcomeKindMismatch: string[];
  statusOutcomeInconsistent: string[];
  blockers: string[];
  fetchAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const KINDS: ReadonlySet<string> = new Set(["connectivity", "schema", "freshness"]);
const OUTCOMES: ReadonlySet<string> = new Set([
  "ok",
  "timeout",
  "http-error",
  "schema-mismatch",
  "auth-rejected",
  "dns-error",
]);

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`doors-source-probe: bad ${field} time`);
  return t;
}

function requirePositiveInt(value: number, field: string, min: number): number {
  if (!Number.isInteger(value) || value < min) {
    throw new Error(`doors-source-probe: bad ${field}`);
  }
  return value;
}

export function evaluateSourceProbe(
  input: SourceProbeInput,
  options: SourceProbeOptions,
): SourceProbeVerdict {
  if (!input.sourceId?.trim()) throw new Error("doors-source-probe: sourceId required");
  if (!input.evidenceRef?.trim()) throw new Error("doors-source-probe: evidenceRef required");
  if (!Array.isArray(input.probes)) throw new Error("doors-source-probe: probes must be array");
  const now = parseTime(options.now, "now");
  const enabled = options.enabled ?? false;
  const downThreshold = requirePositiveInt(options.downThreshold ?? 3, "downThreshold", 2);
  const recoverySuccesses = requirePositiveInt(
    options.recoverySuccesses ?? 2,
    "recoverySuccesses",
    1,
  );
  const staleAfterMinutes = options.staleAfterMinutes ?? 30;
  if (!Number.isFinite(staleAfterMinutes) || staleAfterMinutes <= 0) {
    throw new Error("doors-source-probe: bad staleAfterMinutes");
  }
  const intervalMinutes = options.intervalMinutes ?? 10;
  if (!Number.isFinite(intervalMinutes) || intervalMinutes <= 0) {
    throw new Error("doors-source-probe: bad intervalMinutes");
  }
  const gapFactor = options.gapFactor ?? 2;
  if (!Number.isFinite(gapFactor) || gapFactor <= 1) {
    throw new Error("doors-source-probe: bad gapFactor");
  }
  const flapThreshold = requirePositiveInt(options.flapThreshold ?? 4, "flapThreshold", 1);
  const latencyLimitMs = options.latencyLimitMs ?? 5000;
  if (!Number.isFinite(latencyLimitMs) || latencyLimitMs <= 0) {
    throw new Error("doors-source-probe: bad latencyLimitMs");
  }

  const seen = new Set<string>();
  const rows = input.probes.map((p) => {
    if (!p.probeId?.trim()) throw new Error("doors-source-probe: probeId required");
    if (seen.has(p.probeId)) throw new Error(`doors-source-probe: duplicate probeId ${p.probeId}`);
    seen.add(p.probeId);
    if (!p.evidenceRef?.trim()) {
      throw new Error(`doors-source-probe: probe ${p.probeId} evidenceRef required`);
    }
    if (p.sourceId !== undefined && p.sourceId !== input.sourceId) {
      throw new Error(`doors-source-probe: probe ${p.probeId} sourceId mismatch`);
    }
    if (!KINDS.has(p.kind)) throw new Error(`doors-source-probe: bad kind ${String(p.kind)}`);
    if (!OUTCOMES.has(p.outcome)) {
      throw new Error(`doors-source-probe: bad outcome ${String(p.outcome)}`);
    }
    const at = parseTime(p.probedAt, "probedAt");
    if (at > now) throw new Error(`doors-source-probe: probe ${p.probeId} in future`);
    if (p.latencyMs !== undefined && (!Number.isFinite(p.latencyMs) || p.latencyMs < 0)) {
      throw new Error(`doors-source-probe: probe ${p.probeId} bad latencyMs`);
    }
    if (
      p.statusCode !== undefined &&
      (!Number.isInteger(p.statusCode) || p.statusCode < 100 || p.statusCode > 599)
    ) {
      throw new Error(`doors-source-probe: probe ${p.probeId} bad statusCode`);
    }
    return { ...p, at };
  });
  rows.sort((a, b) => a.at - b.at || a.probeId.localeCompare(b.probeId));

  const blockers: string[] = [];
  const outcomeKindMismatch: string[] = [];
  const statusOutcomeInconsistent: string[] = [];
  const authRejected: string[] = [];
  const slowProbes: string[] = [];
  let latencyUnregistered = 0;
  for (const r of rows) {
    if (r.outcome === "schema-mismatch" && r.kind !== "schema") {
      outcomeKindMismatch.push(r.probeId);
    }
    if (r.statusCode !== undefined) {
      const is2xx = r.statusCode >= 200 && r.statusCode <= 299;
      if ((r.outcome === "ok") !== is2xx) statusOutcomeInconsistent.push(r.probeId);
    }
    if (r.outcome === "auth-rejected") authRejected.push(r.probeId);
    if (r.outcome === "ok") {
      if (r.latencyMs === undefined) latencyUnregistered += 1;
      else if (r.latencyMs > latencyLimitMs) slowProbes.push(r.probeId);
    }
  }
  if (outcomeKindMismatch.length) blockers.push("outcome-kind-mismatch");
  if (statusOutcomeInconsistent.length) blockers.push("status-outcome-inconsistent");
  if (authRejected.length) blockers.push("auth-rejected");

  const missedProbeGaps: SourceProbeVerdict["missedProbeGaps"] = [];
  const duplicateInstants: string[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const gapMinutes = (rows[i].at - rows[i - 1].at) / 60000;
    if (gapMinutes === 0) duplicateInstants.push(rows[i].probeId);
    else if (gapMinutes > intervalMinutes * gapFactor) {
      missedProbeGaps.push({
        from: rows[i - 1].probedAt,
        to: rows[i].probedAt,
        gapMinutes,
      });
    }
  }
  if (duplicateInstants.length) blockers.push("duplicate-instant");
  if (missedProbeGaps.length) blockers.push("missed-probe-gap");

  let flapCount = 0;
  for (let i = 1; i < rows.length; i += 1) {
    if ((rows[i].outcome === "ok") !== (rows[i - 1].outcome === "ok")) flapCount += 1;
  }
  const flapping = flapCount > flapThreshold;
  if (flapping) blockers.push("flapping");

  let consecutiveFailures = 0;
  for (let i = rows.length - 1; i >= 0 && rows[i].outcome !== "ok"; i -= 1) {
    consecutiveFailures += 1;
  }
  let consecutiveSuccesses = 0;
  for (let i = rows.length - 1; i >= 0 && rows[i].outcome === "ok"; i -= 1) {
    consecutiveSuccesses += 1;
  }
  // 尾部连成之前是否出现过达阈值的连败(宕机史):有则恢复须连成达标。
  let hadDownStreak = false;
  let run = 0;
  for (let i = 0; i < rows.length - consecutiveSuccesses; i += 1) {
    run = rows[i].outcome === "ok" ? 0 : run + 1;
    if (run >= downThreshold) hadDownStreak = true;
  }

  const last = rows.length ? rows[rows.length - 1] : null;
  let status: SourceProbeStatus;
  if (!last) {
    status = "unknown-no-evidence";
    blockers.push("unknown-no-evidence");
  } else if (now - last.at > staleAfterMinutes * 60000) {
    status = "stale";
    blockers.push("stale-probe");
  } else if (consecutiveFailures >= downThreshold) {
    status = "down";
    blockers.push("consecutive-failures-down");
  } else if (consecutiveFailures > 0) {
    status = "degraded";
    blockers.push("recent-probe-failure");
  } else if (hadDownStreak && consecutiveSuccesses < recoverySuccesses) {
    status = "recovering";
    blockers.push("recovery-unproven");
  } else if (slowProbes.includes(last.probeId)) {
    status = "degraded";
    blockers.push("slow-probe");
  } else {
    status = "alive";
  }
  const passed = enabled && status === "alive" && blockers.length === 0;
  return {
    sourceId: input.sourceId,
    status,
    probeCount: rows.length,
    lastProbedAt: last ? last.probedAt : null,
    lastOutcome: last ? last.outcome : null,
    consecutiveFailures,
    consecutiveSuccesses,
    flapCount,
    flapping,
    missedProbeGaps,
    duplicateInstants,
    slowProbes,
    latencyUnregistered,
    authRejected,
    outcomeKindMismatch,
    statusOutcomeInconsistent,
    blockers,
    fetchAllowed: passed,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface SourceProbeSummary {
  total: number;
  byStatus: Record<SourceProbeStatus, number>;
  aliveSources: string[];
  notAliveSources: string[];
  coverageDenominator: number | null;
  coverageRatio: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function summarizeSourceProbes(
  inputs: SourceProbeInput[],
  options: SourceProbeOptions & { expectedSources?: number },
): SourceProbeSummary {
  if (!Array.isArray(inputs)) throw new Error("doors-source-probe: inputs must be array");
  const seen = new Set<string>();
  const byStatus: Record<SourceProbeStatus, number> = {
    alive: 0,
    degraded: 0,
    down: 0,
    recovering: 0,
    stale: 0,
    "unknown-no-evidence": 0,
  };
  const aliveSources: string[] = [];
  const notAliveSources: string[] = [];
  let allPassed = inputs.length > 0;
  for (const input of inputs) {
    if (seen.has(input.sourceId)) {
      throw new Error(`doors-source-probe: duplicate sourceId ${input.sourceId}`);
    }
    seen.add(input.sourceId);
    const v = evaluateSourceProbe(input, options);
    byStatus[v.status] += 1;
    if (v.status === "alive" && v.blockers.length === 0) aliveSources.push(v.sourceId);
    else notAliveSources.push(v.sourceId);
    if (!v.passed) allPassed = false;
  }
  const denominator =
    options.expectedSources !== undefined &&
    Number.isInteger(options.expectedSources) &&
    options.expectedSources > 0
      ? options.expectedSources
      : null;
  if (options.expectedSources !== undefined && denominator === null) {
    throw new Error("doors-source-probe: bad expectedSources");
  }
  return {
    total: inputs.length,
    byStatus,
    aliveSources,
    notAliveSources,
    coverageDenominator: denominator,
    coverageRatio: denominator === null ? null : inputs.length / denominator,
    passed: allPassed && (denominator === null || inputs.length >= denominator),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceProbeAlive(
  input: SourceProbeInput,
  options: SourceProbeOptions,
): SourceProbeVerdict {
  const v = evaluateSourceProbe(input, options);
  if (!v.passed) {
    throw new Error(
      `doors-source-probe: source ${v.sourceId} not alive (${v.status}: ${v.blockers.join(",") || "disabled"})`,
    );
  }
  return v;
}
