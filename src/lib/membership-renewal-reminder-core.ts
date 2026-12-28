// Renewal reminder face (到期续费提醒 2026-12-23): the account
// ledger already derives paid_term.reminder_due_now (reminder
// window configurable in-core, default 7d), but the cockpit
// notification inbox only listed entry_events — a paid tier
// expiring never notified its owner. This derives ONE named
// reminder item from the same ledger single source
// (queryAccountRecord alone, never recomputed dates) for the
// notification column to merge into inbox/unread. Deterministic
// id per expiry so the existing notification_ack ledger gives
// it real read state; a renewal moves expiry, so a fresh
// reminder is a fresh id. Free/unknown/broken ledger: null,
// never an invented reminder. price=null, sellable=0: remind
// only, no charge, no auto-renew.
import {
  queryAccountRecord,
  type AccountRecordEvent,
} from "./membership-account-record-core";

export function deriveRenewalReminder(
  rows: AccountRecordEvent[],
  accountId: string,
  nowIso: string,
) {
  // Own-face bounds: unbounded rows / malformed id / bad clock
  // read as no reminder, never crash or invent one.
  if (!Array.isArray(rows) || rows.length > 10000) return null;
  if (typeof accountId !== "string" ||
      !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(accountId)) return null;
  if (typeof nowIso !== "string" || nowIso.length > 64 ||
      !Number.isFinite(Date.parse(nowIso))) return null;
  const result = queryAccountRecord(rows, {
    accountId,
    viewerId: accountId,
    viewerIsAdmin: false,
    now: nowIso,
  });
  if (!result.ok) return null;
  const term = result.summary.paid_term;
  if (!term.reminder_due_now || !term.expires_at) return null;
  const days = term.days_remaining;
  return {
    id: `renewal-reminder:${term.expires_at}`,
    entry_id: null,
    actor_id: "system",
    event: "membership_renewal_reminder",
    created_at: Date.parse(term.reminder_at ?? nowIso),
    state: term.state,
    tier: term.effective_tier,
    expires_at: term.expires_at,
    reminder_at: term.reminder_at,
    grace_ends_at: term.grace_ends_at,
    days_remaining: days,
    summary_zh: term.state === "grace"
      ? "付费档已到期进入宽限期（只读保留），续费恢复全部功能"
      : `付费档将在${days}天后到期，续费保持功能不中断`,
    price: null,
    sellable: 0,
    purchasable: false,
  };
}
