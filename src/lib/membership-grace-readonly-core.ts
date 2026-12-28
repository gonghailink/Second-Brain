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

const MAX_ROWS = 10000;
function cleanCode(v: unknown, max: number): v is string {
  if (typeof v !== "string" || v.length === 0 || v.length > max) return false;
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    if (c <= 0x1f || c === 0x7f || c === 0xfffd) return false;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = v.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return false;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
}

export function decideGraceAction(
  rows: AccountRecordEvent[],
  accountId: string,
  nowIso: string,
  action: GraceAction,
) {
  // Closed action set: anything outside the four named actions
  // (a typo'd "Write"/"write ", a lone-surrogate string, a
  // non-string from a JS caller) used to fall into the open
  // branch — allowed:true with the raw value echoed back, so a
  // misspelled write bypassed grace entirely. Unknown actions
  // fail closed and are never echoed.
  if (action !== "write" && action !== "read" &&
      action !== "export" && action !== "renew") {
    return { allowed: false, action: null, state: null as string | null,
      readonly: true, reason: "grace_action_invalid", price: null, sellable: 0, purchasable: false };
  }
  if (action !== "write") {
    return { allowed: true, action, state: null as string | null,
      readonly: false, reason: "grace_open_action", price: null, sellable: 0, purchasable: false };
  }
  if (!Array.isArray(rows)) {
    return { allowed: false, action, state: null,
      readonly: true, reason: "account_ledger_invalid", price: null, sellable: 0, purchasable: false };
  }
  if (rows.length > MAX_ROWS || !cleanCode(accountId, 128) ||
      !cleanCode(nowIso, 64) || Number.isNaN(Date.parse(nowIso))) {
    return { allowed: false, action, state: null,
      readonly: true, reason: "account_ledger_invalid",
      price: null, sellable: 0, purchasable: false };
  }
  const result = queryAccountRecord(rows, {
    accountId, viewerId: accountId, viewerIsAdmin: false, now: nowIso,
  });
  if (!result.ok) {
    // No ledger chain yet (pre-ledger account) is not grace;
    // a present-but-broken chain fails closed.
    if (rows.length === 0) {
      return { allowed: true, action, state: "free",
        readonly: false, reason: "no_ledger_chain", price: null, sellable: 0, purchasable: false };
    }
    return { allowed: false, action, state: null,
      readonly: true, reason: "account_ledger_invalid", price: null, sellable: 0, purchasable: false };
  }
  const term = result.summary.paid_term;
  if (term.state === "grace") {
    return {
      allowed: false, action, state: term.state, readonly: true,
      reason: "grace_readonly",
      expires_at: term.expires_at, grace_ends_at: term.grace_ends_at,
      grace_days_remaining: term.grace_days_remaining,
      summary_zh: "付费档宽限期只读保留：可查看与导出，续费后恢复写入",
      price: null, sellable: 0, purchasable: false,
    };
  }
  return { allowed: true, action, state: term.state,
    readonly: term.readonly, reason: "not_in_grace", price: null, sellable: 0, purchasable: false };
}
