// 意义引擎送判批准台账口径 · 真接线新功能片 (liudi-new-s3w91-1225, 2026-12-25)
//
// 建在释放检查片之上:释放检查八项必查里有一项 commander-approval,
// 本片管那一项背后的批准账本身——谁批的、批的哪一范围、何时批、
// 何时过期、有没有被撤销,逐笔入账可查,不拿一句"批过了"垫释放:
// - 批准四态分账:pending(待批)/approved(已批)/rejected(已拒)/
//   revoked(已撤销)逐笔点名;只有 approved 且未过期、范围覆盖本次
//   待送门数的批准才算可用批准,pending/rejected/revoked 恒挡并
//   逐笔点名,不拿待批冒充已批、不拿已拒已撤销的旧批准垫数。
// - 证据必填:approved 须 evidenceRef(批准信/事件指针)+decidedAt,
//   缺一列 missing-evidence/missing-decided-at 挡下不采信;rejected/
//   revoked 同样须 decidedAt 留痕,无时刻的拒/撤不入账判定。
// - 范围对账:每笔批准带 scopeDoorCount(批准覆盖门数)与 scopeRef
//   (批准范围指针,如批次/清单 id);可用批准的 scopeDoorCount 须
//   >= 本次 requestedDoorCount 且 scopeRef 与本次一致,范围对不上
//   列 scope-mismatch 点名,不拿批 A 批的批准送 B 批的门。
// - 过期不续命:approved 带 expiresAt,恰到/过了 expiresAt 即过期
//   列 expiredApprovals 挡下;无 expiresAt 的批准列
//   missing-expiry 挡下——批准必须有有效期,不开永久批准口子。
// - 自批不算批:approver 与 requester 同一人列 self-approval 挡下;
//   decidedAt 早于 requestedAt、未来时刻、重复 approvalId 直接抛。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判定照常
//   出数,approvedForSend 恒 false、断言抛并逐项点名挡因。
//   批准齐 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本台账模型内可用批准 0 笔,真数未翻。
// 本片只判读批准账,不真发出、不碰 D1、不改任何单片状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendApprovalStatus = 'pending' | 'approved' | 'rejected' | 'revoked';

export interface SendApprovalEntry {
  approvalId: string;
  status: SendApprovalStatus;
  /** 申请方标识(如 liudi)。 */
  requester: string;
  /** 批准方标识(如 commander);与 requester 相同为自批,不采信。 */
  approver?: string | null;
  /** 批准范围指针(批次/清单 id);须与本次送判范围一致。 */
  scopeRef: string;
  /** 本笔批准覆盖的门数。 */
  scopeDoorCount: number;
  /** 申请时刻 ISO。 */
  requestedAt: string;
  /** 裁定时刻 ISO;approved/rejected/revoked 必填。 */
  decidedAt?: string | null;
  /** 批准有效期截止 ISO;approved 必填,无有效期不采信。 */
  expiresAt?: string | null;
  /** 批准证据指针(批准信/事件 id);approved 必填。 */
  evidenceRef?: string | null;
}

export interface SendApprovalLedgerConfig {
  /** 批准台账开关,默认关 fail-closed。 */
  enabled: boolean;
}

export const DEFAULT_SEND_APPROVAL_LEDGER_CONFIG: SendApprovalLedgerConfig = {
  enabled: false,
};

/** 批准台账快照(2026-12-25 17:13 CST):208 门 ready,可用批准 0 笔,真数未翻。 */
export const SEND_APPROVAL_LEDGER_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:13:00+08:00',
  readyDoors: 208,
  usableApprovals: 0,
  approvedForSend: false,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendApprovalLedgerInput {
  entries: readonly SendApprovalEntry[];
  /** 本次送判范围指针,须与批准 scopeRef 一致。 */
  scopeRef: string;
  /** 本次拟送门数,批准覆盖门数须 >= 此数。 */
  requestedDoorCount: number;
  /** 判定时刻 ISO。 */
  now: string;
}

export interface SendApprovalLedgerVerdict {
  kind: 'meaning-engine-doors-send-approval-ledger';
  /** 是否存在可用批准且开关开;关着恒 false。 */
  approvedForSend: boolean;
  /** 挡因逐项点名(带 approvalId 前缀);approvedForSend 时为空。 */
  blockReasons: string[];
  /** 可用批准逐笔点名(approved+证据齐+未过期+范围覆盖+非自批)。 */
  usableApprovals: string[];
  /** 待批逐笔点名。 */
  pendingApprovals: string[];
  /** 已拒逐笔点名。 */
  rejectedApprovals: string[];
  /** 已撤销逐笔点名。 */
  revokedApprovals: string[];
  /** 已过期批准逐笔点名。 */
  expiredApprovals: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: unknown, what: string): number {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`approval-ledger ${what} required`);
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`approval-ledger ${what} invalid time`);
  return t;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

/**
 * 批准台账判定:逐笔过四态、证据、有效期、范围、自批五关,
 * 任一笔可用批准存在且开关开才 approvedForSend;
 * 无可用批准逐笔点名挡因,不拿待批/已拒/已撤销/过期垫数。
 */
