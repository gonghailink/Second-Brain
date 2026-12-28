// Creation center cockpit face (用户AI创作中心·创作中心面
// 2026-12-23, LIUDI108 five faces): everything the user's AI
// made — work-order outcomes, collab channels, brain
// documents/pages/images — in one cockpit face, aggregated
// from the existing ledgers only (admin_events erp_order_* /
// collab_channel_created, entries in the user's workspaces).
// No new store, no content body leaves: entries expose the
// title line only. Membership switch decides depth: free
// tier basic view (latest 20), paid tiers and admin full.
// sellable=0, price=null, sellable=0, purchasable=false until payment opening.
import { planAccountRecordFace } from "./membership-account-record-face-core";
import { hasLoneSurrogate, sliceWholeChars } from "../text/chunk";
import {
  parseStoredPayload, parseStoredTags, validStoredCreatedAt,
} from "./membership-stored-payload-core";

type CreationDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

export const CREATION_FREE_LIMIT = 20;
const FULL_LIMIT = 200;
const ERP_STATE_ZH: Record<string, string> = {
  erp_order_created: "已建单",
  erp_order_assigned: "已指派",
  erp_order_advanced: "推进中",
  erp_order_approved: "已批准",
  erp_order_rejected: "已驳回",
};
const KIND_ZH = {
  work_order: "工单成果", channel: "协同频道",
  document: "文档", page: "页面", image: "图片",
} as const;
type Kind = keyof typeof KIND_ZH;

