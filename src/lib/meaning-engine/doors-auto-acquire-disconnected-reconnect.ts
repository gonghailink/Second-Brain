// 数据源自动化获取 · 断连待补重连口径模型 · 自动化获取升级第二十四片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收;
//  偏差三处之一「断连待补」未闭合,本片只钉重连口径 · liudi-auto-s1w41-1225)
//
// 本片只建「断连待补重连」口径模型(纯内存状态机),不真探活、不碰 D1、不推仓:
// - 三件齐才算重连就绪:探活回读(probe-readback)、真条目样本(sample-entries)、
//   总数回读(total-readback)逐件记账;三件全齐状态才翻 reconnect-ready
//   (待指挥官验收),缺任一件恒 pending-reconnect 并逐项点名缺哪件,不垫数、
//   不冒充已修复;重连就绪不等于偏差已销/已点火/已抓取/已入仓/已验收,
//   偏差销账归 deviation-accept 片,本片不自销、不自验。
// - 探活不靠口头:探活件须带 probeRef 且 statusCode=200,非 200 直接抛不记账,
//   断连门不许凭「应该通了」翻状态;本片不真发探活请求,只认回读证据记账。
// - 样本须真条目:样本件须带 sampleRef 且 sampleCount 为正整数,空样本不算齐;
//   总数件须带 totalRef 且 totalCount 为非负整数;样本数不得大于总数,
//   两件对不上直接抛不记账(样本与总数须同源回读,不拼凑)。
// - 每件证据必填:每件须带 evidenceRef 与 recordedAt,无证据直接抛不记账;
//   同一件重复记账直接抛防刷账,改件须新登记另账;未知门记件直接抛不垫结果。
// - 指挥官报数快照:220 卢旺达官方门 200/样本5/总数282、221 布隆迪与
//   222 南苏丹全断连待补,均为指挥官报数、本席未独立核验
//   (independentlyVerified=false, repaired=false),快照不自动开行、不翻状态。
// - 默认关 fail-closed:enabled 默认 false;关着时三件记账照常(维护动作,
//   不真探活不点火),但可跑断言直接抛、可跑名单恒空。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type DisconnectedReconnectPieceKind =
  | 'probe-readback'
  | 'sample-entries'
  | 'total-readback';

export const DISCONNECTED_RECONNECT_PIECE_KINDS: readonly DisconnectedReconnectPieceKind[] = [
  'probe-readback',
  'sample-entries',
  'total-readback',
] as const;

export type DisconnectedReconnectStatus = 'pending-reconnect' | 'reconnect-ready';

export interface DisconnectedReconnectPieceRecord {
  kind: DisconnectedReconnectPieceKind;
  /** 该件证据引用(探活回读/样本落盘/总数回读),无证据不记账。 */
  evidenceRef: string;
  recordedAt: string;
  /** 仅 probe-readback 件:探活回读引用,必填。 */
  probeRef?: string;
  /** 仅 probe-readback 件:须为 200,非 200 不算探活通过。 */
  statusCode?: number;
  /** 仅 sample-entries 件:真条目样本引用,必填。 */
  sampleRef?: string;
  /** 仅 sample-entries 件:样本条数,须为正整数。 */
  sampleCount?: number;
  /** 仅 total-readback 件:总数回读引用,必填。 */
  totalRef?: string;
  /** 仅 total-readback 件:回读总数,须为非负整数,不垫数。 */
  totalCount?: number;
}

export interface DisconnectedReconnectEntry {
  doorId: string;
  sourceName: string;
  pieces: Partial<Record<DisconnectedReconnectPieceKind, DisconnectedReconnectPieceRecord>>;
  status: DisconnectedReconnectStatus;
  /** 三件齐的时刻;未齐恒 null,不垫数。 */
  reconnectReadyAt: string | null;
  /** 重连就绪不点火:恒 false,点火归总线触发/闹钟例程另账。 */
  ignited: false;
  /** 本片不自验:恒 false,验收归指挥官逐项销。 */
  repaired: false;
}

