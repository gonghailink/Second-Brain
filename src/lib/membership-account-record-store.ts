// Account record ledger WRITE wiring (账号账本写入接线
// 2026-12-23): the cockpit face could read
// membership_account_record_events but nothing ever inserted
// a row — register / paid upgrade / renewal / refund left no
// account record. This store is the single write path: load
// the account chain, let appendAccountRecord (the ledger
// core) validate shape/direction/time, then INSERT the one
// derived row. Idempotent by natural key so a repeated
// callback never double-records: register once per account,
// order/payment once per order_ref, tier moves once per
// deterministic detail (which names its order). A PK clash
// on (account_id, seq) is a lost race, reported duplicate.
// price=null, sellable=0: recording only, no money moves.
import {
  appendAccountRecord,
  queryAccountRecord,
  type AccountRecordEvent,
} from "./membership-account-record-core";

type LedgerDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
      run(): Promise<unknown>;
    };
  };
};

async function loadRows(db: LedgerDb, accountId: string) {
  return (
    await db
      .prepare(
        `SELECT seq, account_id, kind, at, tier, detail_zh, order_ref, expires_at
           FROM membership_account_record_events
          WHERE account_id = ?
          ORDER BY seq ASC
          LIMIT 5000`,
      )
      .bind(accountId)
      .all<AccountRecordEvent>()
  ).results ?? [];
}

