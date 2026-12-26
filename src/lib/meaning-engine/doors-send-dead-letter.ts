// 意义引擎送判死信口径 · 真接线新功能片 (liudi-new-s3w84-1225, 2026-12-25)
//
// 建在 doors-send-retry-policy.ts(重试判定)与
// doors-send-receipt-reconcile.ts(回执对账)之上:重试管能不能再发,
// 本片管"放弃后去哪":达到重试上限、冲突不重试、永久失败的送判件
// 入死信账,逐件留痕、按因路由裁定,不自动重发、不自动销账。
// - 入死信:仅 give-up-max-attempts / no-retry-conflict /
//   no-retry-permanent 三类放弃结局可入;retry-scheduled 未放弃、
//   duplicate 已幂等送达、disabled 未判定,入死信直接抛。
// - 裁定路由:冲突类路由指挥官裁定,永久失败路由配置/凭证核查
//   (不碰凭证值),上限放弃路由人工复核;路由只是登记,不执行处置。
// - 不自动重发:autoResend 恒 false;死信件重发须裁定引用+新幂等键
//   另开新趟,本片不发出。销账须裁定引用,重复销抛,不自动销。
// - 幂等:同门同放弃因重复入账幂等返回原条目不双计;同门换因抛冲突。
// - 开关默认关 fail-closed:enabled 默认 false,关着入账/销账抛、
//   判定恒不通过;只读汇总照常。空账不通过。
// 本片只判读不发出、不碰 D1;delivered=false accepted=false
// price=null chainClosed=false,真数未翻。

export type DeadLetterReason =
  | 'give-up-max-attempts'
  | 'no-retry-conflict'
  | 'no-retry-permanent';

export type DeadLetterRoute =
  | 'commander-ruling'
  | 'config-credential-check'
  | 'manual-review';

export const DEAD_LETTER_ROUTE: Readonly<Record<DeadLetterReason, DeadLetterRoute>> = {
  'give-up-max-attempts': 'manual-review',
  'no-retry-conflict': 'commander-ruling',
  'no-retry-permanent': 'config-credential-check',
};

const REASONS: ReadonlySet<string> = new Set(Object.keys(DEAD_LETTER_ROUTE));

export interface DeadLetterEntry {
  doorId: string;
  reason: DeadLetterReason;
  route: DeadLetterRoute;
  failureKind: string;
  attempts: number;
  evidenceRef: string;
  enteredAt: string;
  autoResend: false;
  resolved: boolean;
  rulingRef: string | null;
}

export interface DeadLetterLedger {
  enabled: boolean;
  entries: DeadLetterEntry[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function createDeadLetterLedger(enabled = false): DeadLetterLedger {
  return { enabled, entries: [], delivered: false, accepted: false, price: null, chainClosed: false };
}

function requireEnabled(l: DeadLetterLedger): void {
  if (!l.enabled) throw new Error('dead-letter ledger disabled (fail-closed)');
}

export interface EnterDeadLetterInput {
  doorId: string;
  reason: string;
  failureKind: string;
  attempts: number;
  evidenceRef: string;
  enteredAt: string;
}

export function enterDeadLetter(l: DeadLetterLedger, input: EnterDeadLetterInput): DeadLetterEntry {
  requireEnabled(l);
  if (!input.doorId.trim()) throw new Error('doorId required');
  if (!REASONS.has(input.reason)) throw new Error(`not a dead-letter reason: ${input.reason}`);
  if (!input.failureKind.trim()) throw new Error('failureKind required');
  if (!Number.isInteger(input.attempts) || input.attempts < 1) throw new Error('attempts must be positive integer');
  if (!input.evidenceRef.trim()) throw new Error('evidenceRef required');
  if (Number.isNaN(Date.parse(input.enteredAt))) throw new Error('enteredAt must be ISO time');
  const existing = l.entries.find((e) => e.doorId === input.doorId);
  if (existing) {
    if (existing.reason === input.reason) return existing;
    throw new Error(`dead-letter conflict for ${input.doorId}: ${existing.reason} vs ${input.reason}`);
  }
  const reason = input.reason as DeadLetterReason;
  const entry: DeadLetterEntry = {
    doorId: input.doorId,
    reason,
    route: DEAD_LETTER_ROUTE[reason],
    failureKind: input.failureKind,
    attempts: input.attempts,
    evidenceRef: input.evidenceRef,
    enteredAt: input.enteredAt,
    autoResend: false,
    resolved: false,
    rulingRef: null,
  };
  l.entries.push(entry);
  return entry;
}

export function resolveDeadLetter(l: DeadLetterLedger, doorId: string, rulingRef: string): DeadLetterEntry {
  requireEnabled(l);
  if (!rulingRef.trim()) throw new Error('rulingRef required to resolve dead letter');
  const entry = l.entries.find((e) => e.doorId === doorId);
  if (!entry) throw new Error(`unknown dead letter: ${doorId}`);
  if (entry.resolved) throw new Error(`dead letter already resolved: ${doorId}`);
  entry.resolved = true;
  entry.rulingRef = rulingRef;
  return entry;
}

/** 死信永不自动重发:任何自动重发断言恒抛。 */
export function assertNoAutoResend(l: DeadLetterLedger, doorId: string): never {
  const entry = l.entries.find((e) => e.doorId === doorId);
  throw new Error(
    entry
      ? `dead letter ${doorId} must not auto-resend; ruling + new idempotency key required`
      : `unknown dead letter: ${doorId}`,
  );
}

export interface DeadLetterSummary {
  total: number;
  open: number;
  resolved: number;
  byRoute: Record<DeadLetterRoute, number>;
  openDoorIds: string[];
  passed: boolean;
  emptyNotPass: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function summarizeDeadLetters(l: DeadLetterLedger): DeadLetterSummary {
  const byRoute: Record<DeadLetterRoute, number> = {
    'commander-ruling': 0,
    'config-credential-check': 0,
    'manual-review': 0,
  };
  for (const e of l.entries) if (!e.resolved) byRoute[e.route] += 1;
  const open = l.entries.filter((e) => !e.resolved);
  return {
    total: l.entries.length,
    open: open.length,
    resolved: l.entries.length - open.length,
    byRoute,
    openDoorIds: open.map((e) => e.doorId),
    passed: l.enabled && l.entries.length > 0 && open.length === 0,
    emptyNotPass: l.entries.length === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
