// Learning center switch face （学习中心面 2026-12-23):
// user learning entry, membership switch decides — advanced
// switch `learning_center` default off, switch off previews
// categories only and recording progress is refused named;
// switch on (or admin superset) starts/completes lessons and
// lists own progress from the admin_events ledger single
// source (started + completed events, latest status wins).
// Cockpit design fused: 学习 = brain knowledge, categories
// mirror brain/skill/data/business/creation knowledge lines.
// sellable=0, price=null, sellable=0, purchasable=false until payment opening.

import { hasLoneSurrogate, sliceWholeChars } from "../text/chunk";
import {
  parseStoredPayload, validStoredCreatedAt,
} from "./membership-stored-payload-core";

export const LEARNING_CENTER_FEATURE = "learning_center";
export const LEARNING_CATEGORIES = [
  { key: "brain", name_zh: "大脑知识" },
  { key: "skill", name_zh: "技能运用" },
  { key: "data", name_zh: "数据分析" },
  { key: "business", name_zh: "经营营销" },
  { key: "creation", name_zh: "创作设计" },
] as const;
const CATEGORY: Record<string, (typeof LEARNING_CATEGORIES)[number]> =
  Object.fromEntries(LEARNING_CATEGORIES.map((c) => [c.key, c]));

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

export function decideLearningProgress(
  verdict: Verdict, action: unknown, category: unknown, title: unknown,
) {
  if (!snapshotVerdict(verdict).allowed) {
    return { ok: false as const, reason: "learning_center_switch_off", price: null, sellable: 0, purchasable: false };
  }
  if (action !== "start" && action !== "complete") {
    return { ok: false as const, reason: "unknown_learning_action", price: null, sellable: 0, purchasable: false };
  }
  if (typeof category !== "string" || !Object.hasOwn(CATEGORY, category)) {
    return { ok: false as const, reason: "unknown_learning_category", price: null, sellable: 0, purchasable: false };
  }
  const t = typeof title === "string" && !hasLoneSurrogate(title)
    ? sliceWholeChars(title.trim(), 80) : "";
  if (!t) return { ok: false as const, reason: "invalid_lesson_title", price: null, sellable: 0, purchasable: false };
  return {
    ok: true as const, action, category,
    category_zh: CATEGORY[category].name_zh, title: t, price: null,
    sellable: 0, purchasable: false,
  };
}

type FaceDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

export async function planLearningCenterFace(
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
  if (!accountId || (snap.role !== "admin" && accountId !== snap.userId)) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null, sellable: 0, purchasable: false };
  }
  const canLearn = snap.role === "admin" || gate.allowed;
  const counts: Record<string, number> = Object.fromEntries(
    LEARNING_CATEGORIES.map((c) => [c.key, 0]));
  type Lesson = {
    lesson_id: string; category: string; category_zh: string;
    title: string; status: "in_progress" | "completed";
    updated_at: number;
  };
  const byId = new Map<string, Lesson>();
  if (canLearn) {
    // SQL time window + payload bound: future/text-time rows
    // must not eat the LIMIT 400 window and hide real lessons
    // (JS filtering after the fact cannot recover them).
    const ceiling = Date.now() + 60_000;
    const rawRows = (
      await db.prepare(
        `SELECT event, payload, created_at FROM admin_events
          WHERE event IN ('learning_lesson_started',
                          'learning_lesson_completed')
            AND actor_id = ?
            AND created_at > 0 AND created_at <= ?
            AND length(payload) BETWEEN 1 AND 16384
          ORDER BY created_at ASC, rowid ASC LIMIT 400`,
      ).bind(accountId, ceiling)
        .all<{ event: string; payload: string; created_at: number }>()
    ).results ?? [];
    const rows = rawRows.map((row) => ({
      event: ownData(row, "event"),
      payload: ownData(row, "payload"),
      created_at: ownData(row, "created_at"),
    })).filter((row): row is {
      event: unknown; payload: unknown; created_at: number;
    } => validStoredCreatedAt(row.created_at))
      .sort((a, b) => a.created_at - b.created_at);
    for (const row of rows) {
      if (row.event !== "learning_lesson_started"
        && row.event !== "learning_lesson_completed") continue;
      const p = parseStoredPayload(row.payload);
      if (!p) continue;
      const id = typeof p.lesson_id === "string" ? p.lesson_id : "";
      const category = typeof p.category === "string" ? p.category : "";
      if (!id || id.length > 128 || hasLoneSurrogate(id) || !Object.hasOwn(CATEGORY, category)) continue;
      const status = row.event === "learning_lesson_completed"
        ? "completed" as const : "in_progress" as const;
      const prev = byId.get(id);
      // Completed is terminal: a later duplicate start never
      // regresses a finished lesson.
      if (prev?.status === "completed" && status === "in_progress") continue;
      byId.set(id, {
        lesson_id: id, category, category_zh: CATEGORY[category].name_zh,
        title: typeof p.title === "string" && p.title
          && !hasLoneSurrogate(p.title)
          ? sliceWholeChars(p.title, 80) : prev?.title ?? id,
        status, updated_at: row.created_at,
      });
    }
  }
  const lessons = [...byId.values()]
    .sort((a, b) => b.updated_at - a.updated_at);
  for (const l of lessons) counts[l.category]++;
  const completed = lessons.filter((l) => l.status === "completed").length;
  return {
    ok: true as const,
    account_id: accountId,
    feature: LEARNING_CENTER_FEATURE,
    can_learn: canLearn,
    can_learn_reason: snap.role === "admin"
      ? "admin_superset_no_membership_gate"
      : canLearn ? "advanced_entitlement"
      : gate.reason ?? "switch_off",
    categories: LEARNING_CATEGORIES.map((c) => ({
      ...c, count: counts[c.key],
    })),
    lessons,
    total_count: lessons.length,
    completed_count: completed,
    in_progress_count: lessons.length - completed,
    counts,
    summary_zh: canLearn
      ? `学习共${lessons.length}课，完成${completed}课`
      : "学习中心开关未开通：可看分类，开通会员后学习",
    price: null,
    sellable: 0,
    purchasable: false,
  };
}
