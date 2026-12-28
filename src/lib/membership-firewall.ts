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
  kind: "intent" | "status" | "webhook" | "tasks" | "catalogue";
  maxBodyBytes: number;
}

export const MEMBERSHIP_ROUTES: readonly MembershipRoute[] = [
  { method: "POST", path: `${MEMBERSHIP_PREFIX}/intent`, kind: "intent", maxBodyBytes: 16_384 },
  { method: "GET", path: `${MEMBERSHIP_PREFIX}/status`, kind: "status", maxBodyBytes: 0 },
  { method: "POST", path: `${MEMBERSHIP_PREFIX}/webhook`, kind: "webhook", maxBodyBytes: 262_144 },
  { method: "GET", path: `${MEMBERSHIP_PREFIX}/tasks`, kind: "tasks", maxBodyBytes: 0 },
  { method: "GET", path: `${MEMBERSHIP_PREFIX}/catalogue`, kind: "catalogue", maxBodyBytes: 0 },
];

/** Fields a client may never supply: the server catalogue decides grants.
 *  Compared after normalising case and [_-] separators, so Price /
 *  IS-ADMIN / isAdmin cannot slip past the scan by respelling. Identity
 *  binding fields are included: an intent is always for the session user
 *  and workspace, never for a client-named other. */
export const FORBIDDEN_CLIENT_FIELDS: ReadonlySet<string> = new Set([
  "features", "points", "price", "amount", "grant", "grants", "role",
  "isadmin", "entitlement", "entitlements", "balance",
  "userid", "workspaceid",
]);

function normalizeFieldKey(key: string): string {
  return key.toLowerCase().replace(/[_-]/g, "");
}

/** Canonical membership path, judged on normalized segments like the
 *  cockpit gate/dispatch: percent-escapes decoded (encoded slashes and
 *  backslashes split too), dot segments resolved, lowercased. The
 *  cockpit faces dispatch on that canonical spelling, so judging the
 *  raw pathname here let /cockpit/api/%6dembership/intent or
 *  /cockpit/api/membership/%77ebhook reach the intent/webhook faces
 *  while skipping this gate entirely — per-IP brake, origin/CSRF,
 *  content-type and the smuggled-field scan all silently did not run
 *  on a spelling the dispatcher treats as the same route. Mirrored
 *  here rather than imported: cockpit-gate-core imports this module. */
export function canonicalMembershipPath(pathname: string): string {
  const out: string[] = [];
  for (const raw of pathname.split("/")) {
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      /* malformed escape: judge the raw segment */
    }
    for (const seg of decoded.split(/[\\/]/)) {
      if (seg === "" || seg === ".") continue;
      if (seg === "..") out.pop();
      else out.push(seg.toLowerCase());
    }
  }
  return "/" + out.join("/");
}

/** True only for the membership prefix itself or paths under it; a sibling
 *  like /cockpit/api/membership-status is not membership surface and must
 *  not be hijacked (or rate-limited) by this gate. */
export function isMembershipPath(pathname: string): boolean {
  const path = canonicalMembershipPath(pathname);
  return path === MEMBERSHIP_PREFIX || path.startsWith(`${MEMBERSHIP_PREFIX}/`);
}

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

/** Scan for smuggled entitlement fields in a parsed JSON body. Iterative
 *  with no depth cap: a depth limit is a bypass (nest the field one level
 *  deeper), and the 16KB intent cap already bounds the work. Cycle-safe
 *  for non-JSON callers. */
export function findForbiddenField(value: unknown): string | null {
  const seen = new WeakSet<object>();
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const cur = stack.pop();
    if (cur === null || typeof cur !== "object" || seen.has(cur)) continue;
    seen.add(cur);
    // Own-key descriptor scan, read once: Object.entries only saw
    // own enumerable string keys and invoked getters, so a hidden
    // or accessor-carried forbidden field (sellable/price/role)
    // slipped the scan while a flipping getter could present one
    // value here and another to the route. Every own key counts
    // (hidden/symbol included); an accessor value is unreadable
    // by construction and refuses by its key name, getter never
    // called. Inherited fields are not the client's body and do
    // not count.
    let keys: (string | symbol)[];
    try { keys = Reflect.ownKeys(cur); } catch { return "__unreadable__"; }
    for (const key of keys) {
      let desc: PropertyDescriptor | undefined;
      try { desc = Object.getOwnPropertyDescriptor(cur, key); }
      catch { return "__unreadable__"; }
      if (typeof key !== "string") return "__symbol_key__";
      if (Array.isArray(cur) && key === "length") continue;
      if (FORBIDDEN_CLIENT_FIELDS.has(normalizeFieldKey(key)) ||
          normalizeFieldKey(key) === "sellable" ||
          normalizeFieldKey(key) === "charging") return key;
      if (!desc || !("value" in desc)) return key;
      stack.push(desc.value);
    }
  }
  return null;
}

