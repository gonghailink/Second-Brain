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
import { isSameOriginJsonRequest, type CockpitSession } from "./cockpit-gate-core";
import { MembershipRateLimiter, readBodyCappedBytes } from "./membership-firewall";
import { validateGroupsMembers } from "./cockpit-groups-members-core";
import membersCanonical from "../../config/internal-groups-members.json";

export const INTERNAL_GROUPS_MESSAGES_PATH = "/cockpit/api/groups/messages";
export const INTERNAL_GROUPS_MEMBERS_PATH = "/cockpit/api/groups/members";

// Write-face body cap: message body is at most 2000 chars, so 16KiB
// covers worst-case JSON unicode escaping with room to spare. The
// stream is measured as it arrives (same road as login/ticket/
// membership faces); an unbounded request.json() let one session
// stream an arbitrarily large body into isolate memory before the
// 2000-char check ever ran.
export const INTERNAL_GROUPS_MAX_BODY_BYTES = 16_384;

// Read-face bound: the mesh ledger grows forever, so an unbounded
// listMessages result would ship the whole history (and any polluted
// oversized/non-string fields) to the cockpit on every poll. Keep
// the newest window and rebuild each row from validated strings.
export const INTERNAL_GROUPS_MAX_MESSAGES = 200;

export interface InternalGroupMessage {
  id: string;
  from: string;
  title: string;
  body?: string;
  ts?: string;
  group?: "daily" | "dev";
}

export interface InternalGroupsRouteDeps {
  /** Mesh letter source. Absent = honest empty (skeleton). */
  listMessages?: (
    session: CockpitSession,
  ) => Promise<readonly InternalGroupMessage[]>;
  /** Per-user brake; default shared 60/min like status/tasks. */
  limiter?: { check(key: string): boolean };
  /** Bus write face. Absent = honest 503, never fake-sent. */
  sendMessage?: (
    session: CockpitSession,
    msg: { group: "daily" | "dev"; mention: string; body: string },
  ) => Promise<{ id: string }>;
  /** Members canonical source override (tests); default config正本. */
  loadMembers?: () => unknown;
}

// Bounded per-user brake (60/min): the old hand-rolled buckets Map
// grew one entry per distinct userId forever in a long-lived
// isolate. MembershipRateLimiter caps keys (expired first, then
// oldest) like the weather/API faces.
export const internalGroupsDefaultLimiter = new MembershipRateLimiter(60);
const defaultLimiter = internalGroupsDefaultLimiter;