export async function appendAccountRecordEvent(
  db: LedgerDb,
  input: {
    accountId: string; kind: string; at: string;
    tier?: string | null; detailZh?: string;
    orderRef?: string | null; expiresAt?: string | null;
  },
) {
  const rows = await loadRows(db, input.accountId);
  const dup = rows.some((r) =>
    input.kind === "register"
      ? r.kind === "register"
      : (input.kind === "order" || input.kind === "payment")
        ? r.kind === input.kind && r.order_ref === input.orderRef
        : r.kind === input.kind && r.detail_zh === (input.detailZh ?? ""));
  if (dup) return { ok: true as const, duplicate: true, price: null };
  const result = appendAccountRecord(rows, input);
  if (!result.ok)
    return { ok: false as const, duplicate: false, reason: result.reason, price: null };
  const e = result.event;
  try {
    await db
      .prepare(
        `INSERT INTO membership_account_record_events
           (seq, account_id, kind, at, tier, detail_zh, order_ref, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(e.seq, e.account_id, e.kind, e.at, e.tier, e.detail_zh,
        e.order_ref, e.expires_at)
      .run();
  } catch (err) {
    if (/UNIQUE constraint/i.test(String((err as Error)?.message ?? err)))
      return { ok: true as const, duplicate: true, price: null };
    throw err;
  }
  return { ok: true as const, duplicate: false, event: e, price: null };
}

// Pre-ledger accounts (created before this wiring) open their
// chain on first lifecycle event, dated at registration when
// known so ordering stays honest.
async function ensureRegistered(
  db: LedgerDb, accountId: string, at: string, registeredAt?: string,
) {
  const rows = await loadRows(db, accountId);
  if (rows.length > 0) return { ok: true as const };
  return appendAccountRecordEvent(db, {
    accountId, kind: "register", tier: "free",
    at: registeredAt && registeredAt <= at ? registeredAt : at,
    detailZh: "注册自动免费档",
  });
}

// Paid fulfilment record: payment row (order_ref linkage)
// plus the tier move it bought — upgrade when landing higher,
// renew when the same paid tier extends. Repeat callback for
// the same order records nothing twice.
export async function recordPaidTierGrant(
  db: LedgerDb,
  input: {
    accountId: string; tier: string; orderRef: string;
    at: string; expiresAt: string; registeredAt?: string;
  },
) {
  const opened = await ensureRegistered(
    db, input.accountId, input.at, input.registeredAt);
  if (!opened.ok) return opened;
  const rows = await loadRows(db, input.accountId);
  const moveDetail = `付费开通订单${input.orderRef}`;
  if (rows.some((r) => r.detail_zh === moveDetail))
    return { ok: true as const, duplicate: true, price: null };
  const pay = await appendAccountRecordEvent(db, {
    accountId: input.accountId, kind: "payment", at: input.at,
    detailZh: "已付款", orderRef: input.orderRef,
  });
  if (!pay.ok) return pay;
  const current = [...rows].reverse()
    .find((r) => r.tier)?.tier ?? "free";
  const move = await appendAccountRecordEvent(db, {
    accountId: input.accountId,
    kind: current === input.tier ? "renew" : "upgrade",
    at: input.at, tier: input.tier,
    detailZh: moveDetail, expiresAt: input.expiresAt,
  });
  if (!move.ok) return move;
  return { ok: true as const, duplicate: false, price: null };
}

// Refund record: downgrade to free immediately (readonly +
// export, data kept — deletion lifecycle owns the rest).
// Already-free accounts record nothing; repeat refund for
// the same order is a duplicate, never a second downgrade.
export async function recordRefundDowngrade(
  db: LedgerDb,
  input: { accountId: string; orderRef: string; at: string; registeredAt?: string },
) {
  const opened = await ensureRegistered(
    db, input.accountId, input.at, input.registeredAt);
  if (!opened.ok) return opened;
  const rows = await loadRows(db, input.accountId);
  const detail = `退款降回免费档订单${input.orderRef}`;
  if (rows.some((r) => r.detail_zh === detail))
    return { ok: true as const, duplicate: true, price: null };
  const current = [...rows].reverse()
    .find((r) => r.tier)?.tier ?? "free";
  if (current === "free")
    return { ok: true as const, duplicate: true, price: null };
  const move = await appendAccountRecordEvent(db, {
    accountId: input.accountId, kind: "downgrade", at: input.at,
    tier: "free", detailZh: detail,
  });
  if (!move.ok) return move;
  return { ok: true as const, duplicate: false, price: null };
}

// Scheduled downgrade (降级到期生效不提前缩水): the member
// asks to land on a lower tier, but the already-paid term is
// honoured — the downgrade row carries the paid expiry and
// the ledger summary keeps the paid tier effective (quotas
// included) until that instant, only then the lower tier.
// No live paid term means nothing to honour: effective now.
// Repeat request for the same pending target is idempotent;
// a target at/above the effective tier is refused by name.
const TIER_RANK: Record<string, number> = {
  free: 0, entry: 1, medium: 2, advanced: 3,
};
export async function recordScheduledDowngrade(
  db: LedgerDb,
  input: { accountId: string; targetTier: string; at: string },
) {
  if (!Object.hasOwn(TIER_RANK, input.targetTier))
    return { ok: false as const, duplicate: false,
      reason: "unknown_tier", price: null };
  const rows = await loadRows(db, input.accountId);
  if (rows.length === 0)
    return { ok: false as const, duplicate: false,
      reason: "unknown_account", price: null };
  const q = queryAccountRecord(rows, {
    accountId: input.accountId, viewerId: input.accountId,
    now: input.at,
  });
  if (!q.ok)
    return { ok: false as const, duplicate: false,
      reason: q.reason, price: null };
  const effective = q.summary.paid_term.effective_tier;
  if (q.summary.tier_change_pending &&
      q.summary.pending_tier === input.targetTier)
    return { ok: true as const, duplicate: true, pending: true,
      effective_tier: effective, pending_tier: input.targetTier,
      effective_at: q.summary.expires_at, price: null };
  if (TIER_RANK[input.targetTier] >= TIER_RANK[effective])
    return { ok: false as const, duplicate: false,
      reason: "not_a_downgrade", effective_tier: effective,
      price: null };
  const expiresAt = q.summary.expires_at;
  const honoured = expiresAt !== null &&
    Date.parse(expiresAt) > Date.parse(input.at) ? expiresAt : null;
  const move = await appendAccountRecordEvent(db, {
    accountId: input.accountId, kind: "downgrade", at: input.at,
    tier: input.targetTier,
    detailZh: honoured
      ? `降级到期生效·${effective}降至${input.targetTier}·${honoured}生效`
      : `降级立即生效·${effective}降至${input.targetTier}`,
    expiresAt: honoured,
  });
  if (!move.ok) return move;
  return { ok: true as const, duplicate: move.duplicate,
    pending: honoured !== null, effective_tier: effective,
    pending_tier: honoured ? input.targetTier : null,
    effective_at: honoured ?? input.at, price: null };
}

// Membership cancel record: the account ledger face must show
// the cancel downgrade to free with its 30-day recoverable
// window, same single write path. Pre-ledger accounts open
// their chain first; a ledger already at free (grant truth
// ahead of the ledger) records a capacity note instead of a
// shape-invalid downgrade. Detail names the recoverable
// deadline so a later re-cancel after re-upgrade is a new row.
export async function recordMembershipCancel(
  db: LedgerDb,
  input: { accountId: string; at: string; recoverableUntil: string },
) {
  const opened = await ensureRegistered(db, input.accountId, input.at);
  if (!opened.ok) return opened;
  const rows = await loadRows(db, input.accountId);
  const detail = `取消会员降至免费档·30天内可恢复至${input.recoverableUntil}`;
  if (rows.some((r) => r.detail_zh === detail))
    return { ok: true as const, duplicate: true, price: null };
  const current = [...rows].reverse().find((r) => r.tier)?.tier ?? "free";
  const move = current === "free"
    ? await appendAccountRecordEvent(db, {
        accountId: input.accountId, kind: "capacity", at: input.at,
        detailZh: detail,
      })
    : await appendAccountRecordEvent(db, {
        accountId: input.accountId, kind: "downgrade", at: input.at,
        tier: "free", detailZh: detail,
      });
  if (!move.ok) return move;
  return { ok: true as const, duplicate: move.duplicate, price: null };
}

// Data-pack expiry reclaim record: kind "switch" (the pack
// switch closes), never "data_pack" — distinct data_pack rows
// are the chosen-source count, a reclaim row there would
// inflate it. Deterministic detail makes repeats duplicate.
export async function recordDataPackReclaim(
  db: LedgerDb,
  input: { accountId: string; detailZh: string; at: string },
) {
  const opened = await ensureRegistered(db, input.accountId, input.at);
  if (!opened.ok) return opened;
  return appendAccountRecordEvent(db, {
    accountId: input.accountId, kind: "switch",
    at: input.at, detailZh: input.detailZh,
  });
}

// Membership cancel-restore record: the ledger face must show
// the tier coming back inside the 30-day window, same single
// write path. Detail names the cancel audit event so a later
// cancel/restore cycle is a new row; a ledger already at or
// above the restored tier (grant truth ahead) records a
// capacity note instead of a shape-invalid upgrade.
export async function recordMembershipRestore(
  db: LedgerDb,
  input: { accountId: string; tier: string; at: string; cancelEventId: string },
) {
  const opened = await ensureRegistered(db, input.accountId, input.at);
  if (!opened.ok) return opened;
  const rows = await loadRows(db, input.accountId);
  const detail = `取消恢复·30天内恢复至${input.tier}·取消事件${input.cancelEventId}`;
  if (rows.some((r) => r.detail_zh === detail))
    return { ok: true as const, duplicate: true, price: null };
  const order = ["free", "entry", "medium", "advanced"];
  const current = [...rows].reverse().find((r) => r.tier)?.tier ?? "free";
  // Restore hands back the term already paid for: the last
  // expiry the chain carried before the cancel downgrade.
  // No live term on the chain -> capacity note, never an
  // invented expiry (upgrade shape requires a future term).
  const term = [...rows].reverse().find((r) => r.expires_at)?.expires_at ?? null;
  const liveTerm = term && Date.parse(term) > Date.parse(input.at) ? term : null;
  const move = order.indexOf(current) >= order.indexOf(input.tier) || !liveTerm
    ? await appendAccountRecordEvent(db, {
        accountId: input.accountId, kind: "capacity", at: input.at,
        detailZh: detail,
      })
    : await appendAccountRecordEvent(db, {
        accountId: input.accountId, kind: "upgrade", at: input.at,
        tier: input.tier, detailZh: detail, expiresAt: liveTerm,
      });
  if (!move.ok) return move;
  return { ok: true as const, duplicate: move.duplicate, price: null };
}
