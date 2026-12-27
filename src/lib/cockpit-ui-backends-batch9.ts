// Cockpit UI production backends, batch UI注入八收官 (batch9) —
// developer-ecosystem, the last unconnected column (19/20 -> 20/20;
// parallel UI注入七 already landed erp/data-sale).
// Interface-only ecosystem (ruling 2026-12-18/19): capability +
// compliance gate, no size threshold, vendors never touch gw bus /
// brain body / credentials / user raw data. Applications are recorded
// in the insert-only admin_events ledger scoped to the session user;
// the ecosystem switch stays default-off and platform review is
// required, so call_interface honestly denies until approval exists.
// Review write face (2026-12-23): applications were恒pending —
// call_interface read approved/suspended events nobody ever wrote.
// applications lists latest state per applicant+dev (admin all,
// member own only); review is admin-only approve/reject/suspend
// with self-review denied, ledger actor stays the applicant so
// call_interface readback sees the verdict. Switch gate
// (2026-12-23): approval alone still default-off; admin set_switch
// open/close writes developer_switch_opened/closed ledger events
// (self-switch denied, open only from approved, suspend forces
// off). call_interface allows only approved + switch on + scope
// actually granted in the approved application. Scope grant
// (2026-12-23): approve may carry an explicit granted-scope subset
// of the requested scopes (least privilege; default = requested
// for back-compat) — beyond-requested/forbidden/empty refused
// with no ledger write, granted scopes land in the approved
// payload so call_interface SCOPE_NOT_GRANTED has a real grantor.
// price stays null.
// No entry content or event payload leaves here.
import type { Env } from "../env";
import type { CockpitSession } from "./cockpit-gate-core";
import type { UiBackends } from "./cockpit-ui-api-core";
import { hasLoneSurrogate } from "../text/chunk";

type Ctx = { session: CockpitSession };

function ctxOf(args: unknown[]): Ctx {
  const last = args[args.length - 1] as Ctx | undefined;
  if (!last?.session?.userId) throw new Error("no_session");
  return last;
}

const ALLOWED_SCOPES = new Set([
  "public_api",
  "mcp_interface",
  "catalogue_card",
  "own_product_data",
]);
const FORBIDDEN_SCOPES = new Set([
  "gw_bus",
  "brain_body",
  "credentials",
  "user_raw_data",
]);

// Identity fields are never truncated: slicing a dev/application id
// to the cap makes distinct ids sharing the prefix collide on one
// ledger identity, and a cut through an astral pair leaves a lone
// surrogate that UTF-8-encodes onto the replacement-char id. An
// over-cap or lone-surrogate id reads as absent — dev faces fall
// back to the session user, review faces walk invalid_args.
function identityArg(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  const t = v.trim();
  return t.length > max || hasLoneSurrogate(t) ? "" : t;
}

