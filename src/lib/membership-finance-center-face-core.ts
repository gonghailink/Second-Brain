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
// price=null, sellable=0, purchasable=false until payment opening.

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

// Own-enumerable snapshot, read once: an inherited
// allowed:true / role:"admin" must not impersonate a switch
// verdict or an admin session nobody issued, accessor
// properties are never invoked (a flipping getter could pass
// the gate and vanish at dispatch), and the echoed reason is
// a bounded clean code, never unbounded raw text.
function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return undefined;
  }
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}
function cleanCode(v: unknown, max: number): string | null {
  return typeof v === "string" && v.length >= 1 && v.length <= max
    && !hasLoneSurrogate(v) && !/[\u0000-\u001f\u007f]/.test(v)
    ? v : null;
}
function snapshotVerdict(verdict: Verdict) {
  return {
    allowed: ownData(verdict, "allowed") === true,
    reason: cleanCode(ownData(verdict, "reason"), 128),
  };
}
function snapshotSession(
  session: { userId: string; role: string } | null | undefined,
) {
  return {
    userId: cleanCode(ownData(session, "userId"), 128),
    role: cleanCode(ownData(session, "role"), 32),
  };
}

export function decideFinanceCenterRecord(
  verdict: Verdict, category: unknown, title: unknown, amount: unknown,
) {
  if (!snapshotVerdict(verdict).allowed) {
    return { ok: false as const, reason: "finance_center_switch_off", price: null, sellable: 0, purchasable: false };
  }
  if (typeof category !== "string" || !Object.hasOwn(CATEGORY_ZH, category)) {
    return { ok: false as const, reason: "unknown_finance_category", price: null, sellable: 0, purchasable: false };
  }
  const t = typeof title === "string" && !hasLoneSurrogate(title)
    ? sliceWholeChars(title.trim(), 80) : "";
  if (!t) return { ok: false as const, reason: "invalid_finance_title", price: null, sellable: 0, purchasable: false };
  if (typeof amount !== "number" || !Number.isInteger(amount) ||
      amount <= 0 || amount > MAX_AMOUNT_CENTS) {
    return { ok: false as const, reason: "invalid_finance_amount", price: null, sellable: 0, purchasable: false };
  }
  return {
    ok: true as const, category, category_zh: CATEGORY_ZH[category],
    title: t, amount_cents: amount, price: null, sellable: 0, purchasable: false,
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
  const snap = snapshotSession(session);
  const gate = snapshotVerdict(verdict);
  const target = cleanCode(targetUserId, 128);
  if (targetUserId && !target) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null, sellable: 0, purchasable: false };
  }
  const accountId = target || snap.userId;
  // Finance data is private: nobody reads another user's raw
  // entries, admin included — account must be the caller's own.
  if (!accountId || accountId !== snap.userId) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null, sellable: 0, purchasable: false };
  }
  const canRecord = snap.role === "admin" || gate.allowed;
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
    // SQL time window + payload bound: future/text-time rows
    // must not eat the LIMIT 200 window and hide real entries
    // (JS filtering after the fact cannot recover them).
    const ceiling = Date.now() + 60_000;
    const rows = (
      await db.prepare(
        `SELECT payload, created_at FROM admin_events
          WHERE event = 'finance_center_recorded' AND actor_id = ?
            AND created_at > 0 AND created_at <= ?
            AND length(payload) BETWEEN 1 AND 16384
          ORDER BY created_at DESC, rowid DESC LIMIT 200`,
      ).bind(accountId, ceiling)
        .all<{ payload: string; created_at: number }>()
    ).results ?? [];
    rows.sort((a, b) => b.created_at - a.created_at);
    const seen = new Set<string>();
    for (const row of rows) {
      const createdAt = ownData(row, "created_at");
      if (!validStoredCreatedAt(createdAt)) continue;
      const p = parseStoredPayload(ownData(row, "payload"));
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
        created_at: createdAt,
      });
    }
  }
  return {
    ok: true as const,
    account_id: accountId,
    feature: FINANCE_CENTER_FEATURE,
    can_record: canRecord,
    can_record_reason: snap.role === "admin"
      ? "admin_superset_no_membership_gate"
      : canRecord ? "advanced_entitlement"
      : gate.reason ?? "switch_off",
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
    sellable: 0,
    purchasable: false,
  };
}
