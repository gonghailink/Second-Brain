import type { Env } from "../env";
import { json } from "./http";
import {
  isRestTokenFailureBlocked,
  recordRestTokenFailure,
  REST_TOKEN_MAX_CHARS,
} from "./oauth-firewall";
import { ownerPassword, PASSWORD_NOT_SET_MESSAGE } from "./owner-password";
import { ensureTenantBootstrap } from "./tenancy";
import { hasLoneSurrogate } from "../text/chunk";

/** Request identity resolved at the edge and passed into domain code. */
export interface Identity {
  userId: string;
  role: "admin" | "member";
  personalWorkspaceId: string;
  /**
   * Every company workspace this user belongs to, oldest first.
   *
   * Ordered oldest first. Reads include all memberships; writes choose the
   * first workspace when no explicit team is supplied.
   */
  companyWorkspaceIds: string[];
  /**
   * The member's capture-visibility override: "personal", "company", or ""
   * (inherit the org-level TEAM_DEFAULT_WORKSPACE config). Resolved with the
   * identity so the write path never needs a second lookup.
   */
  defaultShare: "personal" | "company" | "";
}

/**
 * SHA-256 hex of a bearer token. Tokens themselves are never stored — the same
 * property Cloudflare's write-only secret binding gives AUTH_TOKEN today.
 */
export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * `Authorization: Bearer <token>` and nothing else.
 *
 * The `?token=` query form the personal brain used to accept was removed in v3.
 * A URL is written down by infrastructure the deployment does not control:
 * browser history, proxy and CDN access logs, and the Referer header sent to
 * every third-party origin a page loads. A bearer token here grants full
 * read/write access to someone's memory, so it must not travel anywhere that
 * copies it by default. A header is not logged by any of those.
 */
export function extractToken(request: Request): string | null {
  const header = request.headers.get("Authorization");
  if (header?.startsWith("Bearer ")) return header.slice("Bearer ".length).trim() || null;
  return null;
}

// Aggregate company memberships into the single identity query. The personal
// workspace remains an inner join because it is required for authentication.
// Brain169: the packed list is comma-joined `id@created_at` segments, and
// companyWorkspaceIds is a scope grant (src/lib/scope.ts) -- a planted
// workspace id containing a comma (e.g. `x,ws-victim`) used to split into a
// fake `ws-victim@<created_at>` segment, granting a workspace the user never
// joined. Only producer-shape rows may enter the pack: bounded id with no
// comma/@ separator characters, integer created_at in the past. A planted
// row is excluded whole rather than salvaged into segments. GROUP_CONCAT
// skips the NULLs the CASE yields for excluded rows.
const COMPANY_WORKSPACES_SELECT =
  `GROUP_CONCAT(DISTINCT CASE WHEN length(c.id) BETWEEN 1 AND 128` +
  ` AND instr(c.id, ',') = 0 AND instr(c.id, '@') = 0` +
  ` AND typeof(c.created_at) IN ('integer', 'real')` +
  ` AND c.created_at > 0 AND c.created_at = CAST(c.created_at AS INTEGER)` +
  ` THEN c.id || '@' || CAST(c.created_at AS INTEGER) END) AS companyWorkspaces`;

const IDENTITY_FROM =
  ` FROM users u` +
  ` JOIN memberships mp ON mp.user_id = u.id` +
  ` JOIN workspaces p ON p.id = mp.workspace_id AND p.kind = 'personal'` +
  ` LEFT JOIN memberships mc ON mc.user_id = u.id` +
  ` LEFT JOIN workspaces c ON c.id = mc.workspace_id AND c.kind = 'company'`;

/**
 * The account AUTH_TOKEN opens: the first admin, which tenant bootstrap created.
 * Suspended and removed rows count, so revoking the owner never hands their
 * password to the next admin.
 */
export const OWNER_ID_SQL = `(SELECT r.id FROM users r WHERE r.role = 'admin' ORDER BY r.created_at, r.rowid LIMIT 1)`;

const IDENTITY_SQL =
  `SELECT u.id AS userId, u.role AS role, u.default_share AS defaultShare,` +
  ` p.id AS personalWorkspaceId, u.id = ${OWNER_ID_SQL} AS isOwner, ${COMPANY_WORKSPACES_SELECT}` +
  IDENTITY_FROM +
  ` WHERE u.token_hash = ? AND u.suspended = 0 AND (u.removed_at IS NULL OR u.removed_at = 0)` +
  ` GROUP BY u.id`;

