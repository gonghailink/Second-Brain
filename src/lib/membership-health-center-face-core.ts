// Health center switch face (健康中心面 2026-12-23):
// user health entry inside the cockpit, membership switch
// decides — advanced switch `health_center` default off;
// off previews categories only and recording is refused
// named; on (or admin superset for own records) records
// and lists own health entries from the admin_events
// ledger single source. Health data is private: nobody
// reads another user's raw entries, admin included.
// price=null, purchasable=false until payment opening.

import { hasLoneSurrogate, sliceWholeChars } from "../text/chunk";
import {
  parseStoredPayload, validStoredCreatedAt,
} from "./membership-stored-payload-core";

export const HEALTH_CENTER_FEATURE = "health_center";
export const HEALTH_CENTER_CATEGORIES = [
  { key: "sleep", name_zh: "睡眠" },
  { key: "activity", name_zh: "运动" },
  { key: "nutrition", name_zh: "饮食" },
  { key: "mind", name_zh: "心情" },
  { key: "checkup", name_zh: "体检" },
  { key: "reminder", name_zh: "健康提醒" },
] as const;
const CATEGORY_ZH: Record<string, string> = Object.fromEntries(
  HEALTH_CENTER_CATEGORIES.map((c) => [c.key, c.name_zh]));

type Verdict = { allowed?: unknown; reason?: unknown } | null | undefined;

export function decideHealthCenterRecord(
  verdict: Verdict, category: unknown, title: unknown,
) {
  if (!verdict || verdict.allowed !== true) {
    return { ok: false as const, reason: "health_center_switch_off", price: null };
  }
  if (typeof category !== "string" || !Object.hasOwn(CATEGORY_ZH, category)) {
    return { ok: false as const, reason: "unknown_health_category", price: null };
  }
  const t = typeof title === "string" && !hasLoneSurrogate(title)
    ? sliceWholeChars(title.trim(), 80) : "";
  if (!t) return { ok: false as const, reason: "invalid_health_title", price: null };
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

export async function planHealthCenterFace(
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
    HEALTH_CENTER_CATEGORIES.map((c) => [c.key, 0]));
  type Entry = {
    entry_id: string; category: string; category_zh: string;
    title: string; created_at: number;
  };
  const entries: Entry[] = [];
  if (canRecord) {
    const rows = (
      await db.prepare(
        `SELECT payload, created_at FROM admin_events
          WHERE event = 'health_center_recorded' AND actor_id = ?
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
      if (!id || id.length > 128 || hasLoneSurrogate(id) || seen.has(id) || !Object.hasOwn(CATEGORY_ZH, cat)) continue;
      seen.add(id);
      counts[cat]++;
      entries.push({
        entry_id: id, category: cat, category_zh: CATEGORY_ZH[cat],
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
    feature: HEALTH_CENTER_FEATURE,
    can_record: canRecord,
    can_record_reason: session.role === "admin"
      ? "admin_superset_no_membership_gate"
      : canRecord ? "advanced_entitlement"
      : typeof verdict?.reason === "string" ? verdict.reason : "switch_off",
    categories: HEALTH_CENTER_CATEGORIES.map((c) => ({
      ...c, count: counts[c.key],
    })),
    entries,
    total_count: entries.length,
    counts,
    summary_zh: canRecord
      ? `健康中心共${entries.length}条记录，可记六类健康`
      : "健康中心开关未开通：可看分类，开通会员后记录",
    price: null,
    purchasable: false,
  };
}
