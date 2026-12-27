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
  const seen = new Set<string>();
  const out: InternalOrganRow[] = [];
  for (const r of rows) {
    if (!r || !r.id || seen.has(r.id)) continue;
    seen.add(r.id);
    out.push({ id: r.id, title: r.title ?? "", status: r.status, ts: r.ts });
  }
  return json(200, { ok: true, organ, rows: out });
}