export interface DisconnectedReconnectLedger {
  enabled: boolean;
  entries: Map<string, DisconnectedReconnectEntry>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 指挥官报数快照(2026-12-25 16:09):本席未独立核验,不自动开行、不翻状态。 */
export const COMMANDER_DISCONNECTED_SNAPSHOT = {
  reportedAt: '2026-12-25T16:09:00+08:00',
  independentlyVerified: false,
  repaired: false,
  doors: [
    {
      doorNumber: 220,
      sourceName: 'Rwanda official',
      reportedStatus: 'probe-200',
      reportedSampleCount: 5,
      reportedTotalCount: 282,
    },
    {
      doorNumber: 221,
      sourceName: 'Burundi',
      reportedStatus: 'disconnected-pending',
      reportedSampleCount: null,
      reportedTotalCount: null,
    },
    {
      doorNumber: 222,
      sourceName: 'South Sudan',
      reportedStatus: 'disconnected-pending',
      reportedSampleCount: null,
      reportedTotalCount: null,
    },
  ],
} as const;

export function createDisconnectedReconnectLedger(
  enabled = false,
): DisconnectedReconnectLedger {
  return {
    enabled,
    entries: new Map(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 缺件点名:按三件固定序逐项列缺,齐全恒空数组。 */
export function disconnectedReconnectMissing(
  entry: DisconnectedReconnectEntry,
): DisconnectedReconnectPieceKind[] {
  return DISCONNECTED_RECONNECT_PIECE_KINDS.filter((kind) => !entry.pieces[kind]);
}

function refreshStatus(entry: DisconnectedReconnectEntry, at: string): void {
  if (disconnectedReconnectMissing(entry).length === 0) {
    entry.status = 'reconnect-ready';
    entry.reconnectReadyAt = at;
  } else {
    entry.status = 'pending-reconnect';
    entry.reconnectReadyAt = null;
  }
}

/**
 * 开断连待补行:断连门先开一行待三件,重复 doorId 直接抛不覆盖。
 * 开行不等于已重连,三件齐才翻 reconnect-ready。
 */
export function openDisconnectedReconnectEntry(
  ledger: DisconnectedReconnectLedger,
  doorId: string,
  sourceName: string,
): DisconnectedReconnectEntry {
  if (!doorId.trim()) throw new Error('disconnected-reconnect: doorId required');
  if (!sourceName.trim()) {
    throw new Error(`disconnected-reconnect: sourceName required for ${doorId}`);
  }
  if (ledger.entries.has(doorId)) {
    throw new Error(`disconnected-reconnect: duplicate door ${doorId}`);
  }
  const entry: DisconnectedReconnectEntry = {
    doorId,
    sourceName,
    pieces: {},
    status: 'pending-reconnect',
    reconnectReadyAt: null,
    ignited: false,
    repaired: false,
  };
  ledger.entries.set(doorId, entry);
  return entry;
}

function validatePiece(
  entry: DisconnectedReconnectEntry,
  piece: DisconnectedReconnectPieceRecord,
): void {
  if (!DISCONNECTED_RECONNECT_PIECE_KINDS.includes(piece.kind)) {
    throw new Error(`disconnected-reconnect: unknown piece kind ${String(piece.kind)}`);
  }
  if (!piece.evidenceRef?.trim()) {
    throw new Error(
      `disconnected-reconnect: evidenceRef required for ${entry.doorId}/${piece.kind}`,
    );
  }
  if (!piece.recordedAt?.trim()) {
    throw new Error(
      `disconnected-reconnect: recordedAt required for ${entry.doorId}/${piece.kind}`,
    );
  }
  if (piece.kind === 'probe-readback') {
    if (!piece.probeRef?.trim()) {
      throw new Error(`disconnected-reconnect: probeRef required for ${entry.doorId}`);
    }
    if (piece.statusCode !== 200) {
      throw new Error(
        `disconnected-reconnect: probe not 200 for ${entry.doorId} (got ${String(piece.statusCode)}), still disconnected`,
      );
    }
  }
  if (piece.kind === 'sample-entries') {
    if (!piece.sampleRef?.trim()) {
      throw new Error(`disconnected-reconnect: sampleRef required for ${entry.doorId}`);
    }
    if (!Number.isInteger(piece.sampleCount) || (piece.sampleCount as number) <= 0) {
      throw new Error(
        `disconnected-reconnect: sampleCount must be positive integer for ${entry.doorId}`,
      );
    }
    const total = entry.pieces['total-readback']?.totalCount;
    if (total !== undefined && (piece.sampleCount as number) > total) {
      throw new Error(
        `disconnected-reconnect: sampleCount ${piece.sampleCount} exceeds totalCount ${total} for ${entry.doorId}`,
      );
    }
  }
  if (piece.kind === 'total-readback') {
    if (!piece.totalRef?.trim()) {
      throw new Error(`disconnected-reconnect: totalRef required for ${entry.doorId}`);
    }
    if (!Number.isInteger(piece.totalCount) || (piece.totalCount as number) < 0) {
      throw new Error(
        `disconnected-reconnect: totalCount must be non-negative integer for ${entry.doorId}`,
      );
    }
    const sample = entry.pieces['sample-entries']?.sampleCount;
    if (sample !== undefined && sample > (piece.totalCount as number)) {
      throw new Error(
        `disconnected-reconnect: totalCount ${piece.totalCount} below sampleCount ${sample} for ${entry.doorId}`,
      );
    }
  }
}

/**
 * 记一件重连证据:未知门/重复件/无证据/探活非200/空样本/样本超总数直接抛,
 * 不入账;三件任意序到达,齐全才翻 reconnect-ready(待指挥官验收,不自销)。
 */
export function recordDisconnectedReconnectPiece(
  ledger: DisconnectedReconnectLedger,
  doorId: string,
  piece: DisconnectedReconnectPieceRecord,
): DisconnectedReconnectEntry {
  const entry = ledger.entries.get(doorId);
  if (!entry) {
    throw new Error(`disconnected-reconnect: unknown door ${doorId}, open entry first`);
  }
  if (entry.pieces[piece.kind]) {
    throw new Error(
      `disconnected-reconnect: duplicate piece ${piece.kind} for ${doorId}, no double-count`,
    );
  }
  validatePiece(entry, piece);
  entry.pieces[piece.kind] = { ...piece };
  refreshStatus(entry, piece.recordedAt);
  return entry;
}

/** 待补名单:未齐门逐项点名缺件,供偏差验收,不混入就绪名单。 */
export function disconnectedReconnectPending(
  ledger: DisconnectedReconnectLedger,
): Array<{ doorId: string; missing: DisconnectedReconnectPieceKind[] }> {
  return [...ledger.entries.values()]
    .filter((entry) => entry.status === 'pending-reconnect')
    .map((entry) => ({ doorId: entry.doorId, missing: disconnectedReconnectMissing(entry) }));
}

/** 可跑名单:默认关恒空;开闸也只列三件齐 reconnect-ready 门。 */
export function disconnectedReconnectRunnable(
  ledger: DisconnectedReconnectLedger,
): string[] {
  if (!ledger.enabled) return [];
  return [...ledger.entries.values()]
    .filter((entry) => entry.status === 'reconnect-ready')
    .map((entry) => entry.doorId);
}

/** 可跑断言:关着直接抛;未齐抛并点名缺件;未知门抛。 */
export function assertDisconnectedDoorRunnable(
  ledger: DisconnectedReconnectLedger,
  doorId: string,
): void {
  if (!ledger.enabled) {
    throw new Error('disconnected-reconnect: ledger disabled (default-off fail-closed)');
  }
  const entry = ledger.entries.get(doorId);
  if (!entry) throw new Error(`disconnected-reconnect: unknown door ${doorId}`);
  const missing = disconnectedReconnectMissing(entry);
  if (missing.length > 0) {
    throw new Error(
      `disconnected-reconnect: ${doorId} still pending, missing ${missing.join(',')}`,
    );
  }
}

export interface DisconnectedReconnectSummary {
  total: number;
  reconnectReady: number;
  pendingReconnect: number;
  /** 清单非空且逐项就绪才 true,空清单不算交齐。 */
  allReconnectReady: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function summarizeDisconnectedReconnect(
  ledger: DisconnectedReconnectLedger,
): DisconnectedReconnectSummary {
  const entries = [...ledger.entries.values()];
  const reconnectReady = entries.filter((e) => e.status === 'reconnect-ready').length;
  return {
    total: entries.length,
    reconnectReady,
    pendingReconnect: entries.length - reconnectReady,
    allReconnectReady: entries.length > 0 && reconnectReady === entries.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
