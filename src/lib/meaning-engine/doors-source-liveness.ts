// 意义引擎源存活口径 · 真接线新功能片 (liudi-new-s2w110-1225, 2026-12-25)
//
// 管"一扇源在长时窗里还算不算活着、沉默多久算失联、失联多久
// 才许宣称疑似死亡、死亡/退役之后又冒出信号算什么、复活要什
// 么证据":与探活片分工——探活管分钟级连通探针的当前状态
// (alive/degraded/down),本片管小时/天级存活信号的生命状态
// (live/silent/presumed-dead/retired),探活 ok 不等于长期存活
// 已证,长期有信号也不等于这一刻连通;与健康分分工——健康分管
// 多维打分定级,本片只答活没活;与退役/维护分工——那两片管
// 计划内下线与作业,本片管计划外沉默的判读,退役登记只作终态
// 输入消费,不自己退役任何源。
// - 信号四类固定登记:heartbeat(心跳)/data-arrival(数据到达)/
//   catalog-readback(目录卡读回)/registry-check(注册表核对),
//   种类外直接抛不自创;信号只认带证据的登记,无证据信号不
//   计入存活,不拿"听说还活着"垫数。
// - 沉默分级带迟滞:最近信号距今未超 silentAfterHours(可配)
//   判 live;超沉默线未超 presumedDeadAfterHours(可配,须大于
//   沉默线)判 silent——沉默≠死亡,不一沉默就报死;超疑似死亡
//   线判 presumed-dead,且只许称"疑似",本片永不宣称确认死亡,
//   确认死亡须指挥官裁定另账。无任何信号判
//   unknown-no-evidence,没信号≠活着也≠死了。
// - 信号多样性:窗口内只有单一信号种类判 single-signal 并恒
//   不通过——只剩心跳没有数据到达的源可能是僵尸进程在打卡,
//   不许按 live 放行;种类数如实报 signalKinds,不垫。
// - 节律账:相邻信号间隔超 expectedIntervalHours*gapFactor
//   (可配)逐段点名 silenceGaps,长沉默段不许被最后一次信号
//   洗掉;同刻重复信号逐件点名 duplicate-instant 不双计。
// - 终态与僵尸信号:登记退役(retiredAt+批准证据)后判
//   retired,退役后出现的信号逐件点名 zombieSignals 并恒不
//   通过——退役了还来数据,要么退役登记错了要么源没真停,
//   须先对账不许悄悄当活源用;退役无批准证据点名
//   retirement-unproven,不采信自报退役。疑似死亡后信号恢复
//   判 resurrecting,须恢复后信号数达 resurrectionSignals
//   (可配)且含 data-arrival 才回 live,一次心跳不冒充复活。
// - 时钟账:信号时刻在未来直接抛;信号登记时刻(registeredAt)
//   早于信号时刻逐件点名 clock-inconsistent,不采信时序矛盾
//   的登记;登记延迟超 maxRegistrationLagHours(可配)逐件点名
//   lateRegistrations,迟登记的旧信号不证明现在活着。
// - 证据必填防双计:sourceId+evidenceRef 必填,每条信号
//   signalId+evidenceRef 必填,signalId 重复直接抛;信号的
//   sourceId 与本源不一致直接抛,不串源借信号。
// - 参数全可配不写死:默认值只是口径起点不冒充定版数值;
//   坏阈值/坏节律/坏复活数直接抛,presumedDeadAfterHours 须
//   严格大于 silentAfterHours,gapFactor 须大于 1,
//   resurrectionSignals 须不小于 2(单信号不判复活)。
// - 汇总覆盖:分母未注入覆盖率恒 null 不垫;空集恒不通过;
//   live 且无挡因才计入 liveSources,silent/presumed-dead/
//   resurrecting/retired/unknown 逐源点名不混称。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   (状态/沉默时长/僵尸信号照常点名)但 passed 恒 false、
//   fetchAllowed 恒 false、断言恒抛,不垫放行。
// - 本片只判读存活不真抓、不真探、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进存活账
//   冒充实测。

export type SourceLivenessSignalKind =
  | "heartbeat"
  | "data-arrival"
  | "catalog-readback"
  | "registry-check";

export interface SourceLivenessSignal {
  signalId: string;
  sourceId?: string;
  kind: SourceLivenessSignalKind;
  signaledAt: string;
  registeredAt?: string;
  evidenceRef: string;
}

export interface SourceLivenessInput {
  sourceId: string;
  evidenceRef: string;
  signals: SourceLivenessSignal[];
  retiredAt?: string;
  retirementApprovalRef?: string;
}

export interface SourceLivenessOptions {
  now: string;
  enabled?: boolean;
  silentAfterHours?: number;
  presumedDeadAfterHours?: number;
  expectedIntervalHours?: number;
  gapFactor?: number;
  resurrectionSignals?: number;
  maxRegistrationLagHours?: number;
}

export type SourceLivenessStatus =
  | "live"
  | "silent"
  | "presumed-dead"
  | "resurrecting"
  | "retired"
  | "unknown-no-evidence";