function titleLine(content: string): string {
  const line = content.split("\n").map((s) => s.trim())
    .find((s) => s.length > 0) ?? "";
  const t = line.replace(/^#+\s*/, "");
  return (hasLoneSurrogate(t) ? "" : sliceWholeChars(t, 80)) || "未命名创作";
}
function entryKind(tagsJson: string): Kind {
  const t = parseStoredTags(tagsJson);
  if (t.includes("image") || t.includes("图片")) return "image";
  if (t.includes("page") || t.includes("页面")) return "page";
  return "document";
}

// Own-enumerable snapshot, read once: an inherited
// role:"admin" / userId must not impersonate an admin
// session nobody authenticated (full creation list plus
// reading another user's face), hidden fields read absent,
// accessor properties are never invoked (a flipping getter
// could pass the gate as admin and vanish at render), and
// the target id is a bounded clean code, never raw text.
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

export async function planCreationCenterFace(
  db: CreationDb,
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
  const events = (
    await db.prepare(
      // SQL window: future/text-time erp/collab rows topped
      // ORDER BY created_at DESC, ate the LIMIT 400 window and
      // hid true creations (JS rebuild below ran too late).
      `SELECT actor_id, event, payload, created_at FROM admin_events
        WHERE (event LIKE 'erp_order_%' OR event = 'collab_channel_created')
          AND created_at > 0 AND created_at <= ?
          AND length(payload) <= 16384
          AND (actor_id = ?
               OR CASE WHEN json_valid(payload)
                       THEN json_extract(payload, '$.creator') END = ?)
        ORDER BY created_at DESC, rowid DESC LIMIT 400`,
    ).bind(nowMs + 60_000, accountId, accountId)
      .all<{ actor_id: string; event: string; payload: string; created_at: number }>()
  ).results ?? [];
  type Item = {
    kind: Kind; kind_zh: string; id: string; title: string;
    state_zh: string | null; created_at: number;
  };
  const items: Item[] = [];
  events.sort((a, b) => b.created_at - a.created_at);
  const seenOrders = new Set<string>();
  const seenChannels = new Set<string>();
  for (const row of events) {
    if (!validStoredCreatedAt(row.created_at, nowMs)) continue;
    const p = parseStoredPayload(row.payload);
    if (!p) continue;
    if (row.event.startsWith("erp_order_")) {
      if (p.creator !== accountId) continue;
      const orderId = typeof p.order_id === "string" ? p.order_id : "";
      if (!orderId || orderId.length > 128 || hasLoneSurrogate(orderId) || seenOrders.has(orderId)) continue;
      seenOrders.add(orderId);
      items.push({
        kind: "work_order", kind_zh: KIND_ZH.work_order, id: orderId,
        title: typeof p.title === "string" && p.title && !hasLoneSurrogate(p.title)
          ? sliceWholeChars(p.title, 80) : orderId,
        state_zh: ERP_STATE_ZH[row.event] ?? row.event,
        created_at: row.created_at,
      });
    } else if (row.event === "collab_channel_created" && row.actor_id === accountId) {
      const channelId = typeof p.channel_id === "string" ? p.channel_id : "";
      if (!channelId || channelId.length > 128 || hasLoneSurrogate(channelId) || seenChannels.has(channelId)) continue;
      seenChannels.add(channelId);
      items.push({
        kind: "channel", kind_zh: KIND_ZH.channel, id: channelId,
        title: channelId, state_zh: null, created_at: row.created_at,
      });
    }
  }
  const entries = (
    await db.prepare(
      // validity: current: valid_until filter
      // DISTINCT + window: duplicate membership rows doubled
      // entries, future entries topped the LIMIT 200 window,
      // text valid_until sorts above every integer in SQLite
      // so polluted rows never expired.
      `SELECT DISTINCT e.id, e.content, e.tags, e.source, e.created_at
         FROM entries e
         JOIN memberships m ON m.workspace_id = e.workspace_id
        WHERE m.user_id = ?
          AND e.created_at > 0 AND e.created_at <= ?
          AND (e.valid_until IS NULL
               OR (typeof(e.valid_until) IN ('integer', 'real')
                   AND e.valid_until > ?))
        ORDER BY e.created_at DESC LIMIT 200`,
    ).bind(accountId, nowMs + 60_000, nowMs)
      .all<{ id: string; content: string; tags: string; source: string; created_at: number }>()
  ).results ?? [];
  for (const e of entries) {
    if (typeof e.id !== "string" || !e.id || e.id.length > 128 ||
        hasLoneSurrogate(e.id) || typeof e.content !== "string" ||
        typeof e.tags !== "string") continue;
    const kind = entryKind(e.tags);
    items.push({
      kind, kind_zh: KIND_ZH[kind], id: e.id,
      title: titleLine(e.content), state_zh: null,
      // A work with a polluted time sinks to the bottom
      // instead of vanishing or topping the face forever.
      created_at: validStoredCreatedAt(e.created_at, nowMs)
        ? e.created_at : 0,
    });
  }
  items.sort((a, b) => b.created_at - a.created_at);
  const counts: Record<Kind, number> = {
    work_order: 0, channel: 0, document: 0, page: 0, image: 0,
  };
  for (const i of items) counts[i.kind]++;

  const record: any = await planAccountRecordFace(
    db as never,
    { userId: snap.userId ?? "", role: snap.role ?? "" },
    target ?? undefined, new Date(nowMs).toISOString());
  const summary = record.ok ? record.summary : null;
  const tier = summary ? (summary.tier_effective_now ?? summary.tier) : null;
  const isAdmin = snap.role === "admin";
  const canViewFull = isAdmin ? true : tier === null ? null : tier !== "free";
  const limit = canViewFull ? FULL_LIMIT : CREATION_FREE_LIMIT;
  const shown = items.slice(0, limit);
  return {
    ok: true as const,
    account_id: accountId,
    scope: isAdmin && accountId !== snap.userId ? "admin_panel" : "session_user",
    current_tier: tier,
    current_tier_zh: record.ok ? record.current_tier_zh : "档位未知",
    can_view_full: canViewFull,
    can_view_reason: isAdmin
      ? "admin_superset_no_membership_gate"
      : canViewFull === null ? "tier_unknown"
      : canViewFull ? "paid_tier_full_creation_center"
      : "free_tier_basic_creation_center",
    items: shown,
    total_count: items.length,
    counts,
    truncated: shown.length < items.length,
    summary_zh:
      `创作中心共${items.length}件` +
      `（工单${counts.work_order} · 文档${counts.document}` +
      ` · 页面${counts.page} · 图片${counts.image} · 频道${counts.channel}）` +
      (canViewFull ? "" : ` · 免费基础版只看最近${CREATION_FREE_LIMIT}件，升级会员看全部`),
    price: null,
    sellable: 0,
    purchasable: false,
  };
}