/** Maximum age before the informational last-used timestamp is refreshed. */
export const LAST_USED_THROTTLE_MS = 3_600_000;

// Keep the throttled informational write in the identity batch so it costs no
// additional D1 subrequest. The SQL predicates mirror IDENTITY_SQL.
const LAST_USED_UPDATE_SQL =
  `UPDATE users SET last_used_at = ?` +
  ` WHERE token_hash = ?` +
  ` AND suspended = 0 AND (removed_at IS NULL OR removed_at = 0)` +
  ` AND (last_used_at IS NULL OR ? - last_used_at > ?)` +
  ` AND EXISTS (SELECT 1 FROM memberships mp` +
  ` JOIN workspaces p ON p.id = mp.workspace_id AND p.kind = 'personal'` +
  ` WHERE mp.user_id = users.id)`;

const OWNER_IDENTITY_SQL =
  `SELECT u.id AS userId, u.role AS role, u.default_share AS defaultShare,` +
  ` p.id AS personalWorkspaceId, ${COMPANY_WORKSPACES_SELECT}` +
  IDENTITY_FROM +
  ` WHERE u.id = ${OWNER_ID_SQL} AND u.suspended = 0 AND (u.removed_at IS NULL OR u.removed_at = 0)` +
  ` GROUP BY u.id`;

// NOT EXISTS keeps the unique token_hash index satisfied.
const OWNER_HASH_UPDATE_SQL =
  `UPDATE users SET token_hash = ?1 WHERE id = ${OWNER_ID_SQL}` +
  ` AND NOT EXISTS (SELECT 1 FROM users t WHERE t.token_hash = ?1)`;

// Resolve identity after ensuring the v3 schema and tenancy rows exist.
const IDENTITY_BY_ID_SQL =
  `SELECT u.id AS userId, u.role AS role, u.default_share AS defaultShare,` +
  ` p.id AS personalWorkspaceId, ${COMPANY_WORKSPACES_SELECT}` +
  IDENTITY_FROM +
  ` WHERE u.id = ? AND u.suspended = 0 AND (u.removed_at IS NULL OR u.removed_at = 0)` +
  ` GROUP BY u.id`;

/**
 * Parse and order the packed company workspace list.
 *
 * Brain169: defense in depth behind the SQL producer-shape guard above.
 * The old bare split trusted every segment -- a segment with no `@` read
 * as createdAt 0 (oldest, so it became the default team workspace), a
 * text/negative/huge created_at sorted a planted row first, and an
 * unbounded pack was split whole on every authenticated request. Only
 * strict `id@<epoch-ms>` segments survive now: bounded clean id (no
 * separator/control/lone-surrogate characters), safe-integer timestamp
 * not in the future, duplicates collapsed to the earliest claim.
 * Exported for test/unit/identity-company-workspaces-packed-face.test.ts.
 */
export function parseCompanyWorkspaces(packed: string | null | undefined): string[] {
  if (!packed || typeof packed !== "string" || packed.length > 1024 * 1024) return [];
  const ceiling = Date.now() + 60_000;
  const byId = new Map<string, number>();
  for (const part of packed.split(",").slice(0, 10_000)) {
    const m = /^([^,@\s\u0000-\u001f\u007f]{1,128})@(\d{1,16})$/.exec(part);
    if (!m || hasLoneSurrogate(m[1])) continue;
    const createdAt = Number(m[2]);
    if (!Number.isSafeInteger(createdAt) || createdAt <= 0 || createdAt > ceiling) continue;
    const prior = byId.get(m[1]);
    if (prior === undefined || createdAt < prior) byId.set(m[1], createdAt);
  }
  return [...byId.entries()]
    .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
    .map(([id]) => id);
}

interface IdentityRow {
  userId: string;
  role: string;
  defaultShare: string | null;
  personalWorkspaceId: string;
  companyWorkspaces?: string | null;
  isOwner?: number | null;
}

function rowToIdentity(row: IdentityRow): Identity {
  return {
    userId: row.userId,
    role: row.role === "admin" ? "admin" : "member",
    personalWorkspaceId: row.personalWorkspaceId,
    companyWorkspaceIds: parseCompanyWorkspaces(row.companyWorkspaces),
    defaultShare: row.defaultShare === "company" ? "company" : row.defaultShare === "personal" ? "personal" : "",
  };
}

