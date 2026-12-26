// 意义引擎源复发口径 · 真接线新功能片 (liudi-new-s2w112-1225, 2026-12-25)
//
// 管"同一个故障修好宣称关闭之后又回来时怎样判":
// 与横跳片分工:横跳管 up/down 状态翻转抖动;本片管根因签名
// 复发——每次故障都"修好了",合起来却是同一毛病反复回来,
// 说明修复只治表象,拿它当已根治的源放行只会周期性撞墙。
// - 复发定义:同签名故障在前一笔已宣称修复(resolvedAt+fixRef+
//   修复证据三齐)之后再次打开,才算复发;首发不算,未修复的
//   同签名重复打开直接抛,不双计也不冒充新故障。
// - 修复有效性:修复后观察窗内同签名复发,前一笔修复逐件点名
//   ineffectiveFix,不拿"当时关了单"洗白;复发间隔(修复→再发)
//   逐笔算,最短/平均如实报,无复发恒 null 不垫;间隔短于快速
//   复发线逐件点名 rapid,刚修好就回来是假修复信号。
// - 观察期不冒充根治:全关闭但距最近修复未满观察窗判 observing
//   (曾复发判 observing-after-recurrence 且恒不放行),观察窗满
//   才 clear;没记录到故障恒 unknown-no-evidence,不冒充健康。
// - 慢性升级:单签名复发次数达慢性阈判 chronic(开着时),
//   requiresCommanderReview 置真——反复修反复犯须指挥官复核
//   根因,不许同一席位无限次关单循环。
// - 事件须有证据:每笔故障须 incidentId+signature+evidenceRef+
//   openedAt,宣称修复须 resolvedAt+fixRef+resolutionEvidenceRef
//   三齐;重复/异源/乱序/未来/修复早于打开/未修复带修复字段
//   直接抛。签名只认登记字符串全等,不做模糊归并冒充同根因。
// - 观察窗/快速复发线/慢性阈全可配不写死:默认值只是口径起点
//   不冒充定版数值;坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读复发不真抓、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进复发账冒充实测。

export interface SourceRecurrenceIncident {
  incidentId: string;
  sourceId: string;
  /** 根因签名,只认全等归并,不模糊匹配。 */
  signature: string;
  /** 故障证据指针必填,无证据不计数。 */
  evidenceRef: string;
  openedAt: string;
  /** 宣称修复时刻;未修复恒 null/缺省。 */
  resolvedAt?: string | null;
  /** 宣称修复须带修复引用(如提交/配置变更指针)。 */
  fixRef?: string | null;
  /** 宣称修复须带修复证据指针。 */
  resolutionEvidenceRef?: string | null;
}

export interface SourceRecurrenceInput {
  sourceId: string;
  incidents: SourceRecurrenceIncident[];
  /** 判读时刻,必填,不拿系统时钟冒充证据时刻。 */
  now: string;
}

export interface SourceRecurrenceConfig {
  /** 修复后观察窗毫秒,可配;默认 7 天只是口径起点。 */
  observationWindowMs?: number;
  /** 修复→再发间隔短于此点名 rapid,可配;默认 24 小时。 */
  rapidRecurrenceMs?: number;
  /** 单签名复发次数达此判 chronic,可配;默认 3 只是口径起点。 */
  chronicThreshold?: number;
}

export type SourceRecurrenceVerdict =
  | 'clear'
  | 'observing'
  | 'observing-after-recurrence'
  | 'active'
  | 'recurrent'
  | 'chronic'
  | 'unknown-no-evidence';

export interface SourceRecurrenceSignatureSummary {
  signature: string;
  incidentCount: number;
  recurrenceCount: number;
  openCount: number;
  lastOpenedAt: string;
  lastResolvedAt: string | null;
}

