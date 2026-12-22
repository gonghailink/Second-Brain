/**
 * Membership encrypted-firewall gate (mother-internal).
 *
 * Helmsman ruling 2026-12-22 19:04-19:08: packages live inside the mother,
 * only a line reaches the cockpit; the membership system is never exposed
 * for hackers to attack, and the mother carries its own firewall.
 *
 * This gate is the request-inspection layer that sits in front of the three
 * narrow membership routes. Everything else under the membership prefix is
 * answered with a generic 404 so internal structure (grant/admin/db/orders)
 * is not leaked. Entitlement issuance itself stays internal: the cockpit can
 * only create a checkout intent and read its own status; only a signed
 * channel webhook (verified in the payment layer) may grant.
 *
 * Honest limits: the rate limiter is per-isolate memory (best-effort burst
 * brake, not a distributed quota); CF edge WAF/HSTS/rate rules are account
 * settings the chair enables separately. No secrets are read here.
 */

export const MEMBERSHIP_PREFIX = "/cockpit/api/membership";

export interface MembershipRoute {
  method: string;
  path: string;
  kind: "intent" | "status" | "webhook";
  maxBodyBytes: number;
}

export const MEMBERSHIP_ROUTES: readonly MembershipRoute[] = [
  { method: "POST", path: `${MEMBERSHIP_PREFIX}/intent`, kind: "intent", maxBodyBytes: 16_384 },
  { method: "GET", path: `${MEMBERSHIP_PREFIX}/status`, kind: "status", maxBodyBytes: 0 },
  { method: "POST", path: `${MEMBERSHIP_PREFIX}/webhook`, kind: "webhook", maxBodyBytes: 262_144 },
];

/** Fields a client may never supply: the server catalogue decides grants. */
export const FORBIDDEN_CLIENT_FIELDS: ReadonlySet<string> = new Set([
  "features", "points", "price", "amount", "grant", "grants", "role",
  "is_admin", "isAdmin", "entitlement", "entitlements", "balance",
]);

const PROBE_MARKERS = [
  ".env", ".git", "wp-admin", "wp-login", "backup.sql", "phpmyadmin",
  ".aws", "credentials", "id_rsa",
];

export type FirewallVerdict =
  | { allow: true; route: MembershipRoute }
  | { allow: false; status: number; reason: string };

function deny(status: number, reason: string): FirewallVerdict {
  return { allow: false, status, reason };
}

/** Recursive scan for smuggled entitlement fields in a parsed JSON body. */
export function findForbiddenField(value: unknown, depth = 0): string | null {
  if (depth > 8 || value === null || typeof value !== "object") return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = findForbiddenField(item, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_CLIENT_FIELDS.has(key)) return key;
    const hit = findForbiddenField(child, depth + 1);
    if (hit) return hit;
  }
  return null;
}

/**
 * Inspect one request aimed at the membership prefix.
 * `body` is the already-parsed JSON (or undefined); signature verification
 * for webhooks happens in the payment layer, this gate only refuses
 * unsigned webhook traffic from entering at all.
 */
export function inspectMembershipRequest(input: {
  method: string;
  pathname: string;
  contentType?: string | null;
  contentLength?: number | null;
  hasSession: boolean;
  origin?: string | null;
  selfOrigin?: string | null;
  csrfHeader?: string | null;
  signatureHeader?: string | null;
  body?: unknown;
}): FirewallVerdict {
  const path = input.pathname.toLowerCase();
  if (PROBE_MARKERS.some((m) => path.includes(m))) return deny(404, "not_found");
  if (!path.startsWith(MEMBERSHIP_PREFIX)) return deny(404, "not_found");

  const route = MEMBERSHIP_ROUTES.find(
    (r) => r.method === input.method && r.path === path,
  );
  // Internal membership surfaces do not exist from outside: generic 404,
  // no existence leak, whatever the method.
  if (!route) return deny(404, "not_found");

  if (route.kind !== "webhook") {
    if (!input.hasSession) return deny(401, "unauthorized");
    if (input.origin && input.selfOrigin && input.origin !== input.selfOrigin) {
      return deny(403, "cross_origin");
    }
    if (route.kind === "intent" && !input.csrfHeader) return deny(403, "csrf");
  } else if (!input.signatureHeader) {
    return deny(401, "unsigned_webhook");
  }

  if (route.method === "POST") {
    const ct = (input.contentType ?? "").toLowerCase();
    if (!ct.startsWith("application/json")) return deny(415, "content_type");
    if (
      typeof input.contentLength === "number" &&
      input.contentLength > route.maxBodyBytes
    ) {
      return deny(413, "body_too_large");
    }
    if (route.kind === "intent" && input.body !== undefined) {
      const bad = findForbiddenField(input.body);
      if (bad) return deny(400, `forbidden_field:${bad}`);
    }
  }
  return { allow: true, route };
}

/**
 * Read a request body with a hard byte cap on the actual stream.
 * The content-length header alone is not a cap: chunked or headerless
 * bodies bypass it, so every membership body is measured as it arrives.
 * Returns the decoded text, or null when the cap is exceeded.
 */
export async function readBodyCapped(
  request: Request,
  maxBytes: number,
): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    buf.set(c, off);
    off += c.byteLength;
  }
  return new TextDecoder().decode(buf);
}

/** Per-isolate burst brake: fixed window, keyed by caller-supplied id hash.
 *  The table is bounded: an IP spray must not grow isolate memory without
 *  limit, so expired windows are swept and the oldest entry is evicted. */
export class MembershipRateLimiter {
  private hits = new Map<string, { windowStart: number; count: number }>();
  constructor(
    private limitPerMinute: number,
    private now: () => number = Date.now,
    private maxKeys = 10_000,
  ) {}
  get size(): number {
    return this.hits.size;
  }
  check(key: string): boolean {
    const t = this.now();
    const cur = this.hits.get(key);
    if (!cur || t - cur.windowStart >= 60_000) {
      if (!cur && this.hits.size >= this.maxKeys) {
        for (const [k, v] of this.hits) {
          if (t - v.windowStart >= 60_000) this.hits.delete(k);
        }
        while (this.hits.size >= this.maxKeys) {
          const oldest = this.hits.keys().next().value;
          if (oldest === undefined) break;
          this.hits.delete(oldest);
        }
      }
      this.hits.set(key, { windowStart: t, count: 1 });
      return true;
    }
    cur.count += 1;
    return cur.count <= this.limitPerMinute;
  }
}