async function ensureIdentityReady(env: Env): Promise<void> {
  const { initializeDatabase } = await import("../db/init");
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
}

/**
 * Constant-time equality for two secrets, compared through their SHA-256
 * digests so the loop runs over a fixed 32 bytes whatever the input lengths.
 * Used only for the AUTH_TOKEN passthrough below, where the presented value is
 * compared against the deployment password itself rather than a stored hash.
 */
export async function secretEquals(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [da, db] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const va = new Uint8Array(da);
  const vb = new Uint8Array(db);
  let diff = 0;
  for (let i = 0; i < va.length; i++) diff |= va[i] ^ vb[i];
  return diff === 0;
}

/**
 * AUTH_TOKEN was changed since the owner's row last recorded its hash. The
 * binding is the authority; the row is brought up to date so later requests
 * take the ordinary one-query path.
 */
async function resolveOwnerAfterPasswordChange(tokenHash: string, env: Env): Promise<Identity | null> {
  try {
    await env.DB.prepare(OWNER_HASH_UPDATE_SQL).bind(tokenHash).run();
  } catch (e) {
    console.error("Recording the changed password failed (non-fatal):", e);
  }
  const row = await env.DB.prepare(OWNER_IDENTITY_SQL).first<IdentityRow>();
  return row ? rowToIdentity(row) : null;
}

/** Resolve identity from a bearer token string (no Request wrapper). */
export async function resolveIdentityFromToken(token: string, env: Env): Promise<Identity | null> {
  if (!token) return null;
  await ensureIdentityReady(env);
  const tokenHash = await hashToken(token);
  const now = Date.now();
  const isOwnerPassword = token === ownerPassword(env);
  let row: IdentityRow | null | undefined;
  try {
    // Read and stamp together to stay within the D1 subrequest budget.
    const [read] = await env.DB.batch<IdentityRow>([
      env.DB.prepare(IDENTITY_SQL).bind(tokenHash),
      env.DB.prepare(LAST_USED_UPDATE_SQL).bind(now, tokenHash, now, LAST_USED_THROTTLE_MS),
    ]);
    row = read?.results?.[0];
  } catch (e) {
    // A last-used write must not make authentication fail; retry the read alone.
    console.error("identity batch failed, retrying the read alone (non-fatal):", e);
    row = await env.DB.prepare(IDENTITY_SQL).bind(tokenHash).first<IdentityRow>();
  }
  if (!row) return isOwnerPassword ? resolveOwnerAfterPasswordChange(tokenHash, env) : null;
  // The owner's row can still hold the hash of a password that was since
  // replaced, or of the example one. Only the current password opens it.
  if (row.isOwner && !isOwnerPassword) return null;
  return rowToIdentity(row);
}

/**
 * Resolve a user id to a full Identity. Maps the OAuth legacy sentinel "owner"
 * to the bootstrap admin row so browser OAuth grants keep working after P1b.
 */
export async function resolveIdentityByUserId(env: Env, userId: string): Promise<Identity | null> {
  if (!userId) return null;
  await ensureIdentityReady(env);
  let id = userId;
  if (userId === "owner") {
    const roots = await ensureTenantBootstrap(env);
    id = roots.ownerUserId;
  }
  const row = await env.DB.prepare(IDENTITY_BY_ID_SQL)
    .bind(id)
    .first<{ userId: string; role: string; defaultShare: string | null; personalWorkspaceId: string; companyWorkspaces: string | null }>();
  if (!row) return null;
  return rowToIdentity(row);
}

export async function resolveIdentity(request: Request, env: Env): Promise<Identity | null> {
  const token = extractToken(request);
  if (!token) return null;
  return resolveIdentityFromToken(token, env);
}

/**
 * MCP/OAuth edge resolver: bearer hash first, then OAuth grant props when the
 * access token is the provider's internal 3-part form (not stored in users).
 */
export async function resolveIdentityForRequest(
  request: Request,
  env: Env,
  oauthUserId?: string,
): Promise<Identity | Response | null> {
  const fromToken = await resolveIdentity(request, env);
  if (fromToken) return fromToken;
  if (oauthUserId) {
    const fromGrant = await resolveIdentityByUserId(env, oauthUserId);
    if (fromGrant) return fromGrant;
  }
  return null;
}

