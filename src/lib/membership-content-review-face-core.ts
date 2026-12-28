// Content review switch face （审核开关面 2026-12-23): the
// content-review entry inside the cockpit, membership switch
// decides — advanced switch `content_review` default off,
// switch off previews categories only and submission is
// refused named; switch on (or admin superset) submits own
// content for review and lists it with pending/approved/
// rejected status derived from the admin_events ledger single
// source (content_review_submitted + content_review_decided).
// Decisions are admin-only, never self-review, never
// re-decided. price=null, purchasable=false until payment.

import { hasLoneSurrogate, sliceWholeChars } from "../text/chunk";
import {
  parseStoredPayload, validStoredCreatedAt,
} from "./membership-stored-payload-core";

export const CONTENT_REVIEW_FEATURE = "content_review";
export const CONTENT_REVIEW_CATEGORIES = [
  { key: "document", name_zh: "文档" },
  { key: "marketing", name_zh: "营销文案" },
  { key: "shop", name_zh: "店铺商品" },
  { key: "ad", name_zh: "广告" },
  { key: "social", name_zh: "社媒内容" },
] as const;
const CATEGORY_ZH: Record<string, string> = Object.fromEntries(
  CONTENT_REVIEW_CATEGORIES.map((c) => [c.key, c.name_zh]));
export const CONTENT_REVIEW_DECISIONS = ["approved", "rejected"] as const;

type Verdict = { allowed?: unknown; reason?: unknown } | null | undefined;

export function decideContentReviewSubmit(
  verdict: Verdict, category: unknown, title: unknown,
) {
  if (!verdict || verdict.allowed !== true) {
    return { ok: false as const, reason: "content_review_switch_off", price: null };
  }
  if (typeof category !== "string" || !Object.hasOwn(CATEGORY_ZH, category)) {
    return { ok: false as const, reason: "unknown_review_category", price: null };
  }
  const t = typeof title === "string" && !hasLoneSurrogate(title)
    ? sliceWholeChars(title.trim(), 80) : "";
  if (!t) return { ok: false as const, reason: "invalid_review_title", price: null };
  return {
    ok: true as const, category, category_zh: CATEGORY_ZH[category],
    title: t, price: null,
  };
}

export function decideContentReviewDecision(
  session: { userId: string; role: string },
  submission: { review_id?: unknown; submitter_id?: unknown; status?: unknown } | null | undefined,
  decision: unknown,
) {
  if (session.role !== "admin") {
    return { ok: false as const, reason: "admin_only", price: null };
  }
  if (!submission || typeof submission.review_id !== "string" ||
      !submission.review_id) {
    return { ok: false as const, reason: "review_not_found", price: null };
  }
  if (submission.submitter_id === session.userId) {
    return { ok: false as const, reason: "cannot_review_own_content", price: null };
  }
  if (submission.status !== "pending") {
    return { ok: false as const, reason: "already_decided", price: null };
  }
  if (typeof decision !== "string" ||
      !(CONTENT_REVIEW_DECISIONS as readonly string[]).includes(decision)) {
    return { ok: false as const, reason: "unknown_review_decision", price: null };
  }
  return {
    ok: true as const, review_id: submission.review_id,
    submitter_id: typeof submission.submitter_id === "string"
      ? submission.submitter_id : "",
    decision, price: null,
  };
}

type FaceDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

export async function planContentReviewFace(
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
  const counts = { pending: 0, approved: 0, rejected: 0 };
  type Submission = {
    review_id: string; category: string; category_zh: string;
    title: string; status: string; created_at: number;
  };
  const submissions: Submission[] = [];
  if (canSubmit) {
    const rows = (
      await db.prepare(
        `SELECT event, payload, created_at FROM admin_events
          WHERE (event = 'content_review_submitted' AND actor_id = ?)
             OR (event = 'content_review_decided'
                 AND CASE WHEN json_valid(payload)
                     THEN json_extract(payload, '$.submitter_id') END = ?)
          ORDER BY created_at DESC, rowid DESC LIMIT 400`,
      ).bind(accountId, accountId)
        .all<{ event: string; payload: string; created_at: number }>()
    ).results ?? [];
    const decided = new Map<string, string>();
    for (const row of rows) {
      if (!validStoredCreatedAt(row.created_at)) continue;
      if (row.event !== "content_review_decided") continue;
      const p = parseStoredPayload(row.payload);
      if (!p) continue;
      const id = typeof p.review_id === "string" ? p.review_id : "";
      const d = typeof p.decision === "string" ? p.decision : "";
      // Rows arrive newest-first: first decision seen is latest.
      if (id && id.length <= 128 && !hasLoneSurrogate(id) && !decided.has(id) &&
          (CONTENT_REVIEW_DECISIONS as readonly string[]).includes(d)) {
        decided.set(id, d);
      }
    }
    const seen = new Set<string>();
    for (const row of rows) {
      if (!validStoredCreatedAt(row.created_at)) continue;
      if (row.event !== "content_review_submitted") continue;
      const p = parseStoredPayload(row.payload);
      if (!p) continue;
      const id = typeof p.review_id === "string" ? p.review_id : "";
      const cat = typeof p.category === "string" ? p.category : "";
      if (!id || id.length > 128 || hasLoneSurrogate(id) || seen.has(id) || !Object.hasOwn(CATEGORY_ZH, cat)) continue;
      seen.add(id);
      const status = decided.get(id) ?? "pending";
      counts[status as keyof typeof counts]++;
      submissions.push({
        review_id: id, category: cat, category_zh: CATEGORY_ZH[cat],
        title: typeof p.title === "string" && p.title
          && !hasLoneSurrogate(p.title)
          ? sliceWholeChars(p.title, 80) : id,
        status, created_at: row.created_at,
      });
    }
    submissions.sort((a, b) => b.created_at - a.created_at);
  }
  return {
    ok: true as const,
    account_id: accountId,
    feature: CONTENT_REVIEW_FEATURE,
    can_submit: canSubmit,
    can_submit_reason: session.role === "admin"
      ? "admin_superset_no_membership_gate"
      : canSubmit ? "advanced_entitlement"
      : typeof verdict?.reason === "string" ? verdict.reason : "switch_off",
    categories: CONTENT_REVIEW_CATEGORIES.map((c) => ({ ...c })),
    submissions,
    total_count: submissions.length,
    counts,
    summary_zh: canSubmit
      ? `内容审核共${submissions.length}件，待审${counts.pending}件`
      : "内容审核开关未开通：可看分类，开通会员后提交审核",
    price: null,
    purchasable: false,
  };
}
