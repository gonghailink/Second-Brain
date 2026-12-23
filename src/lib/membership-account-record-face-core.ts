// Account record cockpit face (会员账号账本驾驶舱消费面
// 2026-12-23): the ledger core derived current tier / expiry /
// payment history / paid-awaiting-grant, but only tests consumed
// it — a member in the cockpit could not see their own account
// record. This face reads the stored ledger rows and derives
// through queryAccountRecord alone (同一账本单源, frontend never
// recomputes). Session-scoped like my_orders: member reads only
// their own account, admin audits a target. Unregistered or
// broken ledger refuses by name, never an invented record.
// price=null, sellable=0 until payment opening is approved.
import {
  queryAccountRecord,
  type AccountRecordEvent,
} from "./membership-account-record-core";
import { planPackageFourTier } from "./package-four-tier-core";

type AccountRecordDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

export async function planAccountRecordFace(
  db: AccountRecordDb,
  session: { userId: string; role: string },
  targetUserId?: string,
  nowIso: string = new Date().toISOString(),
) {
  const accountId = targetUserId || session.userId;
  if (session.role !== "admin" && accountId !== session.userId) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null };
  }
  const rows = (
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
  const result = queryAccountRecord(rows, {
    accountId,
    viewerId: session.userId,
    viewerIsAdmin: session.role === "admin",
    now: nowIso,
  });
  if (!result.ok) return { ...result, price: null };
  const effectiveTier =
    result.summary.tier_effective_now ?? result.summary.tier;
  const current_tier_zh =
    planPackageFourTier().tiers.find((t) => t.tier === effectiveTier)
      ?.label_zh ?? "未知档位";
  return {
    ...result,
    current_tier_zh,
    scope:
      session.role === "admin" && accountId !== session.userId
        ? "admin_panel"
        : "session_user",
  };
}
