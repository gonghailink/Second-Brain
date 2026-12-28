// Skill center cockpit face (用户AI创作中心·技能中心面
// 2026-12-23): the member's AI skills — list, categories,
// frequent vs dusty （常用吃灰）, self-built first — in one
// cockpit face. Truth is the insert-only admin_events ledger
// (user_skill_registered / user_skill_used /
// user_skill_annotated, latest annotation wins); tier from
// the account record face. Switch decides: basic list is
// free for every tier, annotation management （标注/留意）
// is the advanced-tier switch (admin superset) — basic
// tiers neither annotate nor read notes back. Session-
// scoped; admin may audit a target. price=null,
// purchasable=false until payment opening.
import { planAccountRecordFace } from "./membership-account-record-face-core";
import {
  hasLoneSurrogate, sliceWholeChars, stripLoneSurrogates,
} from "../text/chunk";

type SkillCenterDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

const DAY = 86400000;
const FREQUENT_WINDOW_MS = 30 * DAY;

// Own-enumerable snapshot, read once: an inherited
// role:"admin" / userId must not impersonate an admin
// session nobody authenticated (audit another user's
// skills plus the annotation superset), hidden fields read
// absent, accessor properties are never invoked (a flipping
// getter could pass the gate as admin and vanish at
// render), and the target id is a bounded clean code.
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

