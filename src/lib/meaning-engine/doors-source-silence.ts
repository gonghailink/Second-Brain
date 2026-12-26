// 意义引擎源沉默口径 · 真接线新功能片 (liudi-new-s2w111-1225, 2026-12-25)
//
// 管"一扇源该来数据却没来,到底是哪一种沉默、能不能解释、
// 该升级到哪一级":与存活片分工——存活管小时/天级生命状态
// (live/silent/presumed-dead),本片管预期到达节律下的沉默
// 判读(预期时刻+宽限、错过几次预期、数据沉默还是全沉默还
// 是遥测沉默、计划内沉默算不算解释、观察者自己宕机时能不能
// 下结论、沉默升级与确认、反复沉默),存活 live 不等于没错过
// 预期,沉默也不等于死亡;与维护/黑窗分工——那两片管计划内
// 作业与禁抓时段本身,本片只消费计划窗口判断沉默是否被解释,
// 窗口过期后尾巴照样算未解释沉默;与探活分工——探活管连通,
// 心跳还在但数据不来是 data-silent,不许拿心跳冒充数据在流。
// - 预期节律:最后一次有效数据到达 + expectedIntervalHours
//   (可配)为预期时刻,再加 graceHours(可配)宽限;宽限内判
//   within-grace,超宽限判沉默并算 missedExpectedCount(错过
//   几次预期逐数报,不垫);无任何有效数据判
//   unknown-no-evidence,没数据≠沉默已证也≠在流。零记录到达
//   不算有效数据:空包到达逐件点名 emptyArrivals,最后有效数
//   据之后还有空包恒挡,不拿空包洗沉默。
// - 沉默分型:心跳新鲜但数据超宽限判 data-silent(上游空转/
//   停更);数据与心跳都超线判 full-silent;数据在流但心跳超
//   heartbeatSilentAfterHours(可配)判 telemetry-silent(看不
//   见它,不是它没数据);无心跳登记时明标 heartbeat-unknown
//   不冒充全沉默。分渠道账:主源在流但有渠道超宽限判
//   partial-silence 并逐渠道点名 silentChannels,部分沉默不
//   许被主源在流盖住。
// - 解释账:计划沉默窗口(maintenance/blackout/holiday/
//   retirement 四类固定登记)须批准证据且覆盖宽限终点到现在
//   才判 explained-silence,无批准不采信自报计划;窗口已结束
//   但沉默还在,逐件点名 expiredPlannedSilences,过期解释不
//   续命。观察者宕机窗口与沉默期重叠且恢复未满宽限判
//   indeterminate-observer-outage——观察者自己瞎了的时候不
//   许宣称源沉默,也不许宣称在流。
// - 升级账:超宽限时长分 warn/alert/critical 三级(阈值可配
//   且严格递增),实际升级等级低于应升级等级逐件点名
//   escalation-insufficient;alert 及以上须确认(确认席只认
//   commander/liudi/S1..S6,确认时刻不得早于升级时刻),缺
//   确认点名 ack-missing;确认了也不洗沉默,passed 照样 false。
//   explained/indeterminate 不要求升级,其余沉默照级要求。
// - 复发账:历史沉默集须起止+原因五类固定登记+证据,未恢复
//   的历史集与当前在流矛盾逐件点名 unresolvedEpisodes;窗口
//   内集数达 recurrenceThreshold(可配)判 recurrent-silence
//   恒挡——反复沉默的源不许一次恢复就当没事;集重叠逐对点名。
// - 恢复账:最近一次到达前有超 critical 线的长沉默、且恢复
//   后有效到达数未达 recoveryArrivals(可配,不小于 2)判
//   recovering,一次到达不冒充恢复稳定;恢复够数才回 flowing,
//   长沉默史仍在复发账里不洗掉。
// - 证据必填防双计:sourceId+evidenceRef 必填,到达/渠道/集/
//   窗口逐件 id+证据必填,重复 id 直接抛;未来时刻直接抛;
//   心跳时刻与证据须成对出现,单缺直接抛,不串源借心跳。
// - 参数全可配不写死:默认值只是口径起点不冒充定版数值;
//   坏节律/坏宽限/升级阈值不递增/坏复发数直接抛。
// - 汇总覆盖:分母未注入覆盖率恒 null 不垫;空集恒不通过;
//   flowing/within-grace 且无挡因才计入 flowingSources,其余
//   逐源点名不混称。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   (分型/错过数/解释/升级照常点名)但 passed 恒 false、
//   fetchAllowed 恒 false、断言恒抛,不垫放行。
// - 本片只判读沉默不真抓、不真探、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进沉默账
//   冒充实测。

