// 意义引擎释放包账本口径 · 真接线新功能片 (liudi-new-s3w143-1225, 2026-12-25)
//
// 建在释放包对账/同步/复制片之上:对账管两边账本逐门对不对
// 平、同步管端点版本、复制管增量应用,本片管账本本身
// ——条目序号连不连续、哈希链断没断、改账走没走冲正、
// 期初到期末对不对版,记账不等于已真发出:
// - 账本绑死包:每案须 ledgerCaseId+packetRef+packetDigest
//   (64 位)+currentDigest 全等+备包人+申请人+上游 go 引用
//   +对账引用;摘要变恒挡须重记账,无对账引用恒挡不许凭空
//   开账。声称已发出/已送达直接抛。
// - 条目只追加不删改:序号 sequence 从 1 起连续唯一,缺号/
//   重号逐件点名;entryId 唯一;时刻不得倒序、不得未来。
//   条目类别只认登记 register/prepare/approve/hold/release/
//   reverse,unknown 直接抛——release 只记账面放行意向,
//   不冒充已真发出。标签冒充权限/credential 恒挡。
// - 哈希链逐条重算:每条 prevDigest 须等于上一条
//   entryDigest,首条 prevDigest 须等于包摘要;entryDigest
//   按 FNV-1a(明标不冒充签名)对规范串重算全等,不符
//   chain-broken 逐条点名——改一条旧账,后面全断。
// - 冲正不删账:reverse 条目须 reversesEntryId 指向已存在
//   的非冲正条目,同一条目只许冲正一次,冲正条目本身不许
//   被冲正;被冲正条目仍留在账上明标 reversed,不静默消失。
// - 余额对版:净额 netUnits=非冲正条目 units 合计-被冲正
//   条目 units 合计(units 须正整数);期初 openingUnits
//   未注入恒 null 不垫,注入则期末=期初+净额重算,声明
//   期末/条目数/净额注入逐数对版,未声明恒 null。负期末
//   点名 negative-closing。条目未注入(null)恒挡
//   entries-not-injected 不垫判定——没账不许报平。
// - 来源分账:记账人不得是备包人,须时刻+证据不得未来;
//   high/critical 核账人独立。结果有效期必填,过期
//   ledger-expired 恒挡须重记账,临近 dueSoon。重记账
//   有界:须上一账本引用+成因,次数封顶可配。partial 剩余
//   如实报整批恒不通过;幂等唯一、同包一笔未终态;生效未
//   到 awaiting-effective,异议恒挡,取代/召回 moot,
//   空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读
//   照常、ledgerClear 恒空、passed 恒 false、断言抛。
//   记账 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册账本案 0 个,真数未翻。
// 本片只判读释放包账本案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketLedgerPriority = 'normal' | 'high' | 'critical';
export type SendPacketLedgerEntryKind =
  | 'register'
  | 'prepare'
  | 'approve'
  | 'hold'
  | 'release'
  | 'reverse';
export type SendPacketReLedgerCause =
  | 'entry-appended'
  | 'reversal-posted'
  | 'content-change'
  | 'commander-order';

