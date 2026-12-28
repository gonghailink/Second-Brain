// Cockpit UI production backends, batch UI注入五续 (batch6) — next
// columns after batch 五 (12/20): backup + collab-chat. (The original
// UI注入五 assignment found batch5 already landed in parallel at
// 12/20, so this line took the next two unconnected columns instead
// of duplicating.) All read-only, scoped to the session user's
// workspaces via memberships; no entry content or event payload
// leaves here. Backup readback verifies D1 metadata only — the R2
// cold package is not bound into the UI, so r2_package_verified
// stays honestly false; keep2 deletion remains reserved (503).
// Collab write face is real: create_channel/join/post append
// insert-only admin_events ledger rows (collab_*), poll reads back
// messages only for channels the session created or joined.
// Production is still 2-min polling, never claimed realtime.
import type { Env } from "../env";
import type { CockpitSession } from "./cockpit-gate-core";
import type { UiBackends } from "./cockpit-ui-api-core";
import { buildPresenceSignals, PRESENCE_SEATS, type PresenceEventRow } from "./presence-core";
import { hasLoneSurrogate, sliceWholeChars, stripLoneSurrogates } from "../text/chunk";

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


const CLOCK_SKEW_MS = 60_000;

// Stored rows (old writes / hand-edited DB) are rebuilt to producer
// shape before leaving: bad identity rows skip whole (never strip
// into a colliding id), counts clamp finite, future/NaN times
// never fake fresh activity or a poll cursor.
function storedId(v: unknown, max = 128): string | null {
  return typeof v === "string" && v && v.trim() === v && v.length <= max && !hasLoneSurrogate(v) ? v : null;
}
function storedCount(v: unknown): number {
  // Producer counts come from COUNT(DISTINCT ...): a polluted
  // aggregate beyond any real row count (1e308) reads 0, never
  // echoes into totals (batch5/7口径).
  return typeof v === "number" && Number.isFinite(v) && v > 0 && v <= 1e12
    ? Math.floor(v)
    : 0;
}
function storedAt(v: unknown, now: number): number | null {
  return typeof v === "number" && Number.isFinite(v) && v > 0 && v <= now + CLOCK_SKEW_MS ? v : null;
}