export function buildCockpitBackendsBatch9(env: Env): UiBackends {
  const db = env.DB;

  async function applicant(userId: string) {
    return db
      .prepare(
        `SELECT u.id AS user_id, u.role AS role, u.suspended AS suspended,
                COUNT(m.workspace_id) AS workspaces
           FROM users u
           LEFT JOIN memberships m ON m.user_id = u.id
          WHERE u.id = ?
          GROUP BY u.id, u.role, u.suspended`,
      )
      .bind(userId)
      .first<{
        user_id: string;
        role: string;
        suspended: number;
        workspaces: number;
      }>();
  }

  async function latestApplication(applicantId: string, devId: string) {
    return db
      .prepare(
        `SELECT event, payload, created_at FROM admin_events
          WHERE actor_id = ? AND target_user_id = ?
            AND event LIKE 'developer_application_%'
          ORDER BY created_at DESC, rowid DESC LIMIT 1`,
      )
      .bind(applicantId, devId)
      .first<{ event: string; payload: string; created_at: number }>();
  }
  async function switchOn(applicantId: string, devId: string) {
    const latest = await db
      .prepare(
        `SELECT event, created_at FROM admin_events
          WHERE actor_id = ? AND target_user_id = ?
            AND event IN ('developer_switch_opened', 'developer_switch_closed')
          ORDER BY created_at DESC, rowid DESC LIMIT 1`,
      )
      .bind(applicantId, devId)
      .first<{ event: string; created_at: number }>();
    return latest?.event === "developer_switch_opened";
  }
  function grantedScopes(payload: string | undefined): string[] {
    try {
      const parsed = JSON.parse(payload ?? "{}") as { scopes?: unknown };
      return Array.isArray(parsed.scopes)
        ? parsed.scopes.filter(
            (x): x is string => typeof x === "string" && ALLOWED_SCOPES.has(x),
          )
        : [];
    } catch { return []; }
  }

  return {
    "developer-ecosystem": {
      apply: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const devId = identityArg(args[0], 80) || session.userId;
        const capabilityOk = args[1] === true;
        const complianceOk = args[2] === true;
        const scopes = Array.isArray(args[3])
          ? [...new Set(args[3].filter((s): s is string => typeof s === "string"))]
          : [];
        const forbidden = scopes.filter((s) => FORBIDDEN_SCOPES.has(s));
        if (forbidden.length > 0) {
          return {
            dev_id: devId,
            status: "rejected",
            reason: "FORBIDDEN_SCOPE",
            forbidden,
            switch: "off_default",
            scope: "session_user",
          };
        }
        const unknown = scopes.filter((s) => !ALLOWED_SCOPES.has(s));
        if (scopes.length === 0 || unknown.length > 0) {
          return {
            dev_id: devId,
            status: "rejected",
            reason: "CAPABILITY_GATE",
            unknown_scopes: unknown,
            allowed_scopes: [...ALLOWED_SCOPES],
            switch: "off_default",
            scope: "session_user",
          };
        }
        if (!capabilityOk || !complianceOk) {
          return {
            dev_id: devId,
            status: "rejected",
            reason: !capabilityOk ? "CAPABILITY_GATE" : "COMPLIANCE_GATE",
            capability_ok: capabilityOk,
            compliance_ok: complianceOk,
            switch: "off_default",
            scope: "session_user",
          };
        }
        const me = await applicant(session.userId);
        if (!me || me.suspended) throw new Error("identity_unresolved");
        const applicationId = crypto.randomUUID();
        await db
          .prepare(
            `INSERT INTO admin_events
               (id, actor_id, target_user_id, workspace_id, event, payload, created_at)
             VALUES (?, ?, ?, '', 'developer_application_pending', ?, ?)`,
          )
          .bind(
            applicationId,
            session.userId,
            devId,
            JSON.stringify({ dev_id: devId, scopes: [...scopes].sort(), ladder: 0 }),
            Date.now(),
          )
          .run();
        return {
          dev_id: devId,
          status: "pending",
          application_id: applicationId,
          scopes: [...scopes].sort(),
          ladder: 0,
          size_threshold: null,
          switch: "off_default",
          next: "platform_review",
          interface_only: true,
          workspaces: me.workspaces,
          scope: "session_user",
        };
      },
      call_interface: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const devId = identityArg(args[0], 80) || session.userId;
        const scope = typeof args[1] === "string" ? args[1] : "";
        if (FORBIDDEN_SCOPES.has(scope)) {
          return {
            dev_id: devId,
            scope,
            allowed: false,
            reason: "FORBIDDEN_SCOPE",
            switch: "off_default",
          };
        }
        if (!ALLOWED_SCOPES.has(scope)) {
          return {
            dev_id: devId,
            scope,
            allowed: false,
            reason: "CAPABILITY_GATE",
            allowed_scopes: [...ALLOWED_SCOPES],
            switch: "off_default",
          };
        }
        const latest = await latestApplication(session.userId, devId);
        const status = latest
          ? latest.event.replace("developer_application_", "")
          : "none";
        const on = status === "approved" && (await switchOn(session.userId, devId));
        const granted = grantedScopes(latest?.payload);
        const allowed = on && granted.includes(scope);
        return {
          dev_id: devId,
          scope,
          allowed,
          reason: allowed
            ? "OK"
            : status === "suspended"
              ? "SUSPENDED"
              : status === "approved"
                ? on ? "SCOPE_NOT_GRANTED" : "SWITCH_OFF"
                : "NOT_APPROVED",
          application_status: status,
          switch: on ? "on" : "off_default",
          granted_scopes: granted,
          interface_only: true,
          scope_note: "session_user",
        };
      },
      applications: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const admin = session.role === "admin";
        const stmt = db.prepare(
            admin
              ? `SELECT id, actor_id, target_user_id, event, payload, created_at
                   FROM admin_events
                  WHERE (event LIKE 'developer_application_%' OR event LIKE 'developer_switch_%')
                  ORDER BY created_at DESC, rowid DESC LIMIT 200`
              : `SELECT id, actor_id, target_user_id, event, payload, created_at
                   FROM admin_events
                  WHERE actor_id = ? AND (event LIKE 'developer_application_%' OR event LIKE 'developer_switch_%')
                  ORDER BY created_at DESC, rowid DESC LIMIT 200`,
          );
        const { results } = await (admin ? stmt : stmt.bind(session.userId)).all<{
            id: string; actor_id: string; target_user_id: string;
            event: string; payload: string; created_at: number;
          }>();
        const seen = new Set<string>();
        const switchState = new Map<string, string>();
        for (const r of results) {
          if (!r.event.startsWith("developer_switch_")) continue;
          const key = `${r.actor_id}\0${r.target_user_id}`;
          if (!switchState.has(key))
            switchState.set(key, r.event === "developer_switch_opened" ? "on" : "off_default");
        }
        const applications = [];
        for (const r of results) {
          if (!r.event.startsWith("developer_application_")) continue;
          const key = `${r.actor_id}\0${r.target_user_id}`;
          if (seen.has(key)) continue;
          seen.add(key);
          let payload: { scopes?: unknown; requested_scopes?: unknown; granted_scopes?: unknown; application_id?: unknown } = {};
          try { payload = JSON.parse(r.payload); } catch { payload = {}; }
          applications.push({
            application_id:
              typeof payload.application_id === "string" ? payload.application_id : r.id,
            applicant_id: r.actor_id,
            dev_id: r.target_user_id,
            status: r.event.replace("developer_application_", ""),
            scopes: Array.isArray(payload.scopes)
              ? payload.scopes.filter((x): x is string => typeof x === "string" && ALLOWED_SCOPES.has(x))
              : [],
            requested_scopes: Array.isArray(payload.requested_scopes)
              ? payload.requested_scopes.filter((x): x is string => typeof x === "string" && ALLOWED_SCOPES.has(x))
              : Array.isArray(payload.scopes)
                ? payload.scopes.filter((x): x is string => typeof x === "string" && ALLOWED_SCOPES.has(x))
                : [],
            granted_scopes:
              r.event === "developer_application_approved"
                ? grantedScopes(r.payload)
                : [],
            switch_state:
              r.event === "developer_application_approved"
                ? switchState.get(key) ?? "off_default"
                : "off_default",
            created_at: r.created_at,
          });
          if (applications.length >= 50) break;
        }
        return {
          ok: true, applications, switch: "off_default",
          scope: admin ? "admin_panel" : "session_user", price: null,
        };
      },
      review: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role !== "admin") {
          return { ok: false, reason: "admin_only", price: null };
        }
        const applicationId = identityArg(args[0], 120);
        const decision = typeof args[1] === "string" ? args[1] : "";
        if (!applicationId || !["approve", "reject", "suspend"].includes(decision)) {
          return { ok: false, reason: "invalid_args", price: null };
        }
        const origin = await db
          .prepare(
            `SELECT id, actor_id, target_user_id, event, payload, created_at
               FROM admin_events WHERE id = ?`,
          )
          .bind(applicationId)
          .first<{
            id: string; actor_id: string; target_user_id: string;
            event: string; payload: string; created_at: number;
          }>();
        if (!origin || !origin.event.startsWith("developer_application_")) {
          return { ok: false, reason: "not_found", price: null };
        }
        const applicantId = origin.actor_id;
        const devId = origin.target_user_id;
        if (applicantId === session.userId) {
          return { ok: false, reason: "self_review_denied", price: null };
        }
        const latest = await latestApplication(applicantId, devId);
        const status = latest
          ? latest.event.replace("developer_application_", "")
          : "none";
        const allowedFrom: Record<string, string> = {
          approve: "pending", reject: "pending", suspend: "approved",
        };
        if (status !== allowedFrom[decision]) {
          return { ok: false, reason: "invalid_transition", status, price: null };
        }
        let requested: string[] = [];
        try {
          const parsed = JSON.parse(origin.payload) as { scopes?: unknown; requested_scopes?: unknown };
          const raw = Array.isArray(parsed.requested_scopes) ? parsed.requested_scopes : parsed.scopes;
          if (Array.isArray(raw)) {
            requested = [...new Set(raw.filter(
              (x): x is string => typeof x === "string" && ALLOWED_SCOPES.has(x),
            ))].sort();
          }
        } catch { requested = []; }
        // Explicit grant on approve: subset of requested only.
        let granted: string[] = [];
        if (decision === "approve") {
          if (Array.isArray(args[2])) {
            const want = [...new Set(args[2].filter((x): x is string => typeof x === "string"))];
            const forbidden = want.filter((x) => FORBIDDEN_SCOPES.has(x));
            if (forbidden.length > 0) {
              return { ok: false, reason: "FORBIDDEN_SCOPE", forbidden, price: null };
            }
            if (want.length === 0) {
              return { ok: false, reason: "empty_grant", price: null };
            }
            const beyond = want.filter((x) => !requested.includes(x));
            if (beyond.length > 0) {
              return { ok: false, reason: "grant_beyond_requested", beyond, requested_scopes: requested, price: null };
            }
            granted = want.sort();
          } else {
            granted = requested;
          }
          if (granted.length === 0) {
            return { ok: false, reason: "empty_grant", price: null };
          }
        }
        const scopes = decision === "approve" ? granted : requested;
        const nextStatus =
          decision === "approve" ? "approved" : decision === "reject" ? "rejected" : "suspended";
        const eventId = crypto.randomUUID();
        await db
          .prepare(
            `INSERT INTO admin_events
               (id, actor_id, target_user_id, workspace_id, event, payload, created_at)
             VALUES (?, ?, ?, '', ?, ?, ?)`,
          )
          .bind(
            eventId, applicantId, devId,
            `developer_application_${nextStatus}`,
            JSON.stringify({
              dev_id: devId, scopes, requested_scopes: requested,
              granted_scopes: granted, application_id: applicationId,
              reviewer_id: session.userId, decision,
            }),
            Date.now(),
          )
          .run();
        return {
          ok: true, application_id: applicationId, dev_id: devId,
          status: nextStatus, event_id: eventId,
          requested_scopes: requested, granted_scopes: granted,
          switch: "off_default", interface_only: true, price: null,
        };
      },
      set_switch: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role !== "admin") {
          return { ok: false, reason: "admin_only", price: null };
        }
        const applicationId = identityArg(args[0], 120);
        const action = typeof args[1] === "string" ? args[1] : "";
        if (!applicationId || !["open", "close"].includes(action)) {
          return { ok: false, reason: "invalid_args", price: null };
        }
        const origin = await db
          .prepare(
            `SELECT id, actor_id, target_user_id, event, payload, created_at
               FROM admin_events WHERE id = ?`,
          )
          .bind(applicationId)
          .first<{
            id: string; actor_id: string; target_user_id: string;
            event: string; payload: string; created_at: number;
          }>();
        if (!origin || !origin.event.startsWith("developer_application_")) {
          return { ok: false, reason: "not_found", price: null };
        }
        const applicantId = origin.actor_id;
        const devId = origin.target_user_id;
        if (applicantId === session.userId) {
          return { ok: false, reason: "self_switch_denied", price: null };
        }
        const latest = await latestApplication(applicantId, devId);
        const status = latest
          ? latest.event.replace("developer_application_", "")
          : "none";
        if (status !== "approved") {
          return { ok: false, reason: "not_approved", status, price: null };
        }
        const on = await switchOn(applicantId, devId);
        if (action === "open" && on) {
          return { ok: false, reason: "already_on", price: null };
        }
        if (action === "close" && !on) {
          return { ok: false, reason: "already_off", price: null };
        }
        const eventId = crypto.randomUUID();
        await db
          .prepare(
            `INSERT INTO admin_events
               (id, actor_id, target_user_id, workspace_id, event, payload, created_at)
             VALUES (?, ?, ?, '', ?, ?, ?)`,
          )
          .bind(
            eventId, applicantId, devId,
            action === "open" ? "developer_switch_opened" : "developer_switch_closed",
            JSON.stringify({
              dev_id: devId, application_id: applicationId,
              reviewer_id: session.userId, action,
            }),
            Date.now(),
          )
          .run();
        return {
          ok: true, application_id: applicationId, dev_id: devId,
          status, event_id: eventId,
          switch: action === "open" ? "on" : "off_default",
          interface_only: true, price: null,
        };
      },
    },
  };
}