export interface SourceSilenceArrival {
  arrivalId: string;
  arrivedAt: string;
  recordCount?: number;
  evidenceRef: string;
}

export type SourceSilencePlannedKind =
  | "maintenance"
  | "blackout"
  | "holiday"
  | "retirement";

export interface SourceSilencePlannedWindow {
  windowId: string;
  kind: SourceSilencePlannedKind;
  startsAt: string;
  endsAt: string;
  approvalRef?: string;
  evidenceRef: string;
}

export interface SourceSilenceObserverOutage {
  outageId: string;
  startsAt: string;
  endsAt?: string;
  evidenceRef: string;
}

export type SourceSilenceEpisodeCause =
  | "upstream-stop"
  | "upstream-empty"
  | "network"
  | "parser-break"
  | "unknown";

export interface SourceSilenceEpisode {
  episodeId: string;
  startedAt: string;
  recoveredAt?: string;
  cause: SourceSilenceEpisodeCause;
  evidenceRef: string;
}

export interface SourceSilenceChannel {
  channelId: string;
  lastDataAt: string | null;
  evidenceRef: string;
}

export type SourceSilenceEscalationLevel = "none" | "warn" | "alert" | "critical";

export interface SourceSilenceEscalation {
  level: Exclude<SourceSilenceEscalationLevel, "none">;
  escalatedAt: string;
  evidenceRef: string;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  ackEvidenceRef?: string;
}

export interface SourceSilenceInput {
  sourceId: string;
  evidenceRef: string;
  arrivals: SourceSilenceArrival[];
  lastHeartbeatAt?: string;
  heartbeatEvidenceRef?: string;
  channels?: SourceSilenceChannel[];
  plannedWindows?: SourceSilencePlannedWindow[];
  observerOutages?: SourceSilenceObserverOutage[];
  pastEpisodes?: SourceSilenceEpisode[];
  escalation?: SourceSilenceEscalation;
}

export interface SourceSilenceOptions {
  now: string;
  enabled?: boolean;
  expectedIntervalHours?: number;
  graceHours?: number;
  heartbeatSilentAfterHours?: number;
  warnAfterHours?: number;
  alertAfterHours?: number;
  criticalAfterHours?: number;
  recoveryArrivals?: number;
  recurrenceWindowDays?: number;
  recurrenceThreshold?: number;
}

export type SourceSilenceStatus =
  | "flowing"
  | "within-grace"
  | "data-silent"
  | "full-silent"
  | "telemetry-silent"
  | "partial-silence"
  | "explained-silence"
  | "indeterminate-observer-outage"
  | "recovering"
  | "unknown-no-evidence";

