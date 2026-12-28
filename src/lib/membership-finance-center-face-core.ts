// Finance center switch face (财务中心面 2026-12-23):
// user finance entry inside the cockpit, membership switch
// decides — advanced switch `finance_center` default off;
// off previews categories only and recording is refused
// named; on (or admin superset for own records) records
// and lists own finance entries from the admin_events
// ledger single source, with income/expense/balance totals
// derived from the same rows. Finance data is private:
// nobody reads another user's raw entries, admin included.
// Amounts are integer cents, never fabricated.
// price=null, purchasable=false until payment opening.

import { hasLoneSurrogate, sliceWholeChars } from "../text/chunk";
import {
  parseStoredPayload, validStoredCreatedAt,
} from "./membership-stored-payload-core";

export const FINANCE_CENTER_FEATURE = "finance_center";
export const FINANCE_CENTER_CATEGORIES = [
  { key: "income", name_zh: "收入" },
  { key: "expense", name_zh: "支出" },
  { key: "budget", name_zh: "预算" },
  { key: "bill", name_zh: "账单" },
  { key: "asset", name_zh: "资产" },
  { key: "reminder", name_zh: "财务提醒" },
] as const;
const CATEGORY_ZH: Record<string, string> = Object.fromEntries(
  FINANCE_CENTER_CATEGORIES.map((c) => [c.key, c.name_zh]));
const MAX_AMOUNT_CENTS = 100_000_000_00;

type Verdict = { allowed?: unknown; reason?: unknown } | null | undefined;

export function decideFinanceCenterRecord(
  verdict: Verdict, category: unknown, title: unknown, amount: unknown,
) {
  if (!verdict || verdict.allowed !== true) {
    return { ok: false as const, reason: "finance_center_switch_off", price: null };
  }
  if (typeof category !== "string" || !Object.hasOwn(CATEGORY_ZH, category)) {
    return { ok: false as const, reason: "unknown_finance_category", price: null };
  }
  const t = typeof title === "string" && !hasLoneSurrogate(title)
    ? sliceWholeChars(title.trim(), 80) : "";
  if (!t) return { ok: false as const, reason: "invalid_finance_title", price: null };
  if (typeof amount !== "number" || !Number.isInteger(amount) ||
      amount <= 0 || amount > MAX_AMOUNT_CENTS) {
    return { ok: false as const, reason: "invalid_finance_amount", price: null };
  }
  return {
    ok: true as const, category, category_zh: CATEGORY_ZH[category],
    title: t, amount_cents: amount, price: null,
  };
}

type FaceDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

export async function planFinanceCenterFace(
  db: FaceDb,
  session: { userId: string; role: string },
  verdict: Verdict,
  targetUserId?: string,
) {
  const accountId = targetUserId || session.userId;
  if (accountId !== session.userId) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null };
  }
  const canRecord = session.role === "admin" || verdict?.allowed === true;
  const counts: Record<string, number> = Object.fromEntries(
    FINANCE_CENTER_CATEGORIES.map((c) => [c.key, 0]));
  type Entry = {
    entry_id: string; category: string; category_zh: string;
    title: string; amount_cents: number; created_at: number;
  };
  const entries: Entry[] = [];
  let incomeCents = 0;
  let expenseCents = 0;
  if (canRecord) {
    const rows = (
      await db.prepare(
        `SELECT payload, created_at FROM admin_events
          WHERE event = 'finance_center_recorded' AND actor_id = ?
          ORDER BY created_at DESC, rowid DESC LIMIT 200`,
      ).bind(accountId)
        .all<{ payload: string; created_at: number }>()
    ).results ?? [];
    rows.sort((a, b) => b.created_at - a.created_at);
    const seen = new Set<string>();
    for (const row of rows) {
      if (!validStoredCreatedAt(row.created_at)) continue;
      const p = parseStoredPayload(row.payload);
      if (!p) continue;
      const id = typeof p.entry_id === "string" ? p.entry_id : "";
      const cat = typeof p.category === "string" ? p.category : "";
      const amt = p.amount_cents;
      if (!id || id.length > 128 || hasLoneSurrogate(id) || seen.has(id) || !Object.hasOwn(CATEGORY_ZH, cat)) continue;
      if (typeof amt !== "number" || !Number.isInteger(amt) ||
          amt <= 0 || amt > MAX_AMOUNT_CENTS) continue;
      seen.add(id);
      counts[cat]++;
      if (cat === "income") incomeCents += amt;
      if (cat === "expense") expenseCents += amt;
      entries.push({
        entry_id: id, category: cat, category_zh: CATEGORY_ZH[cat],
        title: typeof p.title === "string" && p.title
          && !hasLoneSurrogate(p.title)
          ? sliceWholeChars(p.title, 80) : id,
        amount_cents: amt,
        created_at: row.created_at,
      });
    }
  }
  return {
    ok: true as const,
    account_id: accountId,
    feature: FINANCE_CENTER_FEATURE,
    can_record: canRecord,
    can_record_reason: session.role === "admin"
      ? "admin_superset_no_membership_gate"
      : canRecord ? "advanced_entitlement"
      : typeof verdict?.reason === "string" ? verdict.reason : "switch_off",
    categories: FINANCE_CENTER_CATEGORIES.map((c) => ({
      ...c, count: counts[c.key],
    })),
    entries,
    total_count: entries.length,
    counts,
    income_cents: incomeCents,
    expense_cents: expenseCents,
    balance_cents: incomeCents - expenseCents,
    summary_zh: canRecord
      ? `财务中心共${entries.length}条记录，结余${((incomeCents - expenseCents) / 100).toFixed(2)}元`
      : "财务中心开关未开通：可看分类，开通会员后记账",
    price: null,
    purchasable: false,
  };
}
