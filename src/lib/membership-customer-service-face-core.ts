// Customer service switch face （客服开关面 2026-12-23):
// AI customer-service entry, membership switch decides —
// advanced switch `ai_customer_service` default off, switch
// off previews topics only and submitting is refused named;
// switch on (or admin superset) submits tickets and lists own
// tickets from the admin_events ledger single source.
// Existing design fused: refund/appeal tickets are flagged
// needs_human_review (AI prepares, human approves; appeal
// AI初核 then team终裁), never auto-decided here.
// price=null, purchasable=false until payment opening.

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

export function decideCustomerServiceSubmit(
  verdict: Verdict, topic: unknown, title: unknown,
) {
  if (!verdict || verdict.allowed !== true) {
    return { ok: false as const, reason: "customer_service_switch_off", price: null };
  }
  if (typeof topic !== "string" || !Object.hasOwn(TOPIC, topic)) {
    return { ok: false as const, reason: "unknown_customer_service_topic", price: null };
  }
  const t = typeof title === "string" && !hasLoneSurrogate(title)
    ? sliceWholeChars(title.trim(), 80) : "";
  if (!t) return { ok: false as const, reason: "invalid_ticket_title", price: null };
  return {
    ok: true as const, topic, topic_zh: TOPIC[topic].name_zh,
    title: t, needs_human_review: TOPIC[topic].needs_human_review,
    price: null,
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
  const accountId = targetUserId || session.userId;
  if (session.role !== "admin" && accountId !== session.userId) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null };
  }
  const canSubmit = session.role === "admin" || verdict?.allowed === true;
  const counts: Record<string, number> = Object.fromEntries(
    CUSTOMER_SERVICE_TOPICS.map((t) => [t.key, 0]));
  type Ticket = {
    ticket_id: string; topic: string; topic_zh: string;
    title: string; needs_human_review: boolean; created_at: number;
  };
  const tickets: Ticket[] = [];
  if (canSubmit) {
    const rows = (
      await db.prepare(
        `SELECT payload, created_at FROM admin_events
          WHERE event = 'customer_service_ticket_submitted' AND actor_id = ?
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
        created_at: row.created_at,
      });
    }
  }
  return {
    ok: true as const,
    account_id: accountId,
    feature: CUSTOMER_SERVICE_FEATURE,
    can_submit: canSubmit,
    can_submit_reason: session.role === "admin"
      ? "admin_superset_no_membership_gate"
      : canSubmit ? "advanced_entitlement"
      : typeof verdict?.reason === "string" ? verdict.reason : "switch_off",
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
    purchasable: false,
  };
}