export interface SourceSilenceVerdict {
  sourceId: string;
  status: SourceSilenceStatus;
  lastDataAt: string | null;
  expectedAt: string | null;
  silenceHours: number | null;
  overdueHours: number;
  missedExpectedCount: number;
  heartbeatSilenceHours: number | null;
  emptyArrivals: string[];
  silentChannels: string[];
  expiredPlannedSilences: string[];
  unresolvedEpisodes: string[];
  overlappingEpisodes: string[];
  recentEpisodeCount: number;
  requiredEscalation: SourceSilenceEscalationLevel;
  blockers: string[];
  fetchAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const PLANNED_KINDS: ReadonlySet<string> = new Set([
  "maintenance",
  "blackout",
  "holiday",
  "retirement",
]);
const CAUSES: ReadonlySet<string> = new Set([
  "upstream-stop",
  "upstream-empty",
  "network",
  "parser-break",
  "unknown",
]);
const ACK_SEATS: ReadonlySet<string> = new Set([
  "commander",
  "liudi",
  "S1",
  "S2",
  "S3",
  "S4",
  "S5",
  "S6",
]);
const LEVEL_RANK: Record<SourceSilenceEscalationLevel, number> = {
  none: 0,
  warn: 1,
  alert: 2,
  critical: 3,
};

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`doors-source-silence: bad ${field} time`);
  return t;
}

function requirePositive(value: number, field: string): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`doors-source-silence: bad ${field}`);
  }
  return value;
}

function requireIdEvidence(id: string, evidenceRef: string, what: string): void {
  if (!id?.trim()) throw new Error(`doors-source-silence: ${what} id required`);
  if (!evidenceRef?.trim()) {
    throw new Error(`doors-source-silence: ${what} ${id} evidenceRef required`);
  }
}

