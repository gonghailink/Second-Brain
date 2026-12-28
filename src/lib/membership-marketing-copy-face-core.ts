// Marketing copywriting switch face （营销文案创作开关面
// 2026-12-23): marketing copy creation inside the user AI
// creation center, membership switch decides — advanced
// switch `marketing_copy` default off, switch off previews
// categories only and creation is refused named; switch on
// (or admin superset) creates and lists own copies from the
// admin_events ledger single source. No video category:
// video creation is not offered (playback mouth only).
// price=null, purchasable=false until payment opening.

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

export function decideMarketingCopyCreate(
  verdict: Verdict, category: unknown, title: unknown,
) {
  if (!verdict || verdict.allowed !== true) {
    return { ok: false as const, reason: "marketing_copy_switch_off", price: null };
  }
  if (typeof category !== "string" || !Object.hasOwn(CATEGORY_ZH, category)) {
    return { ok: false as const, reason: "unknown_marketing_category", price: null };
  }
  const t = typeof title === "string" && !hasLoneSurrogate(title)
    ? sliceWholeChars(title.trim(), 80) : "";
  if (!t) return { ok: false as const, reason: "invalid_copy_title", price: null };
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

export async function planMarketingCopyFace(
  db: FaceDb,
  session: { userId: string; role: string },
  verdict: Verdict,
  targetUserId?: string,
) {
  const accountId = targetUserId || session.userId;
  if (session.role !== "admin" && accountId !== session.userId) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null };
  }
  const canCreate = session.role === "admin" || verdict?.allowed === true;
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
        `SELECT payload, created_at FROM admin_events
          WHERE event = 'marketing_copy_created' AND actor_id = ?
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
    can_create_reason: session.role === "admin"
      ? "admin_superset_no_membership_gate"
      : canCreate ? "advanced_entitlement"
      : typeof verdict?.reason === "string" ? verdict.reason : "switch_off",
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
    purchasable: false,
  };
}