export interface SendPacketLedgerConfig {
  enabled: boolean;
  maxEntries: number;
  maxLedgerEntries: number;
  maxReLedgers: number;
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_LEDGER_CONFIG: SendPacketLedgerConfig = {
  enabled: false,
  maxEntries: 500,
  maxLedgerEntries: 1024,
  maxReLedgers: 3,
  dueSoonHours: 2,
};

export const SEND_PACKET_LEDGER_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:50:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  ledgerClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const FORBIDDEN_LABELS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const DIGEST_RE = /^[0-9a-f]{64}$/;
const ENTRY_KINDS: SendPacketLedgerEntryKind[] = [
  'register', 'prepare', 'approve', 'hold', 'release', 'reverse',
];

export interface SendPacketLedgerBookEntry {
  entryId: string;
  sequence: number;
  kind: SendPacketLedgerEntryKind;
  doorRef: string;
  units: number;
  recordedAt: string;
  prevDigest?: string | null;
  entryDigest?: string | null;
  /** 冲正指向;kind=reverse 必填且须指向非冲正条目。 */
  reversesEntryId?: string | null;
  entryLabel?: string | null;
}

export interface SendPacketLedgerCase {
  ledgerCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  reconcileRef?: string | null;
  priority: SendPacketLedgerPriority;
  /** 账本条目;未注入(null)恒挡不垫。 */
  entries?: SendPacketLedgerBookEntry[] | null;
  /** 期初额;未注入恒 null 不垫期末。 */
  openingUnits?: number | null;
  declaredEntryCount?: number | null;
  declaredNetUnits?: number | null;
  declaredClosingUnits?: number | null;
  bookedBy: string;
  bookedAt: string;
  ledgerEvidenceRef?: string | null;
  ledgerExpiresAt: string;
  verifierId?: string | null;
  reLedgerCount?: number;
  previousLedgerRef?: string | null;
  reLedgerCause?: SendPacketReLedgerCause | null;
  partial?: boolean;
  remainingCount?: number;
  effectiveAt?: string | null;
  objectionRef?: string | null;
  supersededByRef?: string | null;
  recalledRef?: string | null;
  idempotencyKey: string;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
}

export interface SendPacketLedgerResult {
  ledgerCaseId: string;
  packetRef: string;
  verdict: string;
  blockers: string[];
  warnings: string[];
  entryCount: number | null;
  reversedCount: number;
  netUnits: number | null;
  closingUnits: number | null;
  chainHeadDigest: string | null;
}

export interface SendPacketLedgerSummary {
  results: SendPacketLedgerResult[];
  ledgerClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** FNV-1a 32 位,明标不冒充签名;规范串含前链摘要。 */
export function computeSendPacketLedgerEntryDigest(
  e: Omit<SendPacketLedgerBookEntry, 'entryDigest'>,
): string {
  const canonical = [
    e.prevDigest ?? '', e.entryId, String(e.sequence), e.kind,
    e.doorRef, String(e.units), e.recordedAt, e.reversesEntryId ?? '',
  ].join('|');
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i += 1) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function parseTime(v: string, field: string): number {
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`bad time ${field}: ${v}`);
  return t;
}

export function summarizeSendPacketLedger(
  cases: SendPacketLedgerCase[],
  now: string,
  config: SendPacketLedgerConfig = DEFAULT_SEND_PACKET_LEDGER_CONFIG,
): SendPacketLedgerSummary {
  const nowMs = parseTime(now, 'now');
  if (cases.length > config.maxEntries) throw new Error('too many ledger cases');
  const seenIdem = new Set<string>();
  const seenPacket = new Set<string>();
  const results: SendPacketLedgerResult[] = cases.map((c) => {
    if (c.claimedSent || c.claimedDelivered) {
      throw new Error(`ledger case ${c.ledgerCaseId} claims sent/delivered`);
    }
    const blockers: string[] = [];
    const warnings: string[] = [];
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('packet-digest-missing');
    if (c.currentDigest !== c.packetDigest) blockers.push('digest-changed');
    if (!c.goDecisionRef) blockers.push('go-ref-missing');
    if (!c.reconcileRef) blockers.push('reconcile-ref-missing');
    if (seenIdem.has(c.idempotencyKey)) blockers.push('idempotency-duplicate');
    seenIdem.add(c.idempotencyKey);
    if (seenPacket.has(c.packetRef)) blockers.push('packet-duplicate-open');
    seenPacket.add(c.packetRef);

    const entries = c.entries ?? null;
    if (entries == null) blockers.push('entries-not-injected');
    if ((entries?.length ?? 0) > config.maxLedgerEntries) {
      blockers.push('too-many-ledger-entries');
    }
    const sorted = [...(entries ?? [])].sort((a, b) => a.sequence - b.sequence);
    const byId = new Map<string, SendPacketLedgerBookEntry>();
    const reversedIds = new Set<string>();
    let prevDigest: string | null = c.packetDigest ?? null;
    let prevTime = -Infinity;
    sorted.forEach((e, idx) => {
      if (!ENTRY_KINDS.includes(e.kind)) {
        throw new Error(`unknown ledger entry kind: ${String(e.kind)}`);
      }
      if (byId.has(e.entryId)) blockers.push(`duplicate-entry:${e.entryId}`);
      else byId.set(e.entryId, e);
      if (e.sequence !== idx + 1) {
        blockers.push(`sequence-gap:${e.entryId}:expected-${idx + 1}-got-${e.sequence}`);
      }
      if (!Number.isInteger(e.units) || e.units <= 0) {
        blockers.push(`bad-units:${e.entryId}`);
      }
      const t = parseTime(e.recordedAt, 'recordedAt');
      if (t < prevTime) blockers.push(`entry-time-out-of-order:${e.entryId}`);
      if (t > nowMs) blockers.push(`entry-in-future:${e.entryId}`);
      prevTime = Math.max(prevTime, t);
      const label = (e.entryLabel ?? '').toLowerCase();
      if (FORBIDDEN_LABELS.some((f) => label.includes(f)) ||
          FORBIDDEN_VALUES.some((f) => label.includes(f))) {
        blockers.push(`label-forbidden:${e.entryId}`);
      }
      if (e.prevDigest !== prevDigest) blockers.push(`chain-broken:${e.entryId}:prev`);
      const recomputed = computeSendPacketLedgerEntryDigest(e);
      if (e.entryDigest !== recomputed) {
        blockers.push(`chain-broken:${e.entryId}:digest`);
      }
      prevDigest = e.entryDigest ?? recomputed;
      if (e.kind === 'reverse') {
        const target = e.reversesEntryId ? byId.get(e.reversesEntryId) : undefined;
        if (!e.reversesEntryId || !target || target.entryId === e.entryId) {
          blockers.push(`reversal-target-missing:${e.entryId}`);
        } else if (target.kind === 'reverse') {
          blockers.push(`reversal-of-reversal:${e.entryId}`);
        } else if (reversedIds.has(target.entryId)) {
          blockers.push(`already-reversed:${target.entryId}`);
        } else {
          reversedIds.add(target.entryId);
          warnings.push(`reversed:${target.entryId}`);
        }
      } else if (e.reversesEntryId) {
        blockers.push(`non-reversal-with-target:${e.entryId}`);
      }
    });

    const entryCount = entries == null ? null : sorted.length;
    let netUnits: number | null = null;
    if (entries != null) {
      netUnits = sorted
        .filter((e) => e.kind !== 'reverse')
        .reduce((sum, e) => sum + (reversedIds.has(e.entryId) ? -e.units : e.units), 0);
    }
    const closingUnits =
      c.openingUnits != null && netUnits != null ? c.openingUnits + netUnits : null;
    if (closingUnits != null && closingUnits < 0) blockers.push('negative-closing');
    if (c.declaredEntryCount != null && c.declaredEntryCount !== entryCount) {
      blockers.push('declared-entry-count-mismatch');
    }
    if (c.declaredNetUnits != null && c.declaredNetUnits !== netUnits) {
      blockers.push('declared-net-mismatch');
    }
    if (c.declaredClosingUnits != null && c.declaredClosingUnits !== closingUnits) {
      blockers.push('declared-closing-mismatch');
    }

    if (c.bookedBy === c.preparedBy) blockers.push('self-ledger');
    if (!c.ledgerEvidenceRef) blockers.push('evidence-missing');
    if (parseTime(c.bookedAt, 'bookedAt') > nowMs) blockers.push('booked-in-future');
    if ((c.priority === 'high' || c.priority === 'critical') &&
        (!c.verifierId || c.verifierId === c.bookedBy || c.verifierId === c.preparedBy)) {
      blockers.push('verifier-not-independent');
    }
    const expMs = parseTime(c.ledgerExpiresAt, 'ledgerExpiresAt');
    if (expMs <= nowMs) blockers.push('ledger-expired');
    else if (expMs - nowMs <= config.dueSoonHours * 3600_000) warnings.push('due-soon');
    const reCount = c.reLedgerCount ?? 0;
    if (reCount > config.maxReLedgers) blockers.push('re-ledger-cap-exceeded');
    if (reCount > 0 && (!c.previousLedgerRef || !c.reLedgerCause)) {
      blockers.push('re-ledger-ref-or-cause-missing');
    }
    if (c.partial) blockers.push(`partial-remaining:${c.remainingCount ?? 'unknown'}`);
    if (c.effectiveAt && parseTime(c.effectiveAt, 'effectiveAt') > nowMs) {
      blockers.push('awaiting-effective');
    }
    if (c.objectionRef) blockers.push('objection-open');
    let verdict = 'ledger-ready';
    if (c.supersededByRef || c.recalledRef) verdict = 'moot';
    else if (blockers.length > 0) verdict = 'ledger-blocked';
    if (verdict === 'moot') blockers.push('moot');
    return {
      ledgerCaseId: c.ledgerCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      warnings,
      entryCount,
      reversedCount: reversedIds.size,
      netUnits,
      closingUnits,
      chainHeadDigest: sorted.length > 0 ? prevDigest : null,
    };
  });
  if (cases.length === 0) {
    return {
      results, ledgerClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = config.enabled
    ? results.filter((r) => r.verdict === 'ledger-ready').map((r) => r.ledgerCaseId)
    : [];
  return {
    results,
    ledgerClear: clear,
    passed: clear.length === results.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketLedgerClear(
  summary: SendPacketLedgerSummary,
): void {
  if (!summary.passed) throw new Error('send packet ledger not clear');
}
