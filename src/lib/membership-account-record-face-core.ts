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
import { hasLoneSurrogate } from "../text/chunk";

// Own-enumerable snapshot, read once: inherited
// role:"admin"/userId must not impersonate an admin
// nobody authenticated, accessor never invoked
// (flipping getter could pass gate, vanish at render),
// target bounded clean code. sellable=0 unchanged.
function ownData(o: unknown, k: string): unknown {
  if (!o || typeof o !== "object" || Array.isArray(o)) return undefined;
  const d = Object.getOwnPropertyDescriptor(o, k);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}
function cleanCode(v: unknown, max: number): string | null {
  return typeof v === "string" && v.length >= 1 && v.length <= max
    && !hasLoneSurrogate(v) && !/[\u0000-\u001f\u007f]/.test(v) ? v : null;
}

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
  const snap = {
    userId: cleanCode(ownData(session, "userId"), 128),
    role: cleanCode(ownData(session, "role"), 32),
  };
  const target = cleanCode(targetUserId, 128);
  if (targetUserId && !target) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null, sellable: 0 as const, purchasable: false as const };
  }
  const accountId = target || snap.userId;
  if (!accountId || (snap.role !== "admin" && accountId !== snap.userId)) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null, sellable: 0 as const, purchasable: false as const };
  }
  const rows = (
    await db
      .prepare(
        `SELECT seq, account_id, kind, at, tier, detail_zh, order_ref, expires_at
           FROM membership_account_record_events
          WHERE account_id = ? AND seq > 0
            AND (detail_zh IS NULL OR length(detail_zh) <= 4096)
          ORDER BY seq ASC
          LIMIT 5000`,
      )
      .bind(accountId)
      .all<AccountRecordEvent>()
  ).results ?? [];
  const result = queryAccountRecord(rows, {
    accountId,
    viewerId: snap.userId as string,
    viewerIsAdmin: snap.role === "admin",
    now: nowIso,
  });
  if (!result.ok) return { ...result, price: null, sellable: 0 as const, purchasable: false as const };
  const effectiveTier =
    result.summary.tier_effective_now ?? result.summary.tier;
  const current_tier_zh =
    planPackageFourTier().tiers.find((t) => t.tier === effectiveTier)
      ?.label_zh ?? "未知档位";
  return {
    ...result,
    current_tier_zh,
    sellable: 0 as const,
    purchasable: false as const,
    scope:
      snap.role === "admin" && accountId !== snap.userId
        ? "admin_panel"
        : "session_user",
  };
}
