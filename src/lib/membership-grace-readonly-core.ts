// Grace readonly enforcement (宽限只读执法 2026-12-23): the
// account ledger already derives paid_term.state=grace with
// readonly=true (expiry + graceDays, default 7, configurable
// in-core), but no write path ever consulted it — a member in
// grace could still connect devices, select sources, write
// storage, open shops. This gate reads the SAME ledger single
// source (queryAccountRecord alone, never recomputed dates):
// in grace, writes refuse named grace_readonly with no ledger
// row; read/export/renew stay open (只读导出,续费恢复).
// Past grace the effective tier is free and the free-tier
// gates govern — this gate does not double-refuse. Broken
// ledger fails closed for writes only. price=null.
import {
  queryAccountRecord,
  type AccountRecordEvent,
} from "./membership-account-record-core";

export type GraceAction = "write" | "read" | "export" | "renew";

export function decideGraceAction(
  rows: AccountRecordEvent[],
  accountId: string,
  nowIso: string,
  action: GraceAction,
) {
  if (action !== "write") {
    return { allowed: true, action, state: null as string | null,
      readonly: false, reason: "grace_open_action", price: null };
  }
  const result = queryAccountRecord(rows, {
    accountId, viewerId: accountId, viewerIsAdmin: false, now: nowIso,
  });
  if (!result.ok) {
    // No ledger chain yet (pre-ledger account) is not grace;
    // a present-but-broken chain fails closed.
    if (rows.length === 0) {
      return { allowed: true, action, state: "free",
        readonly: false, reason: "no_ledger_chain", price: null };
    }
    return { allowed: false, action, state: null,
      readonly: true, reason: "account_ledger_invalid", price: null };
  }
  const term = result.summary.paid_term;
  if (term.state === "grace") {
    return {
      allowed: false, action, state: term.state, readonly: true,
      reason: "grace_readonly",
      expires_at: term.expires_at, grace_ends_at: term.grace_ends_at,
      grace_days_remaining: term.grace_days_remaining,
      summary_zh: "付费档宽限期只读保留：可查看与导出，续费后恢复写入",
      price: null,
    };
  }
  return { allowed: true, action, state: term.state,
    readonly: term.readonly, reason: "not_in_grace", price: null };
}