export async function planSkillCenterFace(
  db: SkillCenterDb,
  session: { userId: string; role: string },
  targetUserId?: string,
  nowMs: number = Date.now(),
) {
  const snap = {
    userId: cleanCode(ownData(session, "userId"), 128),
    role: cleanCode(ownData(session, "role"), 32),
  };
  const target = targetUserId === undefined
    ? null : cleanCode(targetUserId, 128);
  if (targetUserId !== undefined && !target) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null, sellable: 0, purchasable: false };
  }
  const accountId = target || snap.userId;
  if (!accountId || (snap.role !== "admin" && accountId !== snap.userId)) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null, sellable: 0, purchasable: false };
  }
  if (!Number.isFinite(nowMs) || nowMs <= 0) nowMs = Date.now();
  const rows = (
    await db
      .prepare(
        // SQL window: future/text-time skill rows and
        // unbounded payloads were fetched whole before the
        // JS rebuild below could drop them.
        `SELECT event, payload, created_at FROM admin_events
          WHERE target_user_id = ?
            AND event IN ('user_skill_registered', 'user_skill_used',
                          'user_skill_annotated')
            AND created_at > 0 AND created_at <= ?
            AND length(payload) BETWEEN 1 AND 16384
          ORDER BY created_at ASC, rowid ASC LIMIT 5000`,
      )
      .bind(accountId, nowMs + 60000)
      .all<{ event: string; payload: string; created_at: number }>()
  ).results ?? [];

  type Skill = {
    skill_key: string; name_zh: string; category: string;
    self_built: boolean; use_count: number;
    last_used_at: number | null; note_zh: string | null;
    watch: boolean;
  };
  // Stored rows rebuild to producer shape (会员技能中心存量面):
  // a polluted ledger row (old writer, hand-edited DB) carried
  // unbounded lone-surrogate skill_key/name/category/note raw to
  // the cockpit — the first UTF-8 encode rewrites the half-char
  // to U+FFFD, so the face shows text the ledger never held and
  // a lone-surrogate key collides with the replacement-char key.
  // Payload was parsed unbounded and a "null" payload threw the
  // whole face; a future used_at faked 常用. Bad identity rows
  // skip whole (never strip-and-collide); display text strips
  // half-chars and whole-char caps; bad/future use time counts
  // the use but never sets last_used_at.
  const cleanText = (v: unknown, max: number): string | null => {
    if (typeof v !== "string") return null;
    const cleaned = sliceWholeChars(stripLoneSurrogates(v), max);
    return cleaned ? cleaned : null;
  };
  const byKey = new Map<string, Skill>();
  for (const rawRow of rows) {
    const row = {
      event: ownData(rawRow, "event"),
      payload: ownData(rawRow, "payload"),
      created_at: ownData(rawRow, "created_at"),
    };
    if (typeof row.payload !== "string" ||
        row.payload.length > 16384) continue;
    let p: Record<string, unknown>;
    try {
      p = JSON.parse(row.payload);
    } catch {
      continue;
    }
    if (!p || typeof p !== "object" || Array.isArray(p)) continue;
    const key = typeof p.skill_key === "string" ? p.skill_key : "";
    if (!key || key.length > 128 || key.trim() !== key ||
        hasLoneSurrogate(key)) continue;
    if (row.event === "user_skill_registered") {
      // Re-register refreshes name/category, keeps usage.
      const prev = byKey.get(key);
      byKey.set(key, {
        skill_key: key,
        name_zh: cleanText(p.name_zh, 256) ?? key,
        category: cleanText(p.category, 64) ?? "未分类",
        self_built: p.self_built === true,
        use_count: prev?.use_count ?? 0,
        last_used_at: prev?.last_used_at ?? null,
        note_zh: prev?.note_zh ?? null,
        watch: prev?.watch ?? false,
      });
    } else if (row.event === "user_skill_used") {
      const s = byKey.get(key);
      if (!s) continue; // use of unregistered skill: no fake row
      s.use_count += 1;
      if (typeof row.created_at === "number" &&
          Number.isFinite(row.created_at) && row.created_at > 0 &&
          row.created_at <= nowMs + 60000) {
        s.last_used_at = Math.max(s.last_used_at ?? 0, row.created_at);
      }
    } else if (row.event === "user_skill_annotated") {
      const s = byKey.get(key);
      if (!s) continue;
      s.note_zh = cleanText(p.note_zh, 500);
      s.watch = p.watch === true;
    }
  }

  const record: any = await planAccountRecordFace(
    db as never, { userId: snap.userId ?? "", role: snap.role ?? "" },
    target ?? undefined, new Date(nowMs).toISOString());
  const summary = record.ok ? record.summary : null;
  const tier = summary
    ? (summary.tier_effective_now ?? summary.tier)
    : null;
  const isAdmin = snap.role === "admin";
  const canAnnotate = isAdmin ? true : tier === null ? null : tier === "advanced";

  const skills = [...byKey.values()].map((s) => {
    const frequent =
      s.last_used_at !== null && nowMs - s.last_used_at <= FREQUENT_WINDOW_MS;
    return {
      skill_key: s.skill_key,
      name_zh: s.name_zh,
      category: s.category,
      self_built: s.self_built,
      use_count: s.use_count,
      last_used_at: s.last_used_at,
      usage: frequent ? "frequent" : "dusty",
      usage_zh: frequent ? "常用" : "吃灰",
      // Notes are the advanced annotation switch: basic
      // tiers see the list, not the management layer.
      note_zh: canAnnotate ? s.note_zh : null,
      watch: canAnnotate ? s.watch : false,
    };
  });
  // Self-built first, then frequent, then most used.
  skills.sort((a, b) =>
    Number(b.self_built) - Number(a.self_built) ||
    Number(b.usage === "frequent") - Number(a.usage === "frequent") ||
    b.use_count - a.use_count ||
    a.skill_key.localeCompare(b.skill_key));

  const catMap = new Map<string, number>();
  for (const s of skills) catMap.set(s.category, (catMap.get(s.category) ?? 0) + 1);
  const categories = [...catMap.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));

  const frequentCount = skills.filter((s) => s.usage === "frequent").length;
  const watchCount = skills.filter((s) => s.watch).length;
  return {
    ok: true as const,
    account_id: accountId,
    scope: isAdmin && accountId !== snap.userId ? "admin_panel" : "session_user",
    current_tier: tier,
    current_tier_zh: record.ok ? record.current_tier_zh : "档位未知",
    can_annotate: canAnnotate,
    can_annotate_reason: isAdmin
      ? "admin_superset_no_membership_gate"
      : canAnnotate === null ? "tier_unknown"
      : canAnnotate ? "advanced_tier_annotate" : "advanced_tier_annotate",
    skills,
    categories,
    total_count: skills.length,
    self_built_count: skills.filter((s) => s.self_built).length,
    frequent_count: frequentCount,
    dusty_count: skills.length - frequentCount,
    watch_count: watchCount,
    summary_zh:
      `技能${skills.length}个 · 常用${frequentCount} · 吃灰${skills.length - frequentCount}` +
      (watchCount ? ` · 待留意${watchCount}` : ""),
    price: null,
    sellable: 0,
    purchasable: false,
  };
}