export function evaluateSourceSilence(
  input: SourceSilenceInput,
  options: SourceSilenceOptions,
): SourceSilenceVerdict {
  if (!input.sourceId?.trim()) throw new Error("doors-source-silence: sourceId required");
  if (!input.evidenceRef?.trim()) throw new Error("doors-source-silence: evidenceRef required");
  if (!Array.isArray(input.arrivals)) {
    throw new Error("doors-source-silence: arrivals must be array");
  }
  const now = parseTime(options.now, "now");
  const enabled = options.enabled ?? false;
  const expectedIntervalHours = requirePositive(
    options.expectedIntervalHours ?? 24,
    "expectedIntervalHours",
  );
  const graceHours = requirePositive(options.graceHours ?? 6, "graceHours");
  const heartbeatSilentAfterHours = requirePositive(
    options.heartbeatSilentAfterHours ?? 26,
    "heartbeatSilentAfterHours",
  );
  const warnAfterHours = options.warnAfterHours ?? 0;
  if (!Number.isFinite(warnAfterHours) || warnAfterHours < 0) {
    throw new Error("doors-source-silence: bad warnAfterHours");
  }
  const alertAfterHours = requirePositive(options.alertAfterHours ?? 24, "alertAfterHours");
  const criticalAfterHours = requirePositive(
    options.criticalAfterHours ?? 72,
    "criticalAfterHours",
  );
  if (!(warnAfterHours < alertAfterHours && alertAfterHours < criticalAfterHours)) {
    throw new Error("doors-source-silence: escalation thresholds must strictly increase");
  }
  const recoveryArrivals = options.recoveryArrivals ?? 3;
  if (!Number.isInteger(recoveryArrivals) || recoveryArrivals < 2) {
    throw new Error("doors-source-silence: bad recoveryArrivals");
  }
  const recurrenceWindowDays = requirePositive(
    options.recurrenceWindowDays ?? 30,
    "recurrenceWindowDays",
  );
  const recurrenceThreshold = options.recurrenceThreshold ?? 3;
  if (!Number.isInteger(recurrenceThreshold) || recurrenceThreshold < 2) {
    throw new Error("doors-source-silence: bad recurrenceThreshold");
  }

  if ((input.lastHeartbeatAt === undefined) !== (input.heartbeatEvidenceRef === undefined)) {
    throw new Error("doors-source-silence: heartbeat time and evidence must pair");
  }
  const heartbeatAt =
    input.lastHeartbeatAt === undefined
      ? null
      : parseTime(input.lastHeartbeatAt, "lastHeartbeatAt");
  if (heartbeatAt !== null && heartbeatAt > now) {
    throw new Error("doors-source-silence: heartbeat in future");
  }
  if (input.heartbeatEvidenceRef !== undefined && !input.heartbeatEvidenceRef.trim()) {
    throw new Error("doors-source-silence: heartbeatEvidenceRef required");
  }

  const seenArrivals = new Set<string>();
  const arrivals = input.arrivals.map((a) => {
    requireIdEvidence(a.arrivalId, a.evidenceRef, "arrival");
    if (seenArrivals.has(a.arrivalId)) {
      throw new Error(`doors-source-silence: duplicate arrivalId ${a.arrivalId}`);
    }
    seenArrivals.add(a.arrivalId);
    if (
      a.recordCount !== undefined &&
      (!Number.isInteger(a.recordCount) || a.recordCount < 0)
    ) {
      throw new Error(`doors-source-silence: arrival ${a.arrivalId} bad recordCount`);
    }
    const at = parseTime(a.arrivedAt, "arrivedAt");
    if (at > now) throw new Error(`doors-source-silence: arrival ${a.arrivalId} in future`);
    return { ...a, at };
  });
  arrivals.sort((a, b) => a.at - b.at || a.arrivalId.localeCompare(b.arrivalId));
  const valid = arrivals.filter((a) => a.recordCount === undefined || a.recordCount > 0);
  const empty = arrivals.filter((a) => a.recordCount === 0);
  const last = valid.length ? valid[valid.length - 1] : null;

  const channels = input.channels ?? [];
  const seenChannels = new Set<string>();
  const channelRows = channels.map((c) => {
    requireIdEvidence(c.channelId, c.evidenceRef, "channel");
    if (seenChannels.has(c.channelId)) {
      throw new Error(`doors-source-silence: duplicate channelId ${c.channelId}`);
    }
    seenChannels.add(c.channelId);
    const at = c.lastDataAt === null ? null : parseTime(c.lastDataAt, "channel lastDataAt");
    if (at !== null && at > now) {
      throw new Error(`doors-source-silence: channel ${c.channelId} in future`);
    }
    return { ...c, at };
  });

  const planned = (input.plannedWindows ?? []).map((w) => {
    requireIdEvidence(w.windowId, w.evidenceRef, "planned window");
    if (!PLANNED_KINDS.has(w.kind)) {
      throw new Error(`doors-source-silence: bad planned kind ${String(w.kind)}`);
    }
    const startsAt = parseTime(w.startsAt, "planned startsAt");
    const endsAt = parseTime(w.endsAt, "planned endsAt");
    if (endsAt <= startsAt) {
      throw new Error(`doors-source-silence: planned window ${w.windowId} inverted`);
    }
    return { ...w, startsAt, endsAt };
  });
  if (new Set(planned.map((w) => w.windowId)).size !== planned.length) {
    throw new Error("doors-source-silence: duplicate planned windowId");
  }

  const outages = (input.observerOutages ?? []).map((o) => {
    requireIdEvidence(o.outageId, o.evidenceRef, "observer outage");
    const startsAt = parseTime(o.startsAt, "outage startsAt");
    const endsAt = o.endsAt === undefined ? null : parseTime(o.endsAt, "outage endsAt");
    if (startsAt > now || (endsAt !== null && endsAt > now)) {
      throw new Error(`doors-source-silence: observer outage ${o.outageId} in future`);
    }
    if (endsAt !== null && endsAt <= startsAt) {
      throw new Error(`doors-source-silence: observer outage ${o.outageId} inverted`);
    }
    return { ...o, startsAt, endsAt };
  });
  if (new Set(outages.map((o) => o.outageId)).size !== outages.length) {
    throw new Error("doors-source-silence: duplicate observer outageId");
  }

  const episodes = (input.pastEpisodes ?? []).map((e) => {
    requireIdEvidence(e.episodeId, e.evidenceRef, "episode");
    if (!CAUSES.has(e.cause)) {
      throw new Error(`doors-source-silence: bad episode cause ${String(e.cause)}`);
    }
    const startedAt = parseTime(e.startedAt, "episode startedAt");
    const recoveredAt =
      e.recoveredAt === undefined ? null : parseTime(e.recoveredAt, "episode recoveredAt");
    if (startedAt > now || (recoveredAt !== null && recoveredAt > now)) {
      throw new Error(`doors-source-silence: episode ${e.episodeId} in future`);
    }
    if (recoveredAt !== null && recoveredAt <= startedAt) {
      throw new Error(`doors-source-silence: episode ${e.episodeId} inverted`);
    }
    return { ...e, startedAt, recoveredAt };
  });
  if (new Set(episodes.map((e) => e.episodeId)).size !== episodes.length) {
    throw new Error("doors-source-silence: duplicate episodeId");
  }
  episodes.sort((a, b) => a.startedAt - b.startedAt);

  const blockers: string[] = [];
  const emptyArrivals = empty.map((a) => a.arrivalId);
  if (empty.some((a) => last === null || a.at > last.at)) blockers.push("empty-arrival");
  const duplicateInstants = valid.filter(
    (a, i) => i > 0 && a.at === valid[i - 1].at,
  );
  if (duplicateInstants.length) blockers.push("duplicate-arrival-instant");

  const silenceHours = last ? (now - last.at) / 3600000 : null;
  const expectedAtMs = last ? last.at + expectedIntervalHours * 3600000 : null;
  const graceEndsMs = expectedAtMs === null ? null : expectedAtMs + graceHours * 3600000;
  const overdueHours =
    graceEndsMs === null ? 0 : Math.max(0, (now - graceEndsMs) / 3600000);
  const missedExpectedCount =
    expectedAtMs === null || now <= expectedAtMs
      ? 0
      : Math.floor((now - expectedAtMs) / (expectedIntervalHours * 3600000)) + 1;
  const heartbeatSilenceHours =
    heartbeatAt === null ? null : (now - heartbeatAt) / 3600000;
  const heartbeatStale =
    heartbeatSilenceHours !== null && heartbeatSilenceHours > heartbeatSilentAfterHours;

  const silentChannels = channelRows
    .filter(
      (c) =>
        c.at === null ||
        (now - c.at) / 3600000 > expectedIntervalHours + graceHours,
    )
    .map((c) => c.channelId);
  if (silentChannels.length && channelRows.length > silentChannels.length) {
    blockers.push("partial-silence");
  } else if (silentChannels.length) {
    blockers.push("all-channels-silent");
  }

  const expiredPlannedSilences: string[] = [];
  let explained = false;
  if (graceEndsMs !== null && overdueHours > 0) {
    for (const w of planned) {
      if (!w.approvalRef?.trim()) continue;
      if (w.startsAt <= graceEndsMs && w.endsAt >= now) explained = true;
      else if (w.startsAt <= graceEndsMs && w.endsAt < now && w.endsAt > (last?.at ?? 0)) {
        expiredPlannedSilences.push(w.windowId);
      }
    }
  }
  if (expiredPlannedSilences.length && !explained) {
    blockers.push("planned-silence-expired");
  }
  if (
    overdueHours > 0 &&
    planned.some((w) => !w.approvalRef?.trim() && w.startsAt <= (graceEndsMs ?? 0) && w.endsAt >= now)
  ) {
    blockers.push("planned-silence-unproven");
  }

  let indeterminate = false;
  if (expectedAtMs !== null && overdueHours > 0) {
    indeterminate = outages.some(
      (o) =>
        o.startsAt < now &&
        (o.endsAt === null || o.endsAt > expectedAtMs) &&
        (o.endsAt === null || o.endsAt >= now - graceHours * 3600000),
    );
  }

  const unresolvedEpisodes = episodes
    .filter((e) => e.recoveredAt === null)
    .map((e) => e.episodeId);
  const overlappingEpisodes: string[] = [];
  for (let i = 1; i < episodes.length; i += 1) {
    const prevEnd = episodes[i - 1].recoveredAt ?? now;
    if (episodes[i].startedAt < prevEnd) {
      overlappingEpisodes.push(`${episodes[i - 1].episodeId}/${episodes[i].episodeId}`);
    }
  }
  if (overlappingEpisodes.length) blockers.push("overlapping-episodes");
  const recentEpisodeCount = episodes.filter(
    (e) => now - e.startedAt <= recurrenceWindowDays * 24 * 3600000,
  ).length;
  if (recentEpisodeCount >= recurrenceThreshold) blockers.push("recurrent-silence");

  // 恢复账:最近长沉默段之后的有效到达数。
  let recovering = false;
  if (valid.length >= 2 && overdueHours === 0) {
    for (let i = valid.length - 1; i >= 1; i -= 1) {
      const gapHours = (valid[i].at - valid[i - 1].at) / 3600000;
      if (gapHours > expectedIntervalHours + graceHours + criticalAfterHours) {
        recovering = valid.length - i < recoveryArrivals;
        break;
      }
      if (valid.length - i >= recoveryArrivals) break;
    }
  }

  let status: SourceSilenceStatus;
  if (!last || silenceHours === null) {
    status = "unknown-no-evidence";
    blockers.push("unknown-no-evidence");
  } else if (overdueHours > 0 && explained) {
    status = "explained-silence";
    blockers.push("explained-silence");
  } else if (overdueHours > 0 && indeterminate) {
    status = "indeterminate-observer-outage";
    blockers.push("observer-outage-overlap");
  } else if (overdueHours > 0) {
    if (heartbeatAt === null) {
      status = "data-silent";
      blockers.push("data-silent", "heartbeat-unknown");
    } else if (heartbeatStale) {
      status = "full-silent";
      blockers.push("full-silent");
    } else {
      status = "data-silent";
      blockers.push("data-silent");
    }
  } else if (recovering) {
    status = "recovering";
    blockers.push("recovery-unconfirmed");
  } else if (silentChannels.length && channelRows.length > silentChannels.length) {
    status = "partial-silence";
  } else if (heartbeatStale) {
    status = "telemetry-silent";
    blockers.push("telemetry-silent");
  } else if (expectedAtMs !== null && now > expectedAtMs) {
    status = "within-grace";
  } else {
    status = "flowing";
  }
  if (
    unresolvedEpisodes.length &&
    (status === "flowing" || status === "within-grace" || status === "recovering")
  ) {
    blockers.push("unresolved-episode");
  }

  let requiredEscalation: SourceSilenceEscalationLevel = "none";
  if (
    overdueHours > 0 &&
    status !== "explained-silence" &&
    status !== "indeterminate-observer-outage"
  ) {
    requiredEscalation =
      overdueHours > criticalAfterHours
        ? "critical"
        : overdueHours > alertAfterHours
          ? "alert"
          : overdueHours > warnAfterHours
            ? "warn"
            : "none";
  }
  if (requiredEscalation !== "none") {
    const esc = input.escalation;
    if (!esc) {
      blockers.push("escalation-missing");
    } else {
      if (!["warn", "alert", "critical"].includes(esc.level)) {
        throw new Error(`doors-source-silence: bad escalation level ${String(esc.level)}`);
      }
      if (!esc.evidenceRef?.trim()) {
        throw new Error("doors-source-silence: escalation evidenceRef required");
      }
      const escalatedAt = parseTime(esc.escalatedAt, "escalatedAt");
      if (escalatedAt > now) throw new Error("doors-source-silence: escalation in future");
      if (LEVEL_RANK[esc.level] < LEVEL_RANK[requiredEscalation]) {
        blockers.push("escalation-insufficient");
      }
      if (LEVEL_RANK[requiredEscalation] >= LEVEL_RANK.alert) {
        if (!esc.acknowledgedBy || !esc.acknowledgedAt || !esc.ackEvidenceRef?.trim()) {
          blockers.push("ack-missing");
        } else {
          if (!ACK_SEATS.has(esc.acknowledgedBy)) {
            blockers.push("ack-seat-invalid");
          }
          const ackAt = parseTime(esc.acknowledgedAt, "acknowledgedAt");
          if (ackAt > now) throw new Error("doors-source-silence: ack in future");
          if (ackAt < escalatedAt) blockers.push("ack-before-escalation");
        }
      }
    }
  } else if (input.escalation) {
    // 无须升级时也校验登记本身不自创等级。
    if (!["warn", "alert", "critical"].includes(input.escalation.level)) {
      throw new Error(
        `doors-source-silence: bad escalation level ${String(input.escalation.level)}`,
      );
    }
  }

  const passed =
    enabled &&
    (status === "flowing" || status === "within-grace") &&
    blockers.length === 0;
  return {
    sourceId: input.sourceId,
    status,
    lastDataAt: last ? last.arrivedAt : null,
    expectedAt: expectedAtMs === null ? null : new Date(expectedAtMs).toISOString(),
    silenceHours,
    overdueHours,
    missedExpectedCount,
    heartbeatSilenceHours,
    emptyArrivals,
    silentChannels,
    expiredPlannedSilences,
    unresolvedEpisodes,
    overlappingEpisodes,
    recentEpisodeCount,
    requiredEscalation,
    blockers,
    fetchAllowed: passed,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface SourceSilenceSummary {
  total: number;
  byStatus: Record<SourceSilenceStatus, number>;
  flowingSources: string[];
  notFlowingSources: string[];
  coverageDenominator: number | null;
  coverageRatio: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function summarizeSourceSilence(
  inputs: SourceSilenceInput[],
  options: SourceSilenceOptions & { expectedSources?: number },
): SourceSilenceSummary {
  if (!Array.isArray(inputs)) throw new Error("doors-source-silence: inputs must be array");
  const denominator =
    options.expectedSources !== undefined &&
    Number.isInteger(options.expectedSources) &&
    options.expectedSources > 0
      ? options.expectedSources
      : null;
  if (options.expectedSources !== undefined && denominator === null) {
    throw new Error("doors-source-silence: bad expectedSources");
  }
  const byStatus: Record<SourceSilenceStatus, number> = {
    flowing: 0,
    "within-grace": 0,
    "data-silent": 0,
    "full-silent": 0,
    "telemetry-silent": 0,
    "partial-silence": 0,
    "explained-silence": 0,
    "indeterminate-observer-outage": 0,
    recovering: 0,
    "unknown-no-evidence": 0,
  };
  const seen = new Set<string>();
  const flowingSources: string[] = [];
  const notFlowingSources: string[] = [];
  let allPassed = inputs.length > 0;
  for (const input of inputs) {
    if (seen.has(input.sourceId)) {
      throw new Error(`doors-source-silence: duplicate sourceId ${input.sourceId}`);
    }
    seen.add(input.sourceId);
    const v = evaluateSourceSilence(input, options);
    byStatus[v.status] += 1;
    if (
      (v.status === "flowing" || v.status === "within-grace") &&
      v.blockers.length === 0
    ) {
      flowingSources.push(v.sourceId);
    } else {
      notFlowingSources.push(v.sourceId);
    }
    if (!v.passed) allPassed = false;
  }
  return {
    total: inputs.length,
    byStatus,
    flowingSources,
    notFlowingSources,
    coverageDenominator: denominator,
    coverageRatio: denominator === null ? null : inputs.length / denominator,
    passed: allPassed && (denominator === null || inputs.length >= denominator),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceNotSilent(
  input: SourceSilenceInput,
  options: SourceSilenceOptions,
): SourceSilenceVerdict {
  const v = evaluateSourceSilence(input, options);
  if (!v.passed) {
    throw new Error(
      `doors-source-silence: source ${v.sourceId} silent (${v.status}: ${v.blockers.join(",") || "disabled"})`,
    );
  }
  return v;
}
