// Cockpit UI production backends, batch UI注入七 (batch8) — erp +
// data-sale, chosen after the parallel UI注入六 line took
// guanshi/junshi/matrix-social (14/20 -> 17/20) to avoid collision.
// All read-only, scoped to the session user's workspaces via
// memberships; no entry content or event payload leaves here.
// ERP write actions (create/assign/advance/approve/reject) stay 503
// until the work-order store lands; only the audit face is injected.
// Data-sale catalogue is a metadata readback by source; sellable
// stays honestly false (pricing null / not uploaded, reserved).
import type { Env } from "../env";
import type { CockpitSession } from "./cockpit-gate-core";
import type { UiBackends } from "./cockpit-ui-api-core";

type Ctx = { session: CockpitSession };

function ctxOf(args: unknown[]): Ctx {
  const last = args[args.length - 1] as Ctx | undefined;
  if (!last?.session?.userId) throw new Error("no_session");
  return last;
}

function clampLimit(v: unknown, def: number, max: number): number {
  const n = typeof v === "number" && Number.isFinite(v) ? Math.floor(v) : def;
  return Math.min(Math.max(n, 1), max);
}

export function buildCockpitBackendsBatch8(env: Env): UiBackends {
  const db = env.DB;

  async function catalogue(userId: string) {
    const { results } = await db
      .prepare(
        `SELECT COALESCE(e.source, 'unlabelled') AS source,
                COUNT(*) AS entries,
                MAX(e.created_at) AS latest_at
           FROM entries e
           JOIN memberships m ON m.workspace_id = e.workspace_id
          WHERE m.user_id = ?
            AND (e.valid_until IS NULL OR e.valid_until > ?)
          GROUP BY source
          ORDER BY entries DESC
          LIMIT 50`,
      )
      .bind(userId, Date.now())
      .all<{ source: string; entries: number; latest_at: number | null }>();
    return results;
  }

  return {
    erp: {
      audit_log: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const limit = clampLimit(args[0], 50, 200);
        const { results } = await db
          .prepare(
            `SELECT ev.id AS id, ev.entry_id AS entry_id,
                    ev.actor_id AS actor_id, ev.event AS event,
                    ev.created_at AS created_at
               FROM entry_events ev
               JOIN entries e ON e.id = ev.entry_id
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ?
              ORDER BY ev.created_at DESC
              LIMIT ?`,
          )
          .bind(session.userId, limit)
          .all<{
            id: string;
            entry_id: string;
            actor_id: string;
            event: string;
            created_at: number;
          }>();
        return {
          events: results,
          limit,
          tiers: ["manual", "semi_auto", "full_auto"],
          reserved_never_auto: true,
          self_approve_denied: true,
          write_actions: "not_connected_503",
          scope: "session_workspaces",
        };
      },
    },
    "data-sale": {
      catalogue: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const rows = await catalogue(session.userId);
        return {
          families: rows,
          total_entries: rows.reduce((s, r) => s + r.entries, 0),
          sellable: 0,
          pricing: null,
          scope: "session_workspaces",
        };
      },
      sellable_gate: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const rows = await catalogue(session.userId);
        return {
          sellable: false,
          sellable_count: 0,
          families: rows.length,
          blockers: ["PRICING_NULL", "NOT_UPLOADED"],
          pricing: null,
          transactions: 0,
          scope: "session_workspaces",
        };
      },
      attribution: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const rows = await catalogue(session.userId);
        return {
          attribution: rows.map((r) => ({
            source: r.source,
            entries: r.entries,
            latest_at: r.latest_at,
          })),
          licence_note: "attribution_travels_with_product",
          scope: "session_workspaces",
        };
      },
    },
  };
}
