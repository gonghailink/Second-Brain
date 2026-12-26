// 意义引擎送判审计轨片 · 新功能(liudi-new-s3w85-1225)
//
// 口径:
// - 送判三段全留痕:发出(dispatch)→回执(receipt)→对账(reconcile),
//   每段尝试(成/拒)都 append 一条,只追加不改写不删除。
// - 哈希链相扣:本条哈希含上一条哈希与本条全部字段,改旧账/删条/
//   换序即断链;轻哈希(FNV-1a)只防改账留痕,不冒充密码学签名。
// - 段序守卫:同门回执须有先行发出、对账须有先行回执;跳段尝试
//   记为拒并留痕,不静默吞、不垫段。
// - 证据必填:每条须 evidenceRef;回执须带 receiptSha256(64 位十六进制);
//   对账须带结局 outcome。缺证据拒并留痕。
// - 默认关 fail-closed:enabled 默认 false,关着 append 直接抛、
//   完整性断言抛;空轨不算通过。
// - 本片只定审计口径模型,不真发出、不碰 D1、不部署、不售卖;
//   delivered=false accepted=false price=null chainClosed=false 真数未翻。

export type SendAuditStage = 'dispatch' | 'receipt' | 'reconcile';

export type SendAuditRejectReason =
  | 'missing-evidence'
  | 'missing-event-id'
  | 'invalid-receipt-sha'
  | 'missing-outcome'
  | 'stage-out-of-order'
  | 'duplicate-stage'
  | 'invalid-time';

export interface SendAuditAttempt {
  doorId: string;
  stage: SendAuditStage;
  /** 发出/回执绑定的事件 id;对账可空。 */
  eventId?: string;
  /** 回执 sha256(回执段必填)。 */
  receiptSha256?: string;
  /** 对账结局(对账段必填,如 delivered/chain-closed/sha-mismatch)。 */
  outcome?: string;
  evidenceRef?: string;
  at: string;
}

