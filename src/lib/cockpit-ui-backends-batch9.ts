// Cockpit UI production backends, batch UI注入八收官 (batch9) —
// developer-ecosystem, the last unconnected column (19/20 -> 20/20;
// parallel UI注入七 already landed erp/data-sale).
// Interface-only ecosystem (ruling 2026-12-18/19): capability +
// compliance gate, no size threshold, vendors never touch gw bus /
// brain body / credentials / user raw data. Applications are recorded
// in the insert-only admin_events ledger scoped to the session user;
// the ecosystem switch stays default-off and platform review is
// required, so call_interface honestly denies until approval exists.
// No entry content or event payload leaves here.
import type { Env } from "../env";
import type { CockpitSession } from "./cockpit-gate-core";
import type { UiBackends } from "./cockpit-ui-api-core";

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

  return {
    "developer-ecosystem": {
      apply: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const devId =
          typeof args[0] === "string" && args[0].trim()
            ? args[0].trim().slice(0, 80)
            : session.userId;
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
        const devId =
          typeof args[0] === "string" && args[0].trim()
            ? args[0].trim().slice(0, 80)
            : session.userId;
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
        const latest = await db
          .prepare(
            `SELECT event, created_at FROM admin_events
              WHERE actor_id = ? AND target_user_id = ?
                AND event IN ('developer_application_pending',
                              'developer_application_approved',
                              'developer_application_suspended')
              ORDER BY created_at DESC
              LIMIT 1`,
          )
          .bind(session.userId, devId)
          .first<{ event: string; created_at: number }>();
        const status =
          latest?.event === "developer_application_approved"
            ? "approved"
            : latest?.event === "developer_application_suspended"
              ? "suspended"
              : latest
                ? "pending"
                : "none";
        return {
          dev_id: devId,
          scope,
          allowed: false,
          reason:
            status === "suspended"
              ? "SUSPENDED"
              : status === "approved"
                ? "SWITCH_OFF"
                : "NOT_APPROVED",
          application_status: status,
          switch: "off_default",
          interface_only: true,
          scope_note: "session_user",
        };
      },
    },
  };
}
