// Customer service switch face （客服开关面 2026-12-23):
// AI customer-service entry, membership switch decides —
// advanced switch `ai_customer_service` default off, switch
// off previews topics only and submitting is refused named;
// switch on (or admin superset) submits tickets and lists own
// tickets from the admin_events ledger single source.
// Existing design fused: refund/appeal tickets are flagged
// needs_human_review (AI prepares, human approves; appeal
// AI初核 then team终裁), never auto-decided here.
// price=null, sellable=0, purchasable=false until payment opening.

import { hasLoneSurrogate, sliceWholeChars } from "../text/chunk";
import {
  parseStoredPayload, validStoredCreatedAt,
} from "./membership-stored-payload-core";

export const CUSTOMER_SERVICE_FEATURE = "ai_customer_service";
export const CUSTOMER_SERVICE_TOPICS = [
  { key: "account", name_zh: "账号会员", needs_human_review: false },
  { key: "refund", name_zh: "付款退款", needs_human_review: true },
  { key: "appeal", name_zh: "封号申诉", needs_human_review: true },
  { key: "data", name_zh: "数据作品", needs_human_review: false },
  { key: "other", name_zh: "其它问题", needs_human_review: false },
] as const;
const TOPIC: Record<string, (typeof CUSTOMER_SERVICE_TOPICS)[number]> =
  Object.fromEntries(CUSTOMER_SERVICE_TOPICS.map((t) => [t.key, t]));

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

export function decideCustomerServiceSubmit(
  verdict: Verdict, topic: unknown, title: unknown,
) {
  if (!snapshotVerdict(verdict).allowed) {
    return { ok: false as const, reason: "customer_service_switch_off", price: null, sellable: 0, purchasable: false };
  }
  if (typeof topic !== "string" || !Object.hasOwn(TOPIC, topic)) {
    return { ok: false as const, reason: "unknown_customer_service_topic", price: null, sellable: 0, purchasable: false };
  }
  const t = typeof title === "string" && !hasLoneSurrogate(title)
    ? sliceWholeChars(title.trim(), 80) : "";
  if (!t) return { ok: false as const, reason: "invalid_ticket_title", price: null, sellable: 0, purchasable: false };
  return {
    ok: true as const, topic, topic_zh: TOPIC[topic].name_zh,
    title: t, needs_human_review: TOPIC[topic].needs_human_review,
    price: null, sellable: 0, purchasable: false,
  };
}

type FaceDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

export async function planCustomerServiceFace(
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
  const canSubmit = snap.role === "admin" || gate.allowed;
  const counts: Record<string, number> = Object.fromEntries(
    CUSTOMER_SERVICE_TOPICS.map((t) => [t.key, 0]));
  type Ticket = {
    ticket_id: string; topic: string; topic_zh: string;
    title: string; needs_human_review: boolean; created_at: number;
  };
  const tickets: Ticket[] = [];
  if (canSubmit) {
    // SQL time window + payload bound: future/text-time rows
    // must not eat the LIMIT 200 window and hide real tickets
    // (JS filtering after the fact cannot recover them).
    const ceiling = Date.now() + 60_000;
    const rows = (
      await db.prepare(
        `SELECT payload, created_at FROM admin_events
          WHERE event = 'customer_service_ticket_submitted' AND actor_id = ?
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
      const id = typeof p.ticket_id === "string" ? p.ticket_id : "";
      const topic = typeof p.topic === "string" ? p.topic : "";
      if (!id || id.length > 128 || hasLoneSurrogate(id) || seen.has(id) || !Object.hasOwn(TOPIC, topic)) continue;
      seen.add(id);
      counts[topic]++;
      tickets.push({
        ticket_id: id, topic, topic_zh: TOPIC[topic].name_zh,
        title: typeof p.title === "string" && p.title
          && !hasLoneSurrogate(p.title)
          ? sliceWholeChars(p.title, 80) : id,
        needs_human_review: TOPIC[topic].needs_human_review,
        created_at: createdAt,
      });
    }
  }
  return {
    ok: true as const,
    account_id: accountId,
    feature: CUSTOMER_SERVICE_FEATURE,
    can_submit: canSubmit,
    can_submit_reason: snap.role === "admin"
      ? "admin_superset_no_membership_gate"
      : canSubmit ? "advanced_entitlement"
      : gate.reason ?? "switch_off",
    topics: CUSTOMER_SERVICE_TOPICS.map((t) => ({
      ...t, count: counts[t.key],
    })),
    tickets,
    total_count: tickets.length,
    counts,
    summary_zh: canSubmit
      ? `客服工单共${tickets.length}件，退款申诉转人工复核`
      : "AI客服开关未开通：可看话题，开通会员后提交",
    price: null,
    sellable: 0,
    purchasable: false,
  };
}
