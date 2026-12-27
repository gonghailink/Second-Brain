// Panel true-ticket wiring (ruling 2026-12-22: bus registers capabilities,
// membership piece owns switches, panel holds no keys).
// Mother server side only: cockpit session + membership can_use lighting
// decide which engine capabilities enter a short-lived HMAC capability
// ticket; the panel then calls gw /engines with x-capability-ticket and
// gw verifies (verifyCapabilityTicket in octafuse-gateway engines.ts).
// Locked / team-only / platform-off nodes never contribute caps.
// No secret configured = fail-closed, no ticket is minted.
import type { CockpitSession } from "./cockpit-gate-core";
import { MembershipRateLimiter } from "./membership-firewall";

export type NodeGate = "basic" | "advanced" | "team_only" | "platform_off";

// Single source mirrored from gw engine manifest capabilities +
// engine-function-registry membership gates (basic8/advanced2/team9/off1).
// Change an engine: update gw manifest + registry first, then this table.
export const PANEL_NODE_GATES: ReadonlyArray<{
  id: string;
  gate: NodeGate;
  feature?: string; // membership feature for advanced nodes
  capabilities: readonly string[];
}> = [
  { id: "semantic-column", gate: "basic", capabilities: ["registry:read:sources", "embedding:call:gw", "rerank:call:gw"] },
  { id: "chart", gate: "basic", capabilities: ["d1:read:series"] },
  { id: "collab-chat", gate: "basic", capabilities: ["d1:read:mesh_events"] },
  { id: "notification", gate: "basic", capabilities: ["d1:read:inbox"] },
  { id: "brain-article", gate: "basic", capabilities: ["d1:read:articles"] },
  { id: "user-data-sovereignty", gate: "basic", capabilities: ["user_layer:read:own"] },
  { id: "auth", gate: "basic", capabilities: ["d1:read:users"] },
  { id: "membership-switch", gate: "basic", capabilities: ["registry:read:switches"] },
  { id: "data-sale", gate: "advanced", feature: "data_sale", capabilities: ["registry:read:licence_pool", "switch:read:data_sale"] },
  { id: "matrix-social", gate: "advanced", feature: "matrix_social", capabilities: ["d1:read:audit_metadata"] },
  { id: "health", gate: "team_only", capabilities: ["d1:read:usage", "probe:embedding"] },
  { id: "junshi", gate: "team_only", capabilities: ["registry:read:alchemy", "model:call:judgement", "d1:write:execution_ledger"] },
  { id: "guanshi", gate: "team_only", capabilities: ["d1:read:entries", "registry:read:sources"] },
  { id: "audit", gate: "team_only", capabilities: ["d1:read:audit"] },
  { id: "developer-ecosystem", gate: "team_only", capabilities: ["registry:read:developers"] },
  { id: "erp", gate: "team_only", capabilities: ["d1:read:work_orders"] },
  { id: "admin-superset", gate: "team_only", capabilities: ["registry:read:features"] },
  { id: "collection", gate: "team_only", capabilities: ["registry:read:sources"] },
  { id: "backup", gate: "team_only", capabilities: ["r2:list:cold", "d1:read:backup_manifest"] },
  { id: "call-placeholder", gate: "platform_off", capabilities: ["registry:read:call_gates"] },
];

// gw manifest roles mirrored (octafuse-gateway engine-modules/manifest.ts).
// Membership lighting alone is not enough: gw also gates on ticket role,
// so a member ticket (role "user") lit for a team/admin-only module is a
// false light -- panel shows on, gw answers 403. decideLitNodes therefore
// intersects membership lighting with gw roles; brain-article (basic) and
// matrix-social (advanced) stay withheld for members as role_not_in_gw
// until a ruling either adds "user" in gw or re-gates them team_only here.
export const GW_MODULE_ROLES: Readonly<Record<string, readonly string[]>> = {
  "semantic-column": ["user", "team", "admin"],
  chart: ["user", "team", "admin"],
  "collab-chat": ["user", "team", "admin"],
  notification: ["user", "team", "admin"],
  "brain-article": ["team", "admin"],
  "user-data-sovereignty": ["user", "team", "admin"],
  auth: ["public", "user", "team", "admin"],
  "membership-switch": ["public", "user", "team", "admin"],
  "data-sale": ["user", "developer", "team", "admin"],
  "matrix-social": ["team", "admin"],
  health: ["team", "admin"],
  junshi: ["team", "admin"],
  guanshi: ["team", "admin"],
  audit: ["team", "admin"],
  "developer-ecosystem": ["developer", "vendor", "team", "admin"],
  erp: ["user", "team", "admin"],
  "admin-superset": ["team", "admin"],
  collection: ["team", "admin"],
  backup: ["team", "admin"],
  "call-placeholder": ["user", "team", "admin"],
};

export const TICKET_TTL_MS = 5 * 60_000;

// Per-user mint brake: status/intent already brake per session user, the
// ticket face did not -- one valid session rotating IPs could re-mint
// unbounded, each mint burning the users/workspace D1 re-read plus the
// can_use fan-out (shared D1 read quota, the survival line), and stocking
// fresh 5-minute tickets faster than gw's per-ticket call brake assumes.
// Legit panel use is one mint per ~4 minutes (client single-flight +
// cache); 30/minute/user is generous headroom, checked BEFORE the D1
// re-read so the brake protects that read too. Per-isolate best-effort,
// same honest limit as the membership brakes.
export const TICKET_MINT_LIMIT_PER_MINUTE = 30;
export function createTicketMintLimiter(
  now: () => number = Date.now,
): MembershipRateLimiter {
  return new MembershipRateLimiter(TICKET_MINT_LIMIT_PER_MINUTE, now);
}
export const ticketMintLimiter = createTicketMintLimiter();