/**
 * Why a request failed to authenticate, for a client that has to say something
 * useful about it. A caller who is not already holding a real token can only see
 * `invalid_token` (see classifyAuthFailure), or `password_not_set`, which
 * describes the deployment and no account.
 */
export type AuthFailureCode = "invalid_token" | "suspended" | "removed" | "password_not_set";

/**
 * `invalid_token` keeps the exact string it has always had. Two suites assert it
 * verbatim (test/integration/auth.test.ts, test/ui/team-panel.test.ts) and,
 * more to the point, it is the answer every unauthenticated caller gets — it
 * must stay as uninformative as it was.
 */
const AUTH_FAILURE_MESSAGE: Record<AuthFailureCode, string> = {
  invalid_token: "Unauthorized",
  suspended: "Your account is suspended. Ask a team admin to restore it.",
  removed: "Your account has been removed from this team.",
  password_not_set: PASSWORD_NOT_SET_MESSAGE,
};

const CLASSIFY_FAILURE_SQL = `SELECT suspended, removed_at FROM users WHERE token_hash = ?`;
const CLASSIFY_FAILURE_BY_ID_SQL = `SELECT suspended, removed_at FROM users WHERE id = ?`;

/** Removal beats suspension; a row with neither flag failed for some other reason. */
function codeForRow(row: { suspended: number | null; removed_at: number | null } | null): AuthFailureCode {
  if (!row) return "invalid_token";
  // Removal is checked first: removeMember does not clear `suspended`, so a
  // member an admin suspended and then removed carries both flags, and removal
  // is the more final of the two facts.
  if (Number(row.removed_at) > 0) return "removed";
  if (row.suspended) return "suspended";
  // Neither flag set — the identity failed for some other reason (no personal
  // workspace membership, say). Nothing actionable to report.
  return "invalid_token";
}

/**
 * Distinguish "your access was revoked" from "that is not a token", WITHOUT
 * turning the endpoint into an account-existence oracle.
 *
 * The whole property rests on the lookup key: this selects on `token_hash`, the
 * SHA-256 of the token the caller actually presented. Nobody can produce a hash
 * that collides with a member's token without holding that member's token, so a
 * caller who guessed wrong finds no row and is told `invalid_token` — bit for
 * bit the answer they got before this function existed. There is no id, name or
 * email predicate here, and there must never be one: any lookup by a value an
 * attacker can enumerate would leak exactly what this is careful not to.
 *
 * Runs on the failure path only. The happy path resolves through IDENTITY_SQL
 * and never reaches here, so authenticating still costs one query.
 */
async function classifyAuthFailure(token: string, env: Env): Promise<AuthFailureCode> {
  if (!token) return "invalid_token";
  const row = await env.DB.prepare(CLASSIFY_FAILURE_SQL)
    .bind(await hashToken(token))
    .first<{ suspended: number | null; removed_at: number | null }>();
  return codeForRow(row);
}

/**
 * The same classification for the MCP OAuth-grant path, where there is no bearer
 * token in `users` to hash — the credential is the provider's own access token
 * and the user id arrives out of the grant.
 *
 * Looking a user up by id is safe HERE and nowhere else: `userId` is not
 * caller-supplied. @cloudflare/workers-oauth-provider sets it from a grant it
 * has already decrypted out of KV, so reaching this line means the caller
 * already holds a valid grant for that exact user. It is never reachable from a
 * guessed id, which is why classifyAuthFailure above must keep hashing instead.
 */
async function classifyAuthFailureByUserId(userId: string, env: Env): Promise<AuthFailureCode> {
  if (!userId) return "invalid_token";
  const row = await env.DB.prepare(CLASSIFY_FAILURE_BY_ID_SQL)
    .bind(userId)
    .first<{ suspended: number | null; removed_at: number | null }>();
  return codeForRow(row);
}

/**
 * The 401 body every auth guard in this file returns. Shared so the three
 * surfaces (REST, MCP, and the legacy AUTH_TOKEN guard in http.ts) cannot drift
 * into different shapes.
 *
 * Private, no-store, and no CORS wildcard (registry: REST identity face):
 * the shared json() helper's `Access-Control-Allow-Origin: *` let any
 * origin read this refusal — including the suspended/removed
 * classification — as an oracle for guessed tokens. Same refusal shape
 * the AUTH_TOKEN-only guard in http.ts already returns; only the headers
 * change, the body is bit-for-bit what it was.
 */