/** Strict intent-body whitelist: the cockpit may name a package and
 *  nothing else. A blocklist alone always misses the next field name
 *  (coupon, channel, discount, __proto__, a homoglyph respelling), and
 *  any field the payment layer later learns to read would become a
 *  smuggling surface; unknown fields are refused, not ignored.
 *  Returns a deny reason, or null when the body is exactly
 *  `{ package_id: <non-empty string> }`. */
function hasLoneSurrogate(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = s.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return true;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return true;
  }
  return false;
}

export function validateIntentBody(body: unknown): string | null {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return "bad_body";
  }
  // Own-enumerable data-descriptor snapshot, read once:
  // Object.keys + bare reads let a prototype-inherited
  // package_id impersonate a declared intent, hidden/symbol
  // ghost fields pass unseen, and a flipping getter pass this
  // gate with one package and plan another in the route.
  // Inherited fields read as absent, ghost/accessor fields
  // refuse, getters are never called.
  const snap: Record<string, unknown> = Object.create(null);
  let ownKeys: (string | symbol)[];
  try { ownKeys = Reflect.ownKeys(body); } catch { return "bad_body"; }
  for (const key of ownKeys) {
    let desc: PropertyDescriptor | undefined;
    try { desc = Object.getOwnPropertyDescriptor(body, key); }
    catch { return "bad_body"; }
    if (typeof key !== "string" || !desc?.enumerable ||
        !("value" in desc)) return "bad_body";
    if (key !== "package_id" && key !== "period") {
      return key.length <= 128 && !hasLoneSurrogate(key)
        ? `unknown_field:${key}` : "unknown_field";
    }
    snap[key] = desc.value;
  }
  body = snap;
  // Billing period (month/quarter/half/year, blueprint pay-upfront
  // ladder): optional, defaults month in the route; anything else
  // is refused here so a typo can never mint a month intent the
  // user did not confirm.
  const period = (body as Record<string, unknown>).period;
  if (period !== undefined &&
    period !== "month" && period !== "quarter" &&
    period !== "half" && period !== "year") {
    return "bad_period";
  }
  const packageId = (body as Record<string, unknown>).package_id;
  // A lone surrogate (JSON "\ud800" escape is legal bytes) passes
  // type/length checks, then encodeURIComponent in the route's
  // idempotency key throws URIError — an unhandled 500 with no
  // sellable face — and any UTF-8 encoding would silently rewrite
  // it to U+FFFD, colliding distinct package ids. Refuse here,
  // before either; complete astral characters pass.
  if (typeof packageId !== "string" || packageId.length === 0 ||
    packageId.length > 128 || hasLoneSurrogate(packageId)) {
    return "bad_package_id";
  }
  return null;
}

/** Brain228: the intent body had only the 16Ki byte cap — a caller
 *  could nest brackets thousands deep inside that budget and hand
 *  both JSON.parse faces (the gate scan in index.ts and the route
 *  handler) a depth bomb, though the producer shape is one flat
 *  { package_id, period? } record. Scan bracket depth before parsing
 *  (brackets inside strings/escapes do not count); over 8 levels read
 *  as unparseable (undefined), so the gate skips its scan and the
 *  route refuses bad_json — fail-closed, never a mint, and no
 *  forbidden field can hide past the cap because nothing downstream
 *  parses the body again without this same helper. */