export interface SendAuditEntry {
  seq: number;
  doorId: string;
  stage: SendAuditStage;
  eventId: string | null;
  receiptSha256: string | null;
  outcome: string | null;
  evidenceRef: string | null;
  at: string;
  applied: boolean;
  rejectReason: SendAuditRejectReason | null;
  prevHash: string;
  hash: string;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SendAuditTrail {
  enabled: boolean;
  entries: readonly SendAuditEntry[];
}

export interface SendAuditSummary {
  totalEntries: number;
  appliedCount: number;
  rejectedCount: number;
  byStage: Record<SendAuditStage, number>;
  doors: number;
  /** 三段全齐(发出+回执+对账均 applied)的门。 */
  completeDoors: string[];
  /** 有留痕但三段未齐的门,逐门点名缺段。 */
  incompleteDoors: { doorId: string; missingStages: SendAuditStage[] }[];
  chainIntact: boolean;
  /** 空轨恒 false:没留痕不算审计通过。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const GENESIS_HASH = 'genesis';
const STAGES: SendAuditStage[] = ['dispatch', 'receipt', 'reconcile'];
const SHA256_RE = /^[0-9a-f]{64}$/;

/** FNV-1a 轻哈希(与开关审计片同口径,不冒充密码学签名)。 */
function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function entryHash(e: Omit<SendAuditEntry, 'hash'>): string {
  return fnv1a(
    [
      e.seq, e.doorId, e.stage, e.eventId ?? '', e.receiptSha256 ?? '',
      e.outcome ?? '', e.evidenceRef ?? '', e.at, e.applied,
      e.rejectReason ?? '', e.prevHash,
    ].join('|'),
  );
}

export function createSendAuditTrail(enabled = false): SendAuditTrail {
  return { enabled, entries: [] };
}

function rejectReasonFor(
  trail: SendAuditTrail,
  attempt: SendAuditAttempt,
): SendAuditRejectReason | null {
  if (!attempt.evidenceRef?.trim()) return 'missing-evidence';
  if (Number.isNaN(Date.parse(attempt.at))) return 'invalid-time';
  if (attempt.stage !== 'reconcile' && !attempt.eventId?.trim()) {
    return 'missing-event-id';
  }
  if (attempt.stage === 'receipt' && !SHA256_RE.test(attempt.receiptSha256 ?? '')) {
    return 'invalid-receipt-sha';
  }
  if (attempt.stage === 'reconcile' && !attempt.outcome?.trim()) {
    return 'missing-outcome';
  }
  const appliedStages = new Set(
    trail.entries
      .filter((e) => e.doorId === attempt.doorId && e.applied)
      .map((e) => e.stage),
  );
  if (appliedStages.has(attempt.stage)) return 'duplicate-stage';
  const idx = STAGES.indexOf(attempt.stage);
  for (let i = 0; i < idx; i++) {
    if (!appliedStages.has(STAGES[i])) return 'stage-out-of-order';
  }
  return null;
}

/**
 * 记一条审计尝试:成/拒都留痕并入哈希链,返回新轨(原轨不变)。
 * 默认关时直接抛,一封不入账。
 */
export function appendSendAudit(
  trail: SendAuditTrail,
  attempt: SendAuditAttempt,
): { trail: SendAuditTrail; entry: SendAuditEntry } {
  if (!trail.enabled) {
    throw new Error('send audit trail disabled (default-off fail-closed)');
  }
  if (!attempt.doorId?.trim()) throw new Error('doorId required');
  const rejectReason = rejectReasonFor(trail, attempt);
  const prev = trail.entries[trail.entries.length - 1];
  const base: Omit<SendAuditEntry, 'hash'> = {
    seq: trail.entries.length + 1,
    doorId: attempt.doorId,
    stage: attempt.stage,
    eventId: attempt.eventId?.trim() || null,
    receiptSha256: attempt.receiptSha256 ?? null,
    outcome: attempt.outcome?.trim() || null,
    evidenceRef: attempt.evidenceRef?.trim() || null,
    at: attempt.at,
    applied: rejectReason === null,
    rejectReason,
    prevHash: prev ? prev.hash : GENESIS_HASH,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
  const entry: SendAuditEntry = Object.freeze({ ...base, hash: entryHash(base) });
  return {
    trail: { enabled: trail.enabled, entries: [...trail.entries, entry] },
    entry,
  };
}

/** 核验哈希链:序号单调、prevHash 相扣、逐条哈希重算全等。空轨不通过。 */
export function verifySendAuditChain(entries: readonly SendAuditEntry[]): boolean {
  if (entries.length === 0) return false;
  let prevHash = GENESIS_HASH;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.seq !== i + 1) return false;
    if (e.prevHash !== prevHash) return false;
    const { hash, ...rest } = e;
    if (entryHash(rest) !== hash) return false;
    prevHash = hash;
  }
  return true;
}

export function summarizeSendAudit(trail: SendAuditTrail): SendAuditSummary {
  const byStage: Record<SendAuditStage, number> = {
    dispatch: 0, receipt: 0, reconcile: 0,
  };
  const appliedByDoor = new Map<string, Set<SendAuditStage>>();
  let appliedCount = 0;
  for (const e of trail.entries) {
    byStage[e.stage]++;
    if (!appliedByDoor.has(e.doorId)) appliedByDoor.set(e.doorId, new Set());
    if (e.applied) {
      appliedCount++;
      appliedByDoor.get(e.doorId)!.add(e.stage);
    }
  }
  const completeDoors: string[] = [];
  const incompleteDoors: SendAuditSummary['incompleteDoors'] = [];
  for (const [doorId, stages] of appliedByDoor) {
    const missingStages = STAGES.filter((s) => !stages.has(s));
    if (missingStages.length === 0) completeDoors.push(doorId);
    else incompleteDoors.push({ doorId, missingStages });
  }
  const chainIntact = verifySendAuditChain(trail.entries);
  return {
    totalEntries: trail.entries.length,
    appliedCount,
    rejectedCount: trail.entries.length - appliedCount,
    byStage,
    doors: appliedByDoor.size,
    completeDoors,
    incompleteDoors,
    chainIntact,
    passed:
      trail.enabled &&
      trail.entries.length > 0 &&
      chainIntact &&
      incompleteDoors.length === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 完整性断言:默认关/空轨/断链/有门三段未齐一律抛并点名。 */
export function assertSendAuditComplete(trail: SendAuditTrail): void {
  if (!trail.enabled) {
    throw new Error('send audit trail disabled (default-off fail-closed)');
  }
  const s = summarizeSendAudit(trail);
  if (s.totalEntries === 0) throw new Error('send audit trail empty: not pass');
  if (!s.chainIntact) throw new Error('send audit chain broken');
  if (s.incompleteDoors.length > 0) {
    const first = s.incompleteDoors[0];
    throw new Error(
      `send audit incomplete: ${s.incompleteDoors.length} door(s), ` +
        `first ${first.doorId} missing ${first.missingStages.join(',')}`,
    );
  }
}
