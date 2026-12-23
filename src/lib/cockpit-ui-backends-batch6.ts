// Cockpit UI production backends, batch UI注入五续 (batch6) — next
// columns after batch 五 (12/20): backup + collab-chat. (The original
// UI注入五 assignment found batch5 already landed in parallel at
// 12/20, so this line took the next two unconnected columns instead
// of duplicating.) All read-only, scoped to the session user's
// workspaces via memberships; no entry content or event payload
// leaves here. Backup readback verifies D1 metadata only — the R2
// cold package is not bound into the UI, so r2_package_verified
// stays honestly false; keep2 deletion remains reserved (503).
// Collab poll/status are metadata faces; posting stays 503 until
// the realtime layer lands (production still 2-min polling).
import type { Env } from "../env";
import type { CockpitSession } from "./cockpit-gate-core";
import type { UiBackends } from "./cockpit-ui-api-core";
import { buildPresenceSignals, PRESENCE_SEATS, type PresenceEventRow } from "./presence-core";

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

export function buildCockpitBackendsBatch6(env: Env): UiBackends {
  const db = env.DB;
  return {
    // Backup readback face: per-workspace entry/version metadata from
    // real D1 rows. This proves the source data is readable for a
    // backup; it does not claim the R2 cold package was verified.
    backup: {
      verify_readback: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const { results } = await db
          .prepare(
            `SELECT m.workspace_id AS workspace_id,
                    COUNT(DISTINCT e.id) AS entries,
                    COUNT(DISTINCT v.id) AS versions,
                    MAX(e.created_at) AS latest_at
               FROM memberships m
               LEFT JOIN entries e ON e.workspace_id = m.workspace_id
               LEFT JOIN entry_versions v ON v.workspace_id = m.workspace_id
              WHERE m.user_id = ?
              GROUP BY m.workspace_id
              ORDER BY m.workspace_id`,
          )
          .bind(session.userId)
          .all<{
            workspace_id: string;
            entries: number;
            versions: number;
            latest_at: number | null;
          }>();
        return {
          readback_ok: true,
          workspaces: results,
          total_entries: results.reduce((s, r) => s + r.entries, 0),
          total_versions: results.reduce((s, r) => s + r.versions, 0),
          r2_package_verified: false,
          r2_reason: "no_r2_binding_in_ui",
          keep_latest: 2,
          deletion: "reserved_helmsman_approval",
          scope: "session_workspaces",
        };
      },
    },
    // Collab face: presence light + metadata poll over entry_events
    // in the session's workspaces. Payload/content never selected.
    "collab-chat": {
      // Presence true-signal face: latest entry_events metadata per
      // team seat inside the session's workspaces -> presence-core
      // signals for the dual avatars. Payload/content never selected;
      // stale seats emit no signal (avatar stays pending, no fake).
      presence: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const ids = PRESENCE_SEATS.map((s) => s.user_id);
        const { results } = await db
          .prepare(
            `SELECT ev.actor_id AS actor_id, ev.event AS event,
                    MAX(ev.created_at) AS created_at
               FROM entry_events ev
               JOIN entries e ON e.id = ev.entry_id
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ? AND ev.actor_id IN (?, ?)
              GROUP BY ev.actor_id, ev.event
              ORDER BY created_at DESC
              LIMIT 20`,
          )
          .bind(session.userId, ids[0], ids[1])
          .all<PresenceEventRow>();
        return { ...buildPresenceSignals(results), scope: "session_workspaces" };
      },
      status_light: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const row = await db
          .prepare(
            `SELECT COUNT(DISTINCT m2.user_id) AS members,
                    COUNT(DISTINCT m.workspace_id) AS workspaces,
                    MAX(ev.created_at) AS latest_at
               FROM memberships m
               JOIN memberships m2 ON m2.workspace_id = m.workspace_id
               LEFT JOIN entries e ON e.workspace_id = m.workspace_id
               LEFT JOIN entry_events ev ON ev.entry_id = e.id
              WHERE m.user_id = ?`,
          )
          .bind(session.userId)
          .first<{
            members: number;
            workspaces: number;
            latest_at: number | null;
          }>();
        const latest = row?.latest_at ?? null;
        const ageMs = latest === null ? null : Date.now() - latest;
        return {
          light:
            ageMs === null ? "grey" : ageMs < 86_400_000 ? "green" : "yellow",
          members: row?.members ?? 0,
          workspaces: row?.workspaces ?? 0,
          latest_at: latest,
          realtime: false,
          poll_interval: "2min_ledger",
          scope: "session_workspaces",
        };
      },
      poll: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const since =
          typeof args[0] === "number" && Number.isFinite(args[0])
            ? Math.floor(args[0])
            : 0;
        const limit = clampLimit(args[1], 50, 200);
        const { results } = await db
          .prepare(
            `SELECT ev.id AS id, ev.entry_id AS entry_id,
                    ev.actor_id AS actor_id, ev.event AS event,
                    ev.created_at AS created_at
               FROM entry_events ev
               JOIN entries e ON e.id = ev.entry_id
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ? AND ev.created_at > ?
              ORDER BY ev.created_at ASC
              LIMIT ?`,
          )
          .bind(session.userId, since, limit)
          .all<{
            id: string;
            entry_id: string;
            actor_id: string;
            event: string;
            created_at: number;
          }>();
        return {
          events: results,
          cursor:
            results.length > 0
              ? results[results.length - 1].created_at
              : since,
          limit,
          scope: "session_workspaces",
        };
      },
    },
  };
}