export function parseMembershipIntentBody(raw: string): unknown {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") {
      depth++;
      if (depth > 8) return undefined;
    } else if (ch === "}" || ch === "]") depth--;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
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
  const path = canonicalMembershipPath(input.pathname);
  if (PROBE_MARKERS.some((m) => path.includes(m))) return deny(404, "not_found");
  if (!isMembershipPath(path)) return deny(404, "not_found");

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
    // Intent is state-changing and cockpit-browser-only: a browser POST
    // always carries Origin, so a missing Origin is not a cockpit call.
    // Treating absent Origin as "no opinion" would let the cross-origin
    // check be skipped entirely, leaving only a presence-only CSRF header
    // (any value passes) between a forged request and checkout intent.
    if (
      route.kind === "intent" &&
      (!input.origin || !input.selfOrigin || input.origin !== input.selfOrigin)
    ) {
      return deny(403, "cross_origin");
    }
    if (route.kind === "intent" && !input.csrfHeader) return deny(403, "csrf");
  } else if (!input.signatureHeader) {
    return deny(401, "unsigned_webhook");
  }

  if (route.method === "POST") {
    // Exact media type, parameters allowed: a prefix match would also
    // admit lookalikes such as application/jsonx.
    const ct = (input.contentType ?? "").toLowerCase().split(";")[0].trim();
    if (ct !== "application/json") return deny(415, "content_type");
    if (
      typeof input.contentLength === "number" &&
      input.contentLength > route.maxBodyBytes
    ) {
      return deny(413, "body_too_large");
    }
    if (route.kind === "intent" && input.body !== undefined) {
      const bad = findForbiddenField(input.body);
      if (bad) return deny(400, `forbidden_field:${bad}`);
      // Whitelist behind the blocklist: only package_id may be named.
      // (body === undefined means unparseable JSON at the entry; the
      // route handler refuses that as bad_json, still fail-closed.)
      const invalid = validateIntentBody(input.body);
      if (invalid) return deny(400, invalid);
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
export async function readBodyCappedBytes(
  request: Request,
  maxBytes: number,
): Promise<Uint8Array | null> {
  if (!request.body) return new Uint8Array(0);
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
  return buf;
}

/** String form for JSON routes. Webhook signature verification must use
 *  readBodyCappedBytes instead: decoding first collapses distinct invalid
 *  UTF-8 byte sequences to U+FFFD, so the HMAC would be checked over a
 *  lossy re-encoding, not the bytes the channel actually signed. */
export async function readBodyCapped(
  request: Request,
  maxBytes: number,
): Promise<string | null> {
  const buf = await readBodyCappedBytes(request, maxBytes);
  return buf === null ? null : new TextDecoder().decode(buf);
}

/** Strict UTF-8 form for membership admin JSON bodies. The lossy
 *  decoder above collapses distinct invalid byte sequences to the
 *  same U+FFFD, so a corrupted audit reason would be stored as text
 *  the admin never sent while the config change still proceeds.
 *  Keep too-large distinct from invalid encoding so callers can
 *  answer 413 vs 400 honestly. */
export async function readBodyCappedUtf8(
  request: Request,
  maxBytes: number,
): Promise<
  | { ok: true; text: string }
  | { ok: false; error: "body_too_large" | "invalid_utf8" }
> {
  const buf = await readBodyCappedBytes(request, maxBytes);
  if (buf === null) return { ok: false, error: "body_too_large" };
  try {
    return {
      ok: true,
      text: new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(buf),
    };
  } catch {
    return { ok: false, error: "invalid_utf8" };
  }
}

/** Denial response for the membership prefix: private and CORS-free.
 *  The shared json() helper adds Access-Control-Allow-Origin: *, which
 *  would let any origin read membership denial oracles (which fields /
 *  paths are refused) from a browser; the membership surface is hidden
 *  inside the mother and only the cockpit line may read it. */
export function membershipDenyResponse(status: number, reason: string): Response {
  return new Response(JSON.stringify({ ok: false, error: reason }), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "private, no-store",
    },
  });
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
  /** Peek without counting: true when this key has already spent its
   *  window allowance. Failure-only brakes (requireAuth) check this
   *  before verifying a credential and record only failures via
   *  check(), so legitimate success loops are never throttled. */
  isBlocked(key: string): boolean {
    const cur = this.hits.get(key);
    if (!cur || this.now() - cur.windowStart >= 60_000) return false;
    return cur.count >= this.limitPerMinute;
  }
  /** Record one hit of `cost` units (default 1; weighted faces like
   *  POST /import charge by page size so a max-size page cannot buy
   *  the same allowance as a default-size one). */
  check(key: string, cost = 1): boolean {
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
      this.hits.set(key, { windowStart: t, count: cost });
      return cost <= this.limitPerMinute;
    }
    cur.count += cost;
    return cur.count <= this.limitPerMinute;
  }
  /** Forget a key's window (cockpit login success, mirroring the KV
   *  counter delete there) so a shared-NAT success does not leave the
   *  next legitimate login throttled by earlier attempts. */
  reset(key: string): void {
    this.hits.delete(key);
  }
}
