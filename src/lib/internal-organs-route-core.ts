// Internal organs route (audit / backup / developer) — bus blueprint.
// Cockpit internal functions dock to the gw bus (internal direct,
// external membership verify). These three organs were pending in
// the wiring table; this route is their same-origin face:
// GET /cockpit/api/internal/{audit,backup,developer}.
// Fail-closed: non-admin 403 with no rows/titles (external boundary,
// not a team-internal layer), absent true source 503 honest (never
// fabricated rows), source fault 503, reserved faces never served
// here (matrix/call OFF_RESERVED, strategist API NEVER_SOLD),
// unknown organ 404, bus never self-judges membership.
import type { CockpitSession } from "./cockpit-gate-core";
import { MembershipRateLimiter } from "./membership-firewall";

export const INTERNAL_ORGANS = ["audit", "backup", "developer"] as const;
export type InternalOrgan = (typeof INTERNAL_ORGANS)[number];
export const INTERNAL_ORGANS_PREFIX = "/cockpit/api/internal/";

// Read-face bound: audit rows come newest-first and the developer
// catalogue is a few hundred tools, so the first window keeps both
// whole. Without it a polluted/unbounded source shipped every row
// (and oversized/non-string/toJSON fields) to the cockpit face on
// every poll, unlike the groups read face which already bounds.
export const INTERNAL_ORGANS_MAX_ROWS = 500;

export interface InternalOrganRow {
  id: string;
  title: string;
  status?: string;
  ts?: string;
}

export interface InternalOrgansRouteDeps {
  /** True source per organ via gw bus. Absent = 503 honest. */
  listRows?: (
    organ: InternalOrgan,
    session: CockpitSession,
  ) => Promise<readonly InternalOrganRow[]>;
  limiter?: { check(key: string): boolean };
}

// Bounded per-user brake (60/min): the old hand-rolled buckets Map
// grew one entry per distinct userId forever in a long-lived
// isolate. MembershipRateLimiter caps keys (expired first, then
// oldest) like the weather/API faces.
export const internalOrgansDefaultLimiter = new MembershipRateLimiter(60);
const defaultLimiter = internalOrgansDefaultLimiter;

// Source text can already carry a lone surrogate inside the bounds
// (JSON "\ud800" escape, an upstream slice): the bounded slice below
// only guards pairs IT would split. A lone surrogate shipped as-is
// is silently rewritten to U+FFFD by every UTF-8 encode downstream
// -- tampered text on the cockpit face (brain103 same disease,
// groups read face same road). Strip lone units, keep whole pairs.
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

export function parseInternalOrgan(pathname: string): InternalOrgan | null {
  const p = pathname.toLowerCase();
  if (!p.startsWith(INTERNAL_ORGANS_PREFIX)) return null;
  const name = p.slice(INTERNAL_ORGANS_PREFIX.length);
  return (INTERNAL_ORGANS as readonly string[]).includes(name)
    ? (name as InternalOrgan)
    : null;
}

export async function handleInternalOrgansRoute(
  request: Request,
  url: URL,
  session: CockpitSession,
  deps: InternalOrgansRouteDeps = {},
): Promise<Response | null> {
  const p = url.pathname.toLowerCase();
  if (!p.startsWith(INTERNAL_ORGANS_PREFIX)) return null;
  const organ = parseInternalOrgan(p);
  if (!organ) return json(404, { ok: false, error: "unknown_organ", rows: [] });
  if (request.method !== "GET") {
    return json(405, { ok: false, error: "method_not_allowed", rows: [] });
  }
  if (!(deps.limiter ?? defaultLimiter).check(session.userId)) {
    return json(429, { ok: false, error: "rate_limited", rows: [] });
  }
  if (session.role !== "admin") {
    return json(403, { ok: false, error: "internal_only", rows: [] });
  }
  if (!deps.listRows) {
    return json(503, { ok: false, error: "organ_not_connected", organ, rows: [] });
  }
  let rows: readonly InternalOrganRow[];
  try {
    rows = await deps.listRows(organ, session);
  } catch {
    return json(503, { ok: false, error: "organ_backend_unavailable", organ, rows: [] });
  }
  if (!Array.isArray(rows)) {
    return json(503, { ok: false, error: "organ_backend_unavailable", organ, rows: [] });
  }
  // Rebuild each row from validated bounded strings (same road as
  // the groups read face): a polluted source row with object,
  // oversized or toJSON fields must not reach the cockpit face,
  // and a throwing getter is a source fault, not an uncaught 500.
  // Bounded slice must not split a surrogate pair: a title/status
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
  const out: InternalOrganRow[] = [];
  try {
    for (const r of rows) {
      if (out.length >= INTERNAL_ORGANS_MAX_ROWS) break;
      // An id carrying a lone surrogate is skipped, not stripped:
      // stripping could collide two distinct ids into one dedupe key.
      if (!r || typeof r.id !== "string" || !r.id || r.id.length > 256 || hasLoneSurrogate(r.id) || seen.has(r.id)) continue;
      seen.add(r.id);
      out.push({
        id: r.id,
        title: str(r.title, 512),
        status: optStr(r.status, 128),
        ts: optStr(r.ts, 64),
      });
    }
  } catch {
    return json(503, { ok: false, error: "organ_backend_unavailable", organ, rows: [] });
  }
  return json(200, { ok: true, organ, rows: out });
}