export interface SourceLivenessVerdict {
  sourceId: string;
  status: SourceLivenessStatus;
  signalCount: number;
  signalKinds: SourceLivenessSignalKind[];
  lastSignaledAt: string | null;
  silenceHours: number | null;
  silenceGaps: Array<{ from: string; to: string; gapHours: number }>;
  duplicateInstants: string[];
  zombieSignals: string[];
  clockInconsistent: string[];
  lateRegistrations: string[];
  blockers: string[];
  fetchAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const KINDS: ReadonlySet<string> = new Set([
  "heartbeat",
  "data-arrival",
  "catalog-readback",
  "registry-check",
]);

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`doors-source-liveness: bad ${field} time`);
  return t;
}

function requirePositive(value: number, field: string): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`doors-source-liveness: bad ${field}`);
  }
  return value;
}

export function evaluateSourceLiveness(
  input: SourceLivenessInput,
  options: SourceLivenessOptions,
): SourceLivenessVerdict {
  if (!input.sourceId?.trim()) throw new Error("doors-source-liveness: sourceId required");
  if (!input.evidenceRef?.trim()) throw new Error("doors-source-liveness: evidenceRef required");
  if (!Array.isArray(input.signals)) {
    throw new Error("doors-source-liveness: signals must be array");
  }
  const now = parseTime(options.now, "now");
  const enabled = options.enabled ?? false;
  const silentAfterHours = requirePositive(options.silentAfterHours ?? 26, "silentAfterHours");
  const presumedDeadAfterHours = requirePositive(
    options.presumedDeadAfterHours ?? 24 * 7,
    "presumedDeadAfterHours",
  );
  if (presumedDeadAfterHours <= silentAfterHours) {
    throw new Error("doors-source-liveness: presumedDeadAfterHours must exceed silentAfterHours");
  }
  const expectedIntervalHours = requirePositive(
    options.expectedIntervalHours ?? 24,
    "expectedIntervalHours",
  );
  const gapFactor = options.gapFactor ?? 2;
  if (!Number.isFinite(gapFactor) || gapFactor <= 1) {
    throw new Error("doors-source-liveness: bad gapFactor");
  }
  const resurrectionSignals = options.resurrectionSignals ?? 3;
  if (!Number.isInteger(resurrectionSignals) || resurrectionSignals < 2) {
    throw new Error("doors-source-liveness: bad resurrectionSignals");
  }
  const maxRegistrationLagHours = requirePositive(
    options.maxRegistrationLagHours ?? 48,
    "maxRegistrationLagHours",
  );

  const retiredAt =
    input.retiredAt === undefined ? null : parseTime(input.retiredAt, "retiredAt");
  if (retiredAt !== null && retiredAt > now) {
    throw new Error("doors-source-liveness: retiredAt in future");
  }

  const seen = new Set<string>();
  const rows = input.signals.map((s) => {
    if (!s.signalId?.trim()) throw new Error("doors-source-liveness: signalId required");
    if (seen.has(s.signalId)) {
      throw new Error(`doors-source-liveness: duplicate signalId ${s.signalId}`);
    }
    seen.add(s.signalId);
    if (!s.evidenceRef?.trim()) {
      throw new Error(`doors-source-liveness: signal ${s.signalId} evidenceRef required`);
    }
    if (s.sourceId !== undefined && s.sourceId !== input.sourceId) {
      throw new Error(`doors-source-liveness: signal ${s.signalId} sourceId mismatch`);
    }
    if (!KINDS.has(s.kind)) {
      throw new Error(`doors-source-liveness: bad kind ${String(s.kind)}`);
    }
    const at = parseTime(s.signaledAt, "signaledAt");
    if (at > now) throw new Error(`doors-source-liveness: signal ${s.signalId} in future`);
    const registeredAt =
      s.registeredAt === undefined ? null : parseTime(s.registeredAt, "registeredAt");
    if (registeredAt !== null && registeredAt > now) {
      throw new Error(`doors-source-liveness: signal ${s.signalId} registeredAt in future`);
    }
    return { ...s, at, registeredAt };
  });
  rows.sort((a, b) => a.at - b.at || a.signalId.localeCompare(b.signalId));

  const blockers: string[] = [];
  const zombieSignals: string[] = [];
  const clockInconsistent: string[] = [];
  const lateRegistrations: string[] = [];
  for (const r of rows) {
    if (retiredAt !== null && r.at > retiredAt) zombieSignals.push(r.signalId);
    if (r.registeredAt !== null) {
      if (r.registeredAt < r.at) clockInconsistent.push(r.signalId);
      else if ((r.registeredAt - r.at) / 3600000 > maxRegistrationLagHours) {
        lateRegistrations.push(r.signalId);
      }
    }
  }
  if (zombieSignals.length) blockers.push("zombie-signal-after-retirement");
  if (clockInconsistent.length) blockers.push("clock-inconsistent");
  if (lateRegistrations.length) blockers.push("late-registration");
  if (retiredAt !== null && !input.retirementApprovalRef?.trim()) {
    blockers.push("retirement-unproven");
  }

  const silenceGaps: SourceLivenessVerdict["silenceGaps"] = [];
  const duplicateInstants: string[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const gapHours = (rows[i].at - rows[i - 1].at) / 3600000;
    if (gapHours === 0) duplicateInstants.push(rows[i].signalId);
    else if (gapHours > expectedIntervalHours * gapFactor) {
      silenceGaps.push({ from: rows[i - 1].signaledAt, to: rows[i].signaledAt, gapHours });
    }
  }
  if (duplicateInstants.length) blockers.push("duplicate-instant");
  if (silenceGaps.length) blockers.push("silence-gap");

  const signalKinds = [...new Set(rows.map((r) => r.kind))].sort() as SourceLivenessSignalKind[];
  const last = rows.length ? rows[rows.length - 1] : null;
  const silenceHours = last ? (now - last.at) / 3600000 : null;

  // 疑似死亡史:任一相邻间隔(或尾部沉默)超疑似死亡线,且其后已有信号恢复。
  let hadPresumedDeadGap = false;
  let signalsAfterGap = 0;
  let dataArrivalAfterGap = false;
  for (let i = 1; i < rows.length; i += 1) {
    const gapHours = (rows[i].at - rows[i - 1].at) / 3600000;
    if (gapHours > presumedDeadAfterHours) {
      hadPresumedDeadGap = true;
      signalsAfterGap = rows.length - i;
      dataArrivalAfterGap = rows.slice(i).some((r) => r.kind === "data-arrival");
    }
  }

  let status: SourceLivenessStatus;
  if (retiredAt !== null && input.retirementApprovalRef?.trim()) {
    status = "retired";
    blockers.push("retired");
  } else if (!last || silenceHours === null) {
    status = "unknown-no-evidence";
    blockers.push("unknown-no-evidence");
  } else if (silenceHours > presumedDeadAfterHours) {
    status = "presumed-dead";
    blockers.push("presumed-dead-silence");
  } else if (silenceHours > silentAfterHours) {
    status = "silent";
    blockers.push("silent");
  } else if (
    hadPresumedDeadGap &&
    (signalsAfterGap < resurrectionSignals || !dataArrivalAfterGap)
  ) {
    status = "resurrecting";
    blockers.push("resurrection-unproven");
  } else {
    status = "live";
  }
  if (status === "live" && signalKinds.length < 2) blockers.push("single-signal-kind");

  const passed = enabled && status === "live" && blockers.length === 0;
  return {
    sourceId: input.sourceId,
    status,
    signalCount: rows.length,
    signalKinds,
    lastSignaledAt: last ? last.signaledAt : null,
    silenceHours,
    silenceGaps,
    duplicateInstants,
    zombieSignals,
    clockInconsistent,
    lateRegistrations,
    blockers,
    fetchAllowed: passed,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface SourceLivenessSummary {
  total: number;
  byStatus: Record<SourceLivenessStatus, number>;
  liveSources: string[];
  notLiveSources: string[];
  coverageDenominator: number | null;
  coverageRatio: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function summarizeSourceLiveness(
  inputs: SourceLivenessInput[],
  options: SourceLivenessOptions & { expectedSources?: number },
): SourceLivenessSummary {
  if (!Array.isArray(inputs)) throw new Error("doors-source-liveness: inputs must be array");
  const seen = new Set<string>();
  const byStatus: Record<SourceLivenessStatus, number> = {
    live: 0,
    silent: 0,
    "presumed-dead": 0,
    resurrecting: 0,
    retired: 0,
    "unknown-no-evidence": 0,
  };
  const liveSources: string[] = [];
  const notLiveSources: string[] = [];
  let allPassed = inputs.length > 0;
  for (const input of inputs) {
    if (seen.has(input.sourceId)) {
      throw new Error(`doors-source-liveness: duplicate sourceId ${input.sourceId}`);
    }
    seen.add(input.sourceId);
    const v = evaluateSourceLiveness(input, options);
    byStatus[v.status] += 1;
    if (v.status === "live" && v.blockers.length === 0) liveSources.push(v.sourceId);
    else notLiveSources.push(v.sourceId);
    if (!v.passed) allPassed = false;
  }
  const denominator =
    options.expectedSources !== undefined &&
    Number.isInteger(options.expectedSources) &&
    options.expectedSources > 0
      ? options.expectedSources
      : null;
  if (options.expectedSources !== undefined && denominator === null) {
    throw new Error("doors-source-liveness: bad expectedSources");
  }
  return {
    total: inputs.length,
    byStatus,
    liveSources,
    notLiveSources,
    coverageDenominator: denominator,
    coverageRatio: denominator === null ? null : inputs.length / denominator,
    passed: allPassed && (denominator === null || inputs.length >= denominator),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceLive(
  input: SourceLivenessInput,
  options: SourceLivenessOptions,
): SourceLivenessVerdict {
  const v = evaluateSourceLiveness(input, options);
  if (!v.passed) {
    throw new Error(
      `doors-source-liveness: source ${v.sourceId} not live (${v.status}: ${v.blockers.join(",") || "disabled"})`,
    );
  }
  return v;
}
