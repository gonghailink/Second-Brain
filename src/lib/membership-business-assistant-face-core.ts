// Business assistant switch face (业务助手开关面 2026-12-23):
// business assistant entry inside the cockpit, membership
// switch decides — advanced switch `business_assistant`
// default off; off previews task categories only and
// dispatch is refused named; on (or admin superset)
// dispatches and lists own assistant tasks from the
// admin_events ledger single source. price=null,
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

export function decideBusinessAssistantDispatch(
  verdict: Verdict, category: unknown, title: unknown,
) {
  if (!verdict || verdict.allowed !== true) {
    return { ok: false as const, reason: "business_assistant_switch_off", price: null };
  }
  if (typeof category !== "string" || !Object.hasOwn(CATEGORY_ZH, category)) {
    return { ok: false as const, reason: "unknown_business_category", price: null };
  }
  const t = typeof title === "string" && !hasLoneSurrogate(title)
    ? sliceWholeChars(title.trim(), 80) : "";
  if (!t) return { ok: false as const, reason: "invalid_task_title", price: null };
  return {
    ok: true as const, category, category_zh: CATEGORY_ZH[category],
    title: t, price: null,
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
  const accountId = targetUserId || session.userId;
  if (session.role !== "admin" && accountId !== session.userId) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null };
  }
  const canDispatch = session.role === "admin" || verdict?.allowed === true;
  const counts: Record<string, number> = Object.fromEntries(
    BUSINESS_ASSISTANT_CATEGORIES.map((c) => [c.key, 0]));
  type Task = {
    task_id: string; category: string; category_zh: string;
    title: string; created_at: number;
  };
  const tasks: Task[] = [];
  if (canDispatch) {
    const rows = (
      await db.prepare(
        `SELECT payload, created_at FROM admin_events
          WHERE event = 'business_assistant_dispatched' AND actor_id = ?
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
        created_at: row.created_at,
      });
    }
  }
  return {
    ok: true as const,
    account_id: accountId,
    feature: BUSINESS_ASSISTANT_FEATURE,
    can_dispatch: canDispatch,
    can_dispatch_reason: session.role === "admin"
      ? "admin_superset_no_membership_gate"
      : canDispatch ? "advanced_entitlement"
      : typeof verdict?.reason === "string" ? verdict.reason : "switch_off",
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
    purchasable: false,
  };
}