export function evaluateSendApprovalLedger(
  input: SendApprovalLedgerInput,
  config: Partial<SendApprovalLedgerConfig> = {},
): SendApprovalLedgerVerdict {
  const cfg: SendApprovalLedgerConfig = { ...DEFAULT_SEND_APPROVAL_LEDGER_CONFIG, ...config };
  if (!Array.isArray(input?.entries)) throw new Error('approval-ledger entries required');
  if (!nonEmpty(input.scopeRef)) throw new Error('approval-ledger scopeRef required');
  if (!Number.isInteger(input.requestedDoorCount) || input.requestedDoorCount <= 0) {
    throw new Error('approval-ledger requestedDoorCount invalid');
  }
  const now = parseTime(input.now, 'now');

  const blockReasons: string[] = [];
  if (!cfg.enabled) blockReasons.push('disabled');
  if (input.entries.length === 0) blockReasons.push('no-approval-entries');

  const usableApprovals: string[] = [];
  const pendingApprovals: string[] = [];
  const rejectedApprovals: string[] = [];
  const revokedApprovals: string[] = [];
  const expiredApprovals: string[] = [];
  const seen = new Set<string>();

  for (const e of input.entries) {
    if (!nonEmpty(e?.approvalId)) throw new Error('approval-ledger approvalId required');
    if (seen.has(e.approvalId)) throw new Error(`approval-ledger duplicate approval: ${e.approvalId}`);
    seen.add(e.approvalId);
    if (!nonEmpty(e.requester)) throw new Error(`approval-ledger requester required: ${e.approvalId}`);
    if (!nonEmpty(e.scopeRef)) throw new Error(`approval-ledger scopeRef required: ${e.approvalId}`);
    if (!Number.isInteger(e.scopeDoorCount) || e.scopeDoorCount <= 0) {
      throw new Error(`approval-ledger scopeDoorCount invalid: ${e.approvalId}`);
    }
    if (e.status !== 'pending' && e.status !== 'approved' && e.status !== 'rejected' && e.status !== 'revoked') {
      throw new Error(`approval-ledger status invalid: ${e.approvalId}`);
    }
    const requestedAt = parseTime(e.requestedAt, `requestedAt ${e.approvalId}`);
    if (requestedAt > now) throw new Error(`approval-ledger requestedAt in future: ${e.approvalId}`);

    if (e.status === 'pending') {
      pendingApprovals.push(e.approvalId);
      blockReasons.push(`approval-pending:${e.approvalId}`);
      continue;
    }

    // approved/rejected/revoked 须有裁定时刻留痕。
    if (!nonEmpty(e.decidedAt)) {
      blockReasons.push(`missing-decided-at:${e.approvalId}`);
      if (e.status === 'rejected') rejectedApprovals.push(e.approvalId);
      if (e.status === 'revoked') revokedApprovals.push(e.approvalId);
      continue;
    }
    const decidedAt = parseTime(e.decidedAt, `decidedAt ${e.approvalId}`);
    if (decidedAt < requestedAt) throw new Error(`approval-ledger decidedAt before requestedAt: ${e.approvalId}`);
    if (decidedAt > now) throw new Error(`approval-ledger decidedAt in future: ${e.approvalId}`);

    if (e.status === 'rejected') {
      rejectedApprovals.push(e.approvalId);
      blockReasons.push(`approval-rejected:${e.approvalId}`);
      continue;
    }
    if (e.status === 'revoked') {
      revokedApprovals.push(e.approvalId);
      blockReasons.push(`approval-revoked:${e.approvalId}`);
      continue;
    }

    // status === 'approved':证据/有效期/范围/自批任一不过不采信。
    let ok = true;
    if (!nonEmpty(e.evidenceRef)) {
      blockReasons.push(`missing-evidence:${e.approvalId}`);
      ok = false;
    }
    if (!nonEmpty(e.approver)) {
      blockReasons.push(`missing-approver:${e.approvalId}`);
      ok = false;
    } else if (e.approver === e.requester) {
      blockReasons.push(`self-approval:${e.approvalId}`);
      ok = false;
    }
    if (!nonEmpty(e.expiresAt)) {
      blockReasons.push(`missing-expiry:${e.approvalId}`);
      ok = false;
    } else {
      const expiresAt = parseTime(e.expiresAt, `expiresAt ${e.approvalId}`);
      if (expiresAt <= decidedAt) throw new Error(`approval-ledger expiresAt not after decidedAt: ${e.approvalId}`);
      if (now >= expiresAt) {
        expiredApprovals.push(e.approvalId);
        blockReasons.push(`approval-expired:${e.approvalId}`);
        ok = false;
      }
    }
    if (e.scopeRef !== input.scopeRef || e.scopeDoorCount < input.requestedDoorCount) {
      blockReasons.push(`scope-mismatch:${e.approvalId}`);
      ok = false;
    }
    if (ok) usableApprovals.push(e.approvalId);
  }

  if (usableApprovals.length === 0 && input.entries.length > 0) {
    blockReasons.push('no-usable-approval');
  }

  // 有可用批准时,其余笔的挡因不挡本次送判——只保留开关挡因。
  const finalBlockReasons = usableApprovals.length > 0
    ? blockReasons.filter((r) => r === 'disabled')
    : blockReasons;

  return {
    kind: 'meaning-engine-doors-send-approval-ledger',
    approvedForSend: finalBlockReasons.length === 0,
    blockReasons: finalBlockReasons,
    usableApprovals,
    pendingApprovals,
    rejectedApprovals,
    revokedApprovals,
    expiredApprovals,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 批准断言:无可用批准直接抛并逐项列挡因,不发出。 */
export function assertSendApproved(verdict: SendApprovalLedgerVerdict): void {
  if (!verdict.approvedForSend) {
    throw new Error(
      `send approval ledger blocked: ${verdict.blockReasons.join(', ')}`
      + ` (usable ${verdict.usableApprovals.length}, pending ${verdict.pendingApprovals.length}`
      + `, rejected ${verdict.rejectedApprovals.length}, revoked ${verdict.revokedApprovals.length}`
      + `, expired ${verdict.expiredApprovals.length})`,
    );
  }
}
