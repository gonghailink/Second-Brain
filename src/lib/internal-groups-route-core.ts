// Internal two-groups message route (mother-internal).
// Daily group (helmsman hosts, global view) + development group live
// inside the cockpit for the team only; public users never see them.
// Frontend public/js/internal-groups.js reads GET
// /cockpit/api/groups/messages same-origin and routes by title.
// Fail-closed: non-admin session gets 403 with no titles, absent
// message source is honest empty, source fault is 503, never
// fabricated messages. Internal collaboration has no layered
// permission inside the team; the admin gate here is the external
// boundary (public/member accounts stay out), not a team-internal one.
import type { CockpitSession } from "./cockpit-gate-core";

export const INTERNAL_GROUPS_MESSAGES_PATH = "/cockpit/api/groups/messages";

export interface InternalGroupMessage {
  id: string;
  from: string;
  title: string;
  body?: string;
  ts?: string;
}

export interface InternalGroupsRouteDeps {
  /** Mesh letter source. Absent = honest empty (skeleton). */
  listMessages?: (
    session: CockpitSession,
  ) => Promise<readonly InternalGroupMessage[]>;
  /** Per-user brake; default shared 60/min like status/tasks. */
  limiter?: { check(key: string): boolean };
}

const buckets = new Map<string, number[]>();
const defaultLimiter = {
  check(key: string): boolean {
    const now = Date.now();
    const hits = (buckets.get(key) ?? []).filter((t) => now - t < 60_000);
    if (hits.length >= 60) return false;
    hits.push(now);
    buckets.set(key, hits);
    return true;
  },
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "private, no-store",
    },
  });
}

export async function handleInternalGroupsRoute(
  request: Request,
  url: URL,
  session: CockpitSession,
  deps: InternalGroupsRouteDeps = {},
): Promise<Response | null> {
  if (url.pathname.toLowerCase() !== INTERNAL_GROUPS_MESSAGES_PATH) return null;
  if (request.method !== "GET") return json(405, { ok: false, error: "method_not_allowed" });
  if (!(deps.limiter ?? defaultLimiter).check(session.userId)) {
    return json(429, { ok: false, error: "rate_limited" });
  }
  if (session.role !== "admin") {
    return json(403, { ok: false, error: "internal_only", messages: [] });
  }
  let messages: readonly InternalGroupMessage[] = [];
  if (deps.listMessages) {
    try {
      messages = await deps.listMessages(session);
    } catch {
      return json(503, { ok: false, error: "groups_backend_unavailable", messages: [] });
    }
  }
  // Dedupe by id, newest last kept in source order; strip extras.
  const seen = new Set<string>();
  const out: InternalGroupMessage[] = [];
  for (const m of messages) {
    if (!m || !m.id || seen.has(m.id)) continue;
    seen.add(m.id);
    out.push({ id: m.id, from: m.from ?? "", title: m.title ?? "", body: m.body, ts: m.ts });
  }
  return json(200, { ok: true, messages: out });
}
