// Marketing copywriting switch face （营销文案创作开关面
// 2026-12-23): marketing copy creation inside the user AI
// creation center, membership switch decides — advanced
// switch `marketing_copy` default off, switch off previews
// categories only and creation is refused named; switch on
// (or admin superset) creates and lists own copies from the
// admin_events ledger single source. No video category:
// video creation is not offered (playback mouth only).
// price=null, sellable=0, purchasable=false until payment opening.

import { hasLoneSurrogate, sliceWholeChars } from "../text/chunk";
import {
  parseStoredPayload, validStoredCreatedAt,
} from "./membership-stored-payload-core";

export const MARKETING_COPY_FEATURE = "marketing_copy";
export const MARKETING_COPY_CATEGORIES = [
  { key: "product", name_zh: "产品文案" },
  { key: "ad", name_zh: "广告文案" },
  { key: "social", name_zh: "社媒文案" },
  { key: "email", name_zh: "邮件文案" },
  { key: "seo", name_zh: "搜索文案" },
  { key: "landing", name_zh: "落地页文案" },
] as const;
const CATEGORY_ZH: Record<string, string> = Object.fromEntries(
  MARKETING_COPY_CATEGORIES.map((c) => [c.key, c.name_zh]));

type Verdict = { allowed?: unknown; reason?: unknown } | null | undefined;

// Own-enumerable snapshot, read once: an inherited
// allowed:true must not impersonate a switch nobody judged
// on, an inherited/hidden role:"admin" must not impersonate
// an authenticated admin (create + read another user's
// copies), accessor properties are never invoked (a flipping
// getter could pass one gate and vanish at render), and the
// verdict reason is a bounded clean code, never echoed raw.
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

export function decideMarketingCopyCreate(
  verdict: Verdict, category: unknown, title: unknown,
) {
  if (ownData(verdict, "allowed") !== true) {
    return { ok: false as const, reason: "marketing_copy_switch_off", price: null, sellable: 0, purchasable: false };
  }
  if (typeof category !== "string" || !Object.hasOwn(CATEGORY_ZH, category)) {
    return { ok: false as const, reason: "unknown_marketing_category", price: null, sellable: 0, purchasable: false };
  }
  const t = typeof title === "string" && !hasLoneSurrogate(title)
    ? sliceWholeChars(title.trim(), 80) : "";
  if (!t) return { ok: false as const, reason: "invalid_copy_title", price: null, sellable: 0, purchasable: false };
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

export async function planMarketingCopyFace(
  db: FaceDb,
  session: { userId: string; role: string },
  verdict: Verdict,
  targetUserId?: string,
) {
  const snap = {
    userId: cleanCode(ownData(session, "userId"), 128),
    role: cleanCode(ownData(session, "role"), 32),
  };
  const verdictSnap = {
    allowed: ownData(verdict, "allowed") === true,
    reason: cleanCode(ownData(verdict, "reason"), 128),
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
  const canCreate = snap.role === "admin" || verdictSnap.allowed;
  const counts: Record<string, number> = Object.fromEntries(
    MARKETING_COPY_CATEGORIES.map((c) => [c.key, 0]));
  type Copy = {
    copy_id: string; category: string; category_zh: string;
    title: string; created_at: number;
  };
  const copies: Copy[] = [];
  if (canCreate) {
    const rows = (
      await db.prepare(
        // SQL window: future/text-time copy rows and
        // unbounded payloads were fetched whole (and could
        // eat the LIMIT 200) before the JS rebuild below
        // could drop them.
        `SELECT payload, created_at FROM admin_events
          WHERE event = 'marketing_copy_created' AND actor_id = ?
            AND created_at > 0 AND created_at <= ?
            AND length(payload) BETWEEN 1 AND 16384
          ORDER BY created_at DESC, rowid DESC LIMIT 200`,
      ).bind(accountId, Date.now() + 60000)
        .all<{ payload: string; created_at: number }>()
    ).results ?? [];
    const snapRows = rows.map((row) => ({
      payload: ownData(row, "payload"),
      created_at: ownData(row, "created_at"),
    }));
    snapRows.sort((a, b) =>
      (typeof b.created_at === "number" ? b.created_at : 0)
      - (typeof a.created_at === "number" ? a.created_at : 0));
    const seen = new Set<string>();
    for (const row of snapRows) {
      if (!validStoredCreatedAt(row.created_at)) continue;
      const p = parseStoredPayload(row.payload);
      if (!p) continue;
      const id = typeof p.copy_id === "string" ? p.copy_id : "";
      const cat = typeof p.category === "string" ? p.category : "";
      if (!id || id.length > 128 || hasLoneSurrogate(id) || seen.has(id) || !Object.hasOwn(CATEGORY_ZH, cat)) continue;
      seen.add(id);
      counts[cat]++;
      copies.push({
        copy_id: id, category: cat, category_zh: CATEGORY_ZH[cat],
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
    feature: MARKETING_COPY_FEATURE,
    can_create: canCreate,
    can_create_reason: snap.role === "admin"
      ? "admin_superset_no_membership_gate"
      : canCreate ? "advanced_entitlement"
      : verdictSnap.reason ?? "switch_off",
    categories: MARKETING_COPY_CATEGORIES.map((c) => ({
      ...c, count: counts[c.key],
    })),
    copies,
    total_count: copies.length,
    counts,
    summary_zh: canCreate
      ? `营销文案共${copies.length}件，可创作六类文案`
      : "营销文案开关未开通：可看分类，开通会员后创作",
    price: null,
    sellable: 0,
    purchasable: false,
  };
}