function authFailureResponse(failure: AuthFailureCode, env?: Env): Response {
  const code = failure === "invalid_token" && env && ownerPassword(env) === null ? "password_not_set" : failure;
  return new Response(
    JSON.stringify({ ok: false, error: AUTH_FAILURE_MESSAGE[code], code }),
    {
      status: 401,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "private, no-store",
      },
    },
  );
}

/** The 429 twin of authFailureResponse, for a spent REST failure brake. */
function authRateLimitedResponse(): Response {
  const code: AuthFailureCode = "invalid_token";
  return new Response(JSON.stringify({ ok: false, error: "rate_limited", code }), {
    status: 429,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "private, no-store",
      "Retry-After": "60",
    },
  });
}

/** Classify the request's bearer token, skipping the query when there is none. */
async function unauthorized(request: Request, env: Env): Promise<Response> {
  const token = extractToken(request);
  return authFailureResponse(token ? await classifyAuthFailure(token, env) : "invalid_token", env);
}

/**
 * The requireAuth twin: resolves identity or returns the 401 Response to send back.
 * Used as `const auth = await requireIdentity(req, env); if (auth instanceof Response) return auth;`
 *
 * Firewall (registry: REST identity face): this accepts the deployment-wide
 * AUTH_TOKEN or any member token on every REST route and was the remaining
 * password face without a brake once the MCP static bearer got one —
 * unlimited guessing, each miss burning a D1 identity lookup plus the
 * classification read below. Failures only, per cf-connecting-ip; once
 * spent, even a correct token waits out the window, and the refusal
 * happens before any D1 work. A request with no token at all is not a
 * guess and burns no D1 read, so it never counts — a tokenless probe
 * behind a NAT must not lock out the members sharing it.
 */
export async function requireIdentity(request: Request, env: Env): Promise<Identity | Response> {
  const token = extractToken(request);
  if (!token) return authFailureResponse("invalid_token");
  if (isRestTokenFailureBlocked(request)) return authRateLimitedResponse();
  if (token.length > REST_TOKEN_MAX_CHARS) {
    recordRestTokenFailure(request);
    return authFailureResponse("invalid_token");
  }
  const identity = await resolveIdentity(request, env);
  if (identity) return identity;
  recordRestTokenFailure(request);
  return unauthorized(request, env);
}

/**
 * requireIdentity's twin for surfaces that administer the deployment rather than
 * serve one member: team administration, the cross-workspace repair counts in
 * /stats, the bulk backfills behind /vectorize-pending and /classify-pending, and
 * the integration connections, which are one blob per provider for the whole
 * brain. A signed-in member gets 403 rather than the data.
 *
 * It is a gate, not a scope. Routes behind it that return memory CONTENT still
 * scope to the caller's readable set — "admin" has never meant permission to read
 * a member's personal workspace anywhere else in this codebase, and the review
 * queues that once did are why that is worth saying twice.
 */
export async function requireAdmin(request: Request, env: Env): Promise<Identity | Response> {
  const auth = await requireIdentity(request, env);
  if (auth instanceof Response) return auth;
  if (auth.role !== "admin") return json({ ok: false, error: "Forbidden" }, 403);
  return auth;
}

/** MCP handler twin: also accepts OAuth grant props when the bearer is not in users. */
export async function requireIdentityForMcp(
  request: Request,
  env: Env,
  oauthUserId?: string,
): Promise<Identity | Response> {
  const identity = await resolveIdentityForRequest(request, env, oauthUserId);
  if (identity && !(identity instanceof Response)) return identity;
  // Bearer first, matching the resolve order above: a member signing in with the
  // token an admin issued them is classified by hashing it, exactly as REST does.
  const token = extractToken(request);
  if (token) {
    const code = await classifyAuthFailure(token, env);
    if (code !== "invalid_token") return authFailureResponse(code, env);
  }
  // Then the grant. A browser-OAuth client's access token is the provider's own
  // opaque form and is not in `users`, so the hash above finds nothing and this
  // is the only thing that can tell a suspended member why their MCP client
  // stopped working.
  if (oauthUserId) return authFailureResponse(await classifyAuthFailureByUserId(oauthUserId, env), env);
  return authFailureResponse("invalid_token", env);
}