// Source text can already carry a lone surrogate inside the bounds
// (JSON "\ud800" escape, an upstream slice): the bounded slice below
// only guards pairs IT would split. A lone surrogate shipped as-is
// is silently rewritten to U+FFFD by every UTF-8 encode downstream
// -- tampered text on the cockpit face (brain103 same disease).
// Read face strips lone units (whole pairs kept); the write face
// refuses, so a tampered body never enters the mesh ledger.
function stripLoneSurrogates(v: string): string {
  let out = "";
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const next = v.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += v[i] + v[i + 1];
        i++;
      }
    } else if (c < 0xdc00 || c > 0xdfff) {
      out += v[i];
    }
  }
  return out;
}
const hasLoneSurrogate = (v: string): boolean =>
  stripLoneSurrogates(v).length !== v.length;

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
  const pathLower = url.pathname.toLowerCase();
  if (pathLower === INTERNAL_GROUPS_MEMBERS_PATH) {
    // Members face: single canonical config正本, validated pure;
    // non-admin gets no roster, invalid正本 is 503 fail-closed,
    // never the old hardcoded HTML roster impersonating真源.
    if (request.method !== "GET") return json(405, { ok: false, error: "method_not_allowed" });
    if (!(deps.limiter ?? defaultLimiter).check(session.userId)) {
      return json(429, { ok: false, error: "rate_limited" });
    }
    if (session.role !== "admin") {
      return json(403, { ok: false, error: "internal_only" });
    }
    let raw: unknown;
    try {
      raw = deps.loadMembers ? deps.loadMembers() : membersCanonical;
    } catch {
      return json(503, { ok: false, error: "groups_members_unavailable" });
    }
    const verdict = validateGroupsMembers(raw);
    if (!verdict.ok) {
      return json(503, { ok: false, error: "groups_members_unavailable", defect: verdict.defect });
    }
    return json(200, {
      ok: true,
      groups: verdict.groups,
      sellable: 0,
      charging: false,
      facade_ready: false,
    });
  }
  if (pathLower !== INTERNAL_GROUPS_MESSAGES_PATH) return null;
  if (request.method === "POST") {
    // State-changing write face (mesh_publish on the team ledger):
    // same-origin JSON only, like login/ticket/admin faces. Without
    // it a cross-site simple request (text/plain, no preflight)
    // riding the session cookie could post into the internal
    // groups; SameSite=Lax is one layer, Origin the next. Checked
    // before the brake so forged traffic burns no allowance.
    if (
      !isSameOriginJsonRequest(
        request.headers.get("origin"),
        url.origin,
        request.headers.get("content-type"),
        request.headers.get("host"),
      )
    ) {
      return json(403, { ok: false, error: "cross_origin" });
    }
    if (!(deps.limiter ?? defaultLimiter).check(session.userId)) {
      return json(429, { ok: false, error: "rate_limited" });
    }
    if (session.role !== "admin") {
      return json(403, { ok: false, error: "internal_only" });
    }
    const rawBytes = await readBodyCappedBytes(request, INTERNAL_GROUPS_MAX_BODY_BYTES);
    if (rawBytes === null) return json(413, { ok: false, error: "body_too_large" });
    let payload: { group?: unknown; body?: unknown };
    try {
      // Fatal UTF-8: the default decoder collapses every invalid
      // byte sequence to U+FFFD, so distinct wire bytes would
      // enter the mesh ledger as the same tampered message text
      // the sender never wrote (member intent face same disease).
      payload = JSON.parse(
        new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(rawBytes),
      );
    } catch {
      return json(400, { ok: false, error: "bad_json" });
    }
    // JSON null/array/scalar parses fine but is not a message object;
    // reading .group off null threw an uncaught 500 instead of 400.
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return json(400, { ok: false, error: "bad_json" });
    }
    const group = payload.group === "daily" || payload.group === "dev" ? payload.group : null;
    const body = typeof payload.body === "string" ? payload.body.trim() : "";
    if (hasLoneSurrogate(body)) {
      return json(400, { ok: false, error: "bad_body" });
    }
    const mention = body.match(/^@(\S+)\s+/)?.[1] ?? "";
    if (!group || !mention || body.length > 2000) {
      return json(400, { ok: false, error: "mention_required" });
    }
    if (!deps.sendMessage) {
      return json(503, { ok: false, error: "groups_write_unavailable" });
    }
    try {
      const sent = await deps.sendMessage(session, { group, mention, body });
      // Rebuild the id like the read face: a polluted source id
      // (object/toJSON/oversized) must not reach the cockpit face.
      // The send itself succeeded, so an unnameable id reads null
      // rather than a 503 that would invite a duplicate resend.
      const id =
        sent && typeof sent.id === "string" && sent.id && sent.id.length <= 128 &&
        !hasLoneSurrogate(sent.id)
          ? sent.id
          : null;
      return json(200, { ok: true, id, group, mention });
    } catch {
      return json(503, { ok: false, error: "groups_write_unavailable" });
    }
  }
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
  if (!Array.isArray(messages)) {
    return json(503, { ok: false, error: "groups_backend_unavailable", messages: [] });
  }
  // Dedupe by id, newest last kept in source order; strip extras and
  // rebuild fields as bounded strings (a polluted source row with
  // object/oversized fields must not reach the cockpit face).
  // Bounded slice must not split a surrogate pair: a title/body
  // whose astral character straddles the cap would otherwise ship
  // a lone surrogate, which every UTF-8 encode downstream silently
  // rewrites to U+FFFD — tampered text on the cockpit face
  // (brain103/104 same disease, read face was the remaining leak).
  const str = (v: unknown, max: number): string => {
    if (typeof v !== "string") return "";
    const clean = stripLoneSurrogates(v);
    if (clean.length <= max) return clean;
    const cut = clean.slice(0, max);
    const last = cut.charCodeAt(max - 1);
    return last >= 0xd800 && last <= 0xdbff ? cut.slice(0, -1) : cut;
  };
  const optStr = (v: unknown, max: number): string | undefined =>
    typeof v === "string" ? str(v, max) : undefined;
  const seen = new Set<string>();
  const out: InternalGroupMessage[] = [];
  try {
    for (const m of messages) {
      // An id carrying a lone surrogate is skipped, not stripped:
      // stripping could collide two distinct ids into one dedupe key.
      if (!m || typeof m.id !== "string" || !m.id || m.id.length > 128 || hasLoneSurrogate(m.id) || seen.has(m.id)) continue;
      seen.add(m.id);
      out.push({
        id: m.id,
        from: str(m.from, 128),
        title: str(m.title, 512),
        body: optStr(m.body, 8_000),
        ts: optStr(m.ts, 64),
        group: m.group === "daily" || m.group === "dev" ? m.group : undefined,
      });
    }
  } catch {
    // Throwing getter on a polluted source row is a source fault
    // (503, same road as the organs read face), not an uncaught 500.
    return json(503, { ok: false, error: "groups_backend_unavailable", messages: [] });
  }
  return json(200, { ok: true, messages: out.slice(-INTERNAL_GROUPS_MAX_MESSAGES) });
}