export interface SourceRecurrenceSummary {
  enabled: boolean;
  sourceId: string;
  verdict: SourceRecurrenceVerdict;
  /** 关着/开着故障/复发观察期恒 false,不垫放行。 */
  fetchAllowed: boolean;
  incidentCount: number;
  openIncidentIds: string[];
  resolvedCount: number;
  /** 同签名修复后再发的总复发笔数,首发不计。 */
  recurrenceCount: number;
  recurrentIncidentIds: string[];
  /** 观察窗内被复发证明无效的修复逐件点名。 */
  ineffectiveFixIncidentIds: string[];
  /** 修复→再发间隔短于快速复发线的复发逐件点名。 */
  rapidRecurrenceIncidentIds: string[];
  /** 最短复发间隔毫秒;无复发恒 null 不垫。 */
  minTimeToRecurMs: number | null;
  /** 平均复发间隔毫秒;无复发恒 null 不垫。 */
  meanTimeToRecurMs: number | null;
  /** 无效修复占全部修复比例 0..1;无修复恒 null。 */
  ineffectiveFixRatio: number | null;
  chronicSignatureIds: string[];
  /** 慢性复发须指挥官复核根因,不许无限次关单循环。 */
  requiresCommanderReview: boolean;
  signatures: SourceRecurrenceSignatureSummary[];
  lastOpenedAt: string | null;
  lastResolvedAt: string | null;
  /** 最近修复观察窗满的时刻;无修复/已满恒 null。 */
  observationEndsAt: string | null;
  blockers: string[];
  /** 开着且 clear 才 true;观察期不算根治。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceRecurrenceBatchSummary {
  enabled: boolean;
  total: number;
  clearSourceIds: string[];
  observingSourceIds: string[];
  activeSourceIds: string[];
  recurrentSourceIds: string[];
  chronicSourceIds: string[];
  unknownSourceIds: string[];
  /** 空批恒 false;全 clear 且开着才 true。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_RECURRENCE_SNAPSHOT = {
  defaultEnabled: false,
  verdicts: [
    'clear',
    'observing',
    'observing-after-recurrence',
    'active',
    'recurrent',
    'chronic',
    'unknown-no-evidence',
  ],
  evidenceRequired: true,
  fixClaimRequiresThree: true,
  emptyIsPass: false,
  signatureExactMatchOnly: true,
  observationIsNotCure: true,
  defaultObservationWindowMs: 7 * 24 * 60 * 60 * 1000,
  defaultRapidRecurrenceMs: 24 * 60 * 60 * 1000,
  defaultChronicThreshold: 3,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-recurrence: invalid ${name} ${value}`);
  }
  return value;
}

export function evaluateSourceRecurrence(
  input: SourceRecurrenceInput,
  config: SourceRecurrenceConfig = {},
  enabled = false,
): SourceRecurrenceSummary {
  const observationWindowMs = positiveInt(
    config.observationWindowMs ?? SOURCE_RECURRENCE_SNAPSHOT.defaultObservationWindowMs,
    'observationWindowMs',
  );
  const rapidRecurrenceMs = positiveInt(
    config.rapidRecurrenceMs ?? SOURCE_RECURRENCE_SNAPSHOT.defaultRapidRecurrenceMs,
    'rapidRecurrenceMs',
  );
  const chronicThreshold = positiveInt(
    config.chronicThreshold ?? SOURCE_RECURRENCE_SNAPSHOT.defaultChronicThreshold,
    'chronicThreshold',
  );
  if (chronicThreshold < 2) {
    throw new Error(
      `source-recurrence: chronicThreshold ${chronicThreshold} must be at least 2, one recurrence is not chronic`,
    );
  }
  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-recurrence: sourceId required');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) {
    throw new Error(`source-recurrence: invalid now for ${input.sourceId}`);
  }

  interface Parsed {
    incident: SourceRecurrenceIncident;
    openedMs: number;
    resolvedMs: number | null;
  }
  const parsed: Parsed[] = [];
  const seenIds = new Set<string>();
  const seenEvidence = new Set<string>();
  let prevOpenedMs = -Infinity;
  for (const incident of input.incidents) {
    if (!incident.incidentId || !incident.incidentId.trim()) {
      throw new Error(`source-recurrence: incidentId required for ${input.sourceId}`);
    }
    if (seenIds.has(incident.incidentId)) {
      throw new Error(`source-recurrence: duplicate incidentId ${incident.incidentId}`);
    }
    seenIds.add(incident.incidentId);
    if (incident.sourceId !== input.sourceId) {
      throw new Error(
        `source-recurrence: incident source ${incident.sourceId} is not ${input.sourceId}`,
      );
    }
    if (!incident.signature || !incident.signature.trim()) {
      throw new Error(`source-recurrence: signature required for ${incident.incidentId}`);
    }
    if (!incident.evidenceRef || !incident.evidenceRef.trim()) {
      throw new Error(
        `source-recurrence: evidenceRef required for ${incident.incidentId}, no evidence no counting`,
      );
    }
    if (seenEvidence.has(incident.evidenceRef)) {
      throw new Error(`source-recurrence: duplicate evidenceRef ${incident.evidenceRef}`);
    }
    seenEvidence.add(incident.evidenceRef);
    const openedMs = Date.parse(incident.openedAt);
    if (!Number.isFinite(openedMs)) {
      throw new Error(`source-recurrence: invalid openedAt for ${incident.incidentId}`);
    }
    if (openedMs > nowMs) {
      throw new Error(`source-recurrence: future incident for ${incident.incidentId}`);
    }
    if (openedMs < prevOpenedMs) {
      throw new Error(`source-recurrence: incidents out of order for ${input.sourceId}`);
    }
    prevOpenedMs = openedMs;

    let resolvedMs: number | null = null;
    const claimsFix =
      incident.resolvedAt != null ||
      incident.fixRef != null ||
      incident.resolutionEvidenceRef != null;
    if (claimsFix) {
      if (
        incident.resolvedAt == null ||
        !incident.fixRef ||
        !incident.fixRef.trim() ||
        !incident.resolutionEvidenceRef ||
        !incident.resolutionEvidenceRef.trim()
      ) {
        throw new Error(
          `source-recurrence: fix claim for ${incident.incidentId} requires resolvedAt+fixRef+resolutionEvidenceRef`,
        );
      }
      resolvedMs = Date.parse(incident.resolvedAt);
      if (!Number.isFinite(resolvedMs)) {
        throw new Error(`source-recurrence: invalid resolvedAt for ${incident.incidentId}`);
      }
      if (resolvedMs < openedMs) {
        throw new Error(`source-recurrence: resolved before opened for ${incident.incidentId}`);
      }
      if (resolvedMs > nowMs) {
        throw new Error(`source-recurrence: future resolution for ${incident.incidentId}`);
      }
    }
    parsed.push({ incident, openedMs, resolvedMs });
  }

  const base = {
    sourceId: input.sourceId,
    incidentCount: parsed.length,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };

  if (parsed.length === 0) {
    return {
      ...base,
      enabled,
      verdict: 'unknown-no-evidence',
      fetchAllowed: false,
      openIncidentIds: [],
      resolvedCount: 0,
      recurrenceCount: 0,
      recurrentIncidentIds: [],
      ineffectiveFixIncidentIds: [],
      rapidRecurrenceIncidentIds: [],
      minTimeToRecurMs: null,
      meanTimeToRecurMs: null,
      ineffectiveFixRatio: null,
      chronicSignatureIds: [],
      requiresCommanderReview: false,
      signatures: [],
      lastOpenedAt: null,
      lastResolvedAt: null,
      observationEndsAt: null,
      blockers: ['no-evidence'],
      passed: false,
    };
  }

  // 逐签名串账:同签名未修复又打开直接抛;修复后再打开记复发。
  const bySignature = new Map<string, Parsed[]>();
  for (const p of parsed) {
    const list = bySignature.get(p.incident.signature) ?? [];
    list.push(p);
    bySignature.set(p.incident.signature, list);
  }
  const recurrentIncidentIds: string[] = [];
  const ineffectiveFixIncidentIds: string[] = [];
  const rapidRecurrenceIncidentIds: string[] = [];
  const timesToRecur: number[] = [];
  const signatures: SourceRecurrenceSignatureSummary[] = [];
  const chronicSignatureIds: string[] = [];

  for (const [signature, list] of bySignature) {
    let recurrenceCount = 0;
    for (let i = 1; i < list.length; i += 1) {
      const prev = list[i - 1];
      const cur = list[i];
      if (prev.resolvedMs === null || cur.openedMs < prev.resolvedMs) {
        throw new Error(
          `source-recurrence: overlapping same-signature incident ${cur.incident.incidentId} for ${signature}, previous not resolved`,
        );
      }
      recurrenceCount += 1;
      recurrentIncidentIds.push(cur.incident.incidentId);
      const gapMs = cur.openedMs - prev.resolvedMs;
      timesToRecur.push(gapMs);
      if (gapMs < observationWindowMs) {
        ineffectiveFixIncidentIds.push(prev.incident.incidentId);
      }
      if (gapMs < rapidRecurrenceMs) {
        rapidRecurrenceIncidentIds.push(cur.incident.incidentId);
      }
    }
    if (recurrenceCount >= chronicThreshold) chronicSignatureIds.push(signature);
    const resolved = list.filter((p) => p.resolvedMs !== null);
    signatures.push({
      signature,
      incidentCount: list.length,
      recurrenceCount,
      openCount: list.length - resolved.length,
      lastOpenedAt: list[list.length - 1].incident.openedAt,
      lastResolvedAt: resolved.length
        ? (resolved[resolved.length - 1].incident.resolvedAt as string)
        : null,
    });
  }
  signatures.sort((a, b) => a.signature.localeCompare(b.signature));
  chronicSignatureIds.sort();

  const open = parsed.filter((p) => p.resolvedMs === null);
  const resolvedAll = parsed.filter((p) => p.resolvedMs !== null);
  const lastResolvedMs = resolvedAll.length
    ? Math.max(...resolvedAll.map((p) => p.resolvedMs as number))
    : null;
  const observationEndsMs =
    lastResolvedMs !== null && nowMs - lastResolvedMs < observationWindowMs
      ? lastResolvedMs + observationWindowMs
      : null;

  const openRecurrent = open.filter((p) => recurrentIncidentIds.includes(p.incident.incidentId));
  const openChronic = open.some((p) => chronicSignatureIds.includes(p.incident.signature));

  let verdict: SourceRecurrenceVerdict;
  const blockers: string[] = [];
  if (open.length > 0 && openChronic) {
    verdict = 'chronic';
    blockers.push('chronic-recurrence');
  } else if (openRecurrent.length > 0) {
    verdict = 'recurrent';
    blockers.push('recurrence-open');
  } else if (open.length > 0) {
    verdict = 'active';
    blockers.push('incident-open');
  } else if (observationEndsMs !== null && recurrentIncidentIds.length > 0) {
    verdict = 'observing-after-recurrence';
    blockers.push('recurrence-observation-window');
  } else if (observationEndsMs !== null) {
    verdict = 'observing';
    blockers.push('fix-observation-window');
  } else {
    verdict = 'clear';
    if (!enabled) blockers.push('disabled-fail-closed');
  }
  if (ineffectiveFixIncidentIds.length > 0) blockers.push('ineffective-fixes');
  if (rapidRecurrenceIncidentIds.length > 0) blockers.push('rapid-recurrences');
  if (chronicSignatureIds.length > 0 && verdict !== 'chronic') {
    blockers.push('chronic-history');
  }

  const fetchAllowed =
    enabled && (verdict === 'clear' || verdict === 'observing');

  return {
    ...base,
    enabled,
    verdict,
    fetchAllowed,
    openIncidentIds: open.map((p) => p.incident.incidentId),
    resolvedCount: resolvedAll.length,
    recurrenceCount: recurrentIncidentIds.length,
    recurrentIncidentIds,
    ineffectiveFixIncidentIds,
    rapidRecurrenceIncidentIds,
    minTimeToRecurMs: timesToRecur.length ? Math.min(...timesToRecur) : null,
    meanTimeToRecurMs: timesToRecur.length
      ? Math.round(timesToRecur.reduce((a, b) => a + b, 0) / timesToRecur.length)
      : null,
    ineffectiveFixRatio: resolvedAll.length
      ? ineffectiveFixIncidentIds.length / resolvedAll.length
      : null,
    chronicSignatureIds,
    requiresCommanderReview: chronicSignatureIds.length > 0,
    signatures,
    lastOpenedAt: parsed[parsed.length - 1].incident.openedAt,
    lastResolvedAt:
      lastResolvedMs !== null ? new Date(lastResolvedMs).toISOString() : null,
    observationEndsAt:
      observationEndsMs !== null ? new Date(observationEndsMs).toISOString() : null,
    blockers,
    passed: enabled && verdict === 'clear',
  };
}

export function assertSourceRecurrenceClear(
  summary: SourceRecurrenceSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-recurrence: fail-closed, recurrence gate disabled');
  }
  if (summary.verdict === 'unknown-no-evidence') {
    throw new Error(
      `source-recurrence: ${summary.sourceId} no evidence, not assumed healthy`,
    );
  }
  if (summary.verdict !== 'clear') {
    throw new Error(
      `source-recurrence: ${summary.sourceId} not clear (verdict=${summary.verdict}, blockers=${summary.blockers.join(',')})`,
    );
  }
}

export function summarizeSourceRecurrences(
  summaries: SourceRecurrenceSummary[],
  enabled = false,
): SourceRecurrenceBatchSummary {
  const ids = summaries.map((s) => s.sourceId);
  if (new Set(ids).size !== ids.length) {
    throw new Error('source-recurrence: duplicate sourceId in batch');
  }
  const by = (verdicts: SourceRecurrenceVerdict[]) =>
    summaries.filter((s) => verdicts.includes(s.verdict)).map((s) => s.sourceId);
  const clearSourceIds = by(['clear']);
  return {
    enabled,
    total: summaries.length,
    clearSourceIds,
    observingSourceIds: by(['observing', 'observing-after-recurrence']),
    activeSourceIds: by(['active']),
    recurrentSourceIds: by(['recurrent']),
    chronicSourceIds: by(['chronic']),
    unknownSourceIds: by(['unknown-no-evidence']),
    passed: enabled && summaries.length > 0 && clearSourceIds.length === summaries.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
