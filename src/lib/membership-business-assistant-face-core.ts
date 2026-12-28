// Business assistant switch face (业务助手开关面 2026-12-23):
// business assistant entry inside the cockpit, membership
// switch decides — advanced switch `business_assistant`
// default off; off previews task categories only and
// dispatch is refused named; on (or admin superset)
// dispatches and lists own assistant tasks from the
// admin_events ledger single source. price=null, sellable=0,
// purchasable=false until payment opening.

import { hasLoneSurrogate, sliceWholeChars } from "../text/chunk";
import {
  parseStoredPayload, validStoredCreatedAt,
} from "./membership-stored-payload-core";

export const BUSINESS_ASSISTANT_FEATURE = "business_assistant";
export const BUSINESS_ASSISTANT_CATEGORIES = [
  { key: "customer", name_zh: "客户跟进" },
  { key: "order", name_zh: "订单处理" },
  { key: "inventory", name_zh: "库存提醒" },
  { key: "finance", name_zh: "财务对账" },
  { key: "schedule", name_zh: "日程安排" },
  { key: "report", name_zh: "报表汇总" },
] as const;
const CATEGORY_ZH: Record<string, string> = Object.fromEntries(
  BUSINESS_ASSISTANT_CATEGORIES.map((c) => [c.key, c.name_zh]));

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

export function decideBusinessAssistantDispatch(
  verdict: Verdict, category: unknown, title: unknown,
) {
  if (!snapshotVerdict(verdict).allowed) {
    return { ok: false as const, reason: "business_assistant_switch_off", price: null, sellable: 0, purchasable: false };
  }
  if (typeof category !== "string" || !Object.hasOwn(CATEGORY_ZH, category)) {
    return { ok: false as const, reason: "unknown_business_category", price: null, sellable: 0, purchasable: false };
  }
  const t = typeof title === "string" && !hasLoneSurrogate(title)
    ? sliceWholeChars(title.trim(), 80) : "";
  if (!t) return { ok: false as const, reason: "invalid_task_title", price: null, sellable: 0, purchasable: false };
  return {
    ok: true as const, category, category_zh: CATEGORY_ZH[category],
    title: t, price: null, sellable: 0, purchasable: false,
  };
}

type FaceDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

export async function planBusinessAssistantFace(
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
  if (!accountId
    || (snap.role !== "admin" && accountId !== snap.userId)) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null, sellable: 0, purchasable: false };
  }
  const canDispatch = snap.role === "admin" || gate.allowed;
  const counts: Record<string, number> = Object.fromEntries(
    BUSINESS_ASSISTANT_CATEGORIES.map((c) => [c.key, 0]));
  type Task = {
    task_id: string; category: string; category_zh: string;
    title: string; created_at: number;
  };
  const tasks: Task[] = [];
  if (canDispatch) {
    // SQL time window + payload bound: future/text-time rows
    // must not eat the LIMIT 200 window and hide real tasks
    // (JS filtering after the fact cannot recover them).
    const ceiling = Date.now() + 60_000;
    const rows = (
      await db.prepare(
        `SELECT payload, created_at FROM admin_events
          WHERE event = 'business_assistant_dispatched' AND actor_id = ?
            AND created_at > 0 AND created_at <= ?
            AND length(payload) BETWEEN 1 AND 16384
          ORDER BY created_at DESC, rowid DESC LIMIT 200`,
      ).bind(accountId, ceiling)
        .all<{ payload: string; created_at: number }>()
    ).results ?? [];
    const seen = new Set<string>();
    for (const row of rows) {
      const createdAt = ownData(row, "created_at");
      if (!validStoredCreatedAt(createdAt)) continue;
      const p = parseStoredPayload(ownData(row, "payload"));
      if (!p) continue;
      const id = typeof p.task_id === "string" ? p.task_id : "";
      const cat = typeof p.category === "string" ? p.category : "";
      if (!id || id.length > 128 || hasLoneSurrogate(id) || seen.has(id) || !Object.hasOwn(CATEGORY_ZH, cat)) continue;
      seen.add(id);
      counts[cat]++;
      tasks.push({
        task_id: id, category: cat, category_zh: CATEGORY_ZH[cat],
        title: typeof p.title === "string" && p.title
          && !hasLoneSurrogate(p.title)
          ? sliceWholeChars(p.title, 80) : id,
        created_at: createdAt,
      });
    }
  }
  return {
    ok: true as const,
    account_id: accountId,
    feature: BUSINESS_ASSISTANT_FEATURE,
    can_dispatch: canDispatch,
    can_dispatch_reason: snap.role === "admin"
      ? "admin_superset_no_membership_gate"
      : canDispatch ? "advanced_entitlement"
      : gate.reason ?? "switch_off",
    categories: BUSINESS_ASSISTANT_CATEGORIES.map((c) => ({
      ...c, count: counts[c.key],
    })),
    tasks,
    total_count: tasks.length,
    counts,
    summary_zh: canDispatch
      ? `业务助手共${tasks.length}件任务，可派六类业务`
      : "业务助手开关未开通：可看分类，开通会员后派单",
    price: null,
    sellable: 0,
    purchasable: false,
  };
}