export function buildCockpitBackendsBatch6(env: Env): UiBackends {
  const db = env.DB;

  async function collabAppend(
    session: CockpitSession,
    event: string,
    payload: Record<string, unknown>,
  ) {
    const eventId = crypto.randomUUID();
    await db
      .prepare(
        `INSERT INTO admin_events
           (id, actor_id, target_user_id, workspace_id, event, payload, created_at)
         VALUES (?, ?, '', '', ?, ?, ?)`,
      )
      .bind(eventId, session.userId, event, JSON.stringify(payload), Date.now())
      .run();
    return eventId;
  }
  async function collabChannelExists(channelId: string): Promise<boolean> {
    const row = await db
      .prepare(
        // Window in SQL: a future-planted channel row must not make
        // the channel exist (or grant membership) today; payload
        // length guard keeps json_extract off oversize rows.
        `SELECT id FROM admin_events
          WHERE event = 'collab_channel_created'
            AND created_at > 0 AND created_at <= ?
            AND length(payload) BETWEEN 1 AND 16384
            AND json_valid(payload) = 1
            AND json_extract(payload, '$.channel_id') = ?
          LIMIT 1`,
      )
      .bind(Date.now() + CLOCK_SKEW_MS, channelId)
      .first<{ id: string }>();
    return row !== null && row !== undefined;
  }
  async function collabIsMember(
    userId: string,
    channelId: string,
  ): Promise<boolean> {
    const row = await db
      .prepare(
        `SELECT id FROM admin_events
          WHERE event IN ('collab_channel_created', 'collab_channel_joined')
            AND actor_id = ?
            AND created_at > 0 AND created_at <= ?
            AND length(payload) BETWEEN 1 AND 16384
            AND json_valid(payload) = 1
            AND json_extract(payload, '$.channel_id') = ?
          LIMIT 1`,
      )
      .bind(userId, Date.now() + CLOCK_SKEW_MS, channelId)
      .first<{ id: string }>();
    return row !== null && row !== undefined;
  }
  const CHANNEL_ID = /^ch-[A-Za-z0-9_-]{4,60}$/;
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
                 AND e.created_at > 0 AND e.created_at <= ?
               LEFT JOIN entry_versions v ON v.workspace_id = m.workspace_id
                 AND v.created_at > 0 AND v.created_at <= ?
              WHERE m.user_id = ?
              GROUP BY m.workspace_id
              ORDER BY m.workspace_id`,
          )
          .bind(Date.now() + CLOCK_SKEW_MS, Date.now() + CLOCK_SKEW_MS, session.userId)
          .all<{
            workspace_id: string;
            entries: number;
            versions: number;
            latest_at: number | null;
          }>();
        const now = Date.now();
        const seenWs = new Set<string>();
        const workspaces = (results ?? []).flatMap((r) => {
          const workspace_id = storedId(r?.workspace_id);
          if (!workspace_id || seenWs.has(workspace_id)) return [];
          seenWs.add(workspace_id);
          return [{
            workspace_id,
            entries: storedCount(r.entries),
            versions: storedCount(r.versions),
            latest_at: storedAt(r.latest_at, now),
          }];
        });
        return {
          readback_ok: true,
          workspaces,
          total_entries: workspaces.reduce((s, r) => s + r.entries, 0),
          total_versions: workspaces.reduce((s, r) => s + r.versions, 0),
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
                AND ev.created_at > 0 AND ev.created_at <= ?
              GROUP BY ev.actor_id, ev.event
              ORDER BY created_at DESC
              LIMIT 20`,
          )
          .bind(session.userId, ids[0], ids[1], Date.now() + CLOCK_SKEW_MS)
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
                 AND ev.created_at > 0 AND ev.created_at <= ?
              WHERE m.user_id = ?`,
          )
          .bind(Date.now() + CLOCK_SKEW_MS, session.userId)
          .first<{
            members: number;
            workspaces: number;
            latest_at: number | null;
          }>();
        const latest = storedAt(row?.latest_at, Date.now());
        const ageMs = latest === null ? null : Date.now() - latest;
        return {
          light:
            ageMs === null ? "grey" : ageMs < 86_400_000 ? "green" : "yellow",
          members: storedCount(row?.members),
          workspaces: storedCount(row?.workspaces),
          latest_at: latest,
          realtime: false,
          poll_interval: "2min_ledger",
          scope: "session_workspaces",
        };
      },
      poll: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        // A future/huge cursor would poison polling forever (every
        // later message sits below it); clamp into [0, now+skew].
        const sinceRaw =
          typeof args[0] === "number" && Number.isFinite(args[0])
            ? Math.floor(args[0])
            : 0;
        const since = Math.min(
          Math.max(sinceRaw, 0),
          Date.now() + CLOCK_SKEW_MS,
        );
        const limit = clampLimit(args[1], 50, 200);
        const { results } = await db
          .prepare(
            `SELECT DISTINCT ev.id AS id, ev.entry_id AS entry_id,
                    ev.actor_id AS actor_id, ev.event AS event,
                    ev.created_at AS created_at
               FROM entry_events ev
               JOIN entries e ON e.id = ev.entry_id
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ? AND ev.created_at > ?
                AND ev.created_at <= ?
              ORDER BY ev.created_at ASC
              LIMIT ?`,
          )
          .bind(session.userId, since, Date.now() + CLOCK_SKEW_MS, limit)
          .all<{
            id: string;
            entry_id: string;
            actor_id: string;
            event: string;
            created_at: number;
          }>();
        const msg = await db
          .prepare(
            `SELECT id, actor_id, payload, created_at FROM admin_events
              WHERE event = 'collab_message_posted'
                AND created_at > ? AND created_at <= ?
                AND length(payload) BETWEEN 1 AND 16384
                AND json_valid(payload) = 1
                AND json_extract(payload, '$.channel_id') IN (
                  SELECT json_extract(payload, '$.channel_id')
                    FROM admin_events
                   WHERE event IN ('collab_channel_created', 'collab_channel_joined')
                     AND actor_id = ?
                     AND created_at > 0 AND created_at <= ?
                     AND length(payload) BETWEEN 1 AND 16384
                     AND json_valid(payload) = 1)
              ORDER BY created_at ASC, rowid ASC
              LIMIT ?`,
          )
          .bind(since, Date.now() + CLOCK_SKEW_MS, session.userId, Date.now() + CLOCK_SKEW_MS, limit)
          .all<{
            id: string;
            actor_id: string;
            payload: string;
            created_at: number;
          }>();
        const now = Date.now();
        const seenEv = new Set<string>();
        const events = (results ?? []).flatMap((r) => {
          const id = storedId(r?.id);
          const entry_id = storedId(r?.entry_id);
          const actor_id = storedId(r?.actor_id);
          const event = storedId(r?.event, 64);
          const created_at = storedAt(r?.created_at, now);
          if (!id || !entry_id || !actor_id || !event || created_at === null || seenEv.has(id)) return [];
          seenEv.add(id);
          return [{ id, entry_id, actor_id, event, created_at }];
        });
        const seenMsg = new Set<string>();
        const messages = (msg.results ?? []).flatMap((r) => {
          const id = storedId(r?.id);
          const author_id = storedId(r?.actor_id);
          const created_at = storedAt(r?.created_at, now);
          if (!id || !author_id || created_at === null || seenMsg.has(id)) return [];
          if (typeof r.payload !== "string" || r.payload.length > 16_384) return [];
          try {
            const d = JSON.parse(r.payload) as {
              channel_id?: unknown;
              body?: unknown;
            };
            if (typeof d.channel_id !== "string" || !CHANNEL_ID.test(d.channel_id)) return [];
            if (typeof d.body !== "string") return [];
            const body = sliceWholeChars(stripLoneSurrogates(d.body), 2000);
            if (!body.trim()) return [];
            seenMsg.add(id);
            return [{ id, channel_id: d.channel_id, author_id, body, created_at }];
          } catch {
            return [];
          }
        });
        return {
          events,
          messages,
          cursor: events.length > 0 ? Math.max(...events.map((e) => e.created_at)) : since,
          limit,
          realtime: false,
          poll_interval: "2min_ledger",
          scope: "session_workspaces",
        };
      },
      create_channel: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const name = typeof args[0] === "string" ? args[0].trim() : "";
        if (!name || name.length > 80 || hasLoneSurrogate(name))
          return { ok: false, reason: "频道名须1到80字" };
        const channelId = "ch-" + crypto.randomUUID().slice(0, 12);
        const eventId = await collabAppend(session, "collab_channel_created", {
          channel_id: channelId,
          name,
          creator: session.userId,
        });
        return {
          ok: true,
          channel_id: channelId,
          name,
          event_id: eventId,
          realtime: false,
          price: null,
        };
      },
      join: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const channelId = typeof args[0] === "string" ? args[0].trim() : "";
        if (!CHANNEL_ID.test(channelId) || !(await collabChannelExists(channelId)))
          return { ok: false, reason: "频道不存在" };
        if (await collabIsMember(session.userId, channelId))
          return { ok: true, channel_id: channelId, already_member: true, price: null };
        const eventId = await collabAppend(session, "collab_channel_joined", {
          channel_id: channelId,
        });
        return { ok: true, channel_id: channelId, event_id: eventId, price: null };
      },
      post: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const channelId = typeof args[0] === "string" ? args[0].trim() : "";
        const body = typeof args[1] === "string" ? args[1].trim() : "";
        if (!CHANNEL_ID.test(channelId))
          return { ok: false, reason: "频道不存在" };
        if (!body || body.length > 2000 || hasLoneSurrogate(body))
          return { ok: false, reason: "消息须1到2000字" };
        if (!(await collabIsMember(session.userId, channelId)))
          return { ok: false, reason: "先加入频道才能发帖" };
        const eventId = await collabAppend(session, "collab_message_posted", {
          channel_id: channelId,
          body,
        });
        return {
          ok: true,
          channel_id: channelId,
          event_id: eventId,
          realtime: false,
          poll_interval: "2min_ledger",
          price: null,
        };
      },
    },
  };
}