// The panel lives on the mother origin, gw on its own origin: gw_base must
// be absolute or the browser calls the mother /engines (wrong door).
// GW_ENGINES_BASE may override per deploy; only https bases are honoured,
// anything else falls back to the production bus (fail-closed, no http).
export const DEFAULT_GW_ENGINES_BASE = "https://gw.333200.xyz/engines";
export function resolveGwEnginesBase(override: string | undefined): string {
  const v = (override ?? "").trim().replace(/\/+$/, "");
  if (!v) return DEFAULT_GW_ENGINES_BASE;
  try {
    const u = new URL(v);
    if (u.protocol !== "https:") return DEFAULT_GW_ENGINES_BASE;
    return v;
  } catch {
    return DEFAULT_GW_ENGINES_BASE;
  }
}

export interface LitDecision {
  lit: string[];
  withheld: Array<{ id: string; reason: string }>;
  caps: string[];
}

// canUse(feature) is the membership piece verdict (batch10 can_use);
// admin is direct-through with no membership gate, platform_off blocks all.
export async function decideLitNodes(
  session: CockpitSession,
  canUse: (feature: string) => Promise<{ allowed: boolean }>,
): Promise<LitDecision> {
  const lit: string[] = [];
  const withheld: Array<{ id: string; reason: string }> = [];
  const caps = new Set<string>();
  for (const node of PANEL_NODE_GATES) {
    let on = false;
    let reason: string = node.gate;
    if (node.gate === "platform_off") {
      on = false;
    } else if (session.role === "admin") {
      on = true;
    } else if (node.gate === "basic") {
      on = true;
    } else if (node.gate === "advanced" && node.feature) {
      on = (await canUse(node.feature)).allowed;
      reason = on ? "advanced_entitlement" : "switch_off";
    }
    // Intersect with gw role gate: member ticket role is "user"; a module
    // whose gw roles exclude it would 403 despite membership lighting.
    if (on && session.role !== "admin" && !(GW_MODULE_ROLES[node.id] ?? []).includes("user")) {
      on = false;
      reason = "role_not_in_gw";
    }
    if (on) {
      lit.push(node.id);
      for (const c of node.capabilities) caps.add(c);
    } else {
      withheld.push({ id: node.id, reason });
    }
  }
  return { lit, withheld, caps: [...caps].sort() };
}

// Session role is a 7-day KV snapshot taken at login. Minting must not
// trust it: a suspended/removed user, or an admin demoted after login,
// would otherwise keep minting tickets (admin tickets!) until session
// expiry. The route re-reads the users row at mint time and passes it
// here; frozen/missing row = no ticket, role comes from the row.
export interface TicketUserRow {
  role?: unknown;
  suspended?: unknown;
  removed_at?: unknown;
}
export function resolveTicketSession(
  session: CockpitSession,
  row: TicketUserRow | null | undefined,
): CockpitSession | null {
  if (!row || typeof row !== "object" || Array.isArray(row)) return null;
  // Producer shape only, same truth as the identity SQL face
  // (suspended = 0 AND (removed_at IS NULL OR removed_at = 0)):
  // suspended is INTEGER NOT NULL, removed_at INTEGER-or-null epoch.
  // The old Number() coercion failed open on a polluted row where
  // the SQL face refuses -- removed_at "abc"/negative, suspended
  // ""/false/[] all coerced past the frozen check, and this
  // resolver is the effective-session root for every cockpit face
  // (ticket, groups, weather, organs, API, navigation, membership).
  if (row.suspended !== 0) return null;
  const removedAt = row.removed_at;
  if (
    removedAt !== null &&
    removedAt !== undefined &&
    !(typeof removedAt === "number" && Number.isSafeInteger(removedAt) && removedAt === 0)
  ) {
    return null;
  }
  return { ...session, role: row.role === "admin" ? "admin" : "member" };
}

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Ticket shape is gw's CapabilityTicket {sub, ws, role, caps, iat, exp}
// (epoch ms); signature is HMAC-SHA256 over the base64url body, matching
// gw verifyCapabilityTicket exactly. Member maps to gw role "user".
export async function mintPanelTicket(args: {
  session: CockpitSession;
  workspaceId: string;
  caps: string[];
  secret: string | undefined;
  now?: number;
  ttlMs?: number;
}): Promise<{ ticket: string; exp: number; role: "admin" | "user" }> {
  if (!args.secret) throw new Error("ticket_secret_missing_fail_closed");
  if (!args.session?.userId || !args.workspaceId) {
    throw new Error("session_or_workspace_missing");
  }
  const now = args.now ?? Date.now();
  const role = args.session.role === "admin" ? "admin" : "user";
  const payload = {
    sub: args.session.userId,
    ws: args.workspaceId,
    role,
    caps: [...args.caps].sort(),
    iat: now,
    exp: now + (args.ttlMs ?? TICKET_TTL_MS),
  };
  const body = b64url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(args.secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return { ticket: `${body}.${b64url(new Uint8Array(sig))}`, exp: payload.exp, role };
}
