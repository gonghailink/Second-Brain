// Cockpit UI backends batch11 — superset method-gap fill (2026-12-23).
// superset_check exposed 40 whitelist methods with no injected backend
// (39/79). This batch injects every one honestly:
//  - audit_log faces read real entry_events metadata scoped to the
//    session's workspaces (payload/content never selected; admin same
//    path, never others' raw data).
//  - collab/erp/matrix/notification/consent state lives as insert-only
//    admin_events ledger rows (same contract as batch9/10), with
//    state read back before transitions; no new tables, no D1 schema
//    change, price stays null.
//  - auth register/login/logout are route-owned faces: injected here
//    as explicit refusals pointing at the public auth face, never
//    fake success. Matrix-social stays switch-gated (A案: OFF_RESERVED
//    全关含管理员，开关面优先于管理员直通；待指挥官裁定落字).
import type { Env } from "../env";
import type { CockpitSession } from "./cockpit-gate-core";
import { UI_COLUMNS, type UiBackends } from "./cockpit-ui-api-core";
import { membershipCanUseMany, reservedOffGate } from "./cockpit-ui-backends-batch10";
import { decideMatrixGroupCreate } from "./matrix-group-create-gate-core";
import { resolveTierConfig } from "./membership-tier-config-store";
import { hasLoneSurrogate, sliceWholeChars, stripLoneSurrogates } from "../text/chunk";

type Ctx = { session: CockpitSession };
function ctxOf(args: unknown[]): Ctx {
  const last = args[args.length - 1] as Ctx | undefined;
  if (!last?.session?.userId) throw new Error("no_session");
  return last;
}
function str(v: unknown, max = 80): string {
  // A lone surrogate in the source (JSON "\ud800" escape) must never
  // reach a ledger row: UTF-8 encoding silently rewrites it to U+FFFD.
  // The cap cut is whole-char so an astral character straddling the
  // boundary is dropped intact instead of split into a lone half.
  if (typeof v !== "string" || hasLoneSurrogate(v)) return "";
  return sliceWholeChars(v.trim(), max);
}
// Identity args are never truncated: str() caps by slicing, so an
// overlong channel/group/order/user/workspace id used to be cut to
// its prefix and then pass ID_RE / membership / self checks as a
// different object (prefix collision — the admin_action target
// face already refuses this shape). Overlong or lone-surrogate
// identity reads as absent and the caller refuses; names and free
// text keep the slicing str() above.
function idStr(v: unknown, max: number): string {
  if (typeof v !== "string" || hasLoneSurrogate(v)) return "";
  const t = v.trim();
  return t.length <= max ? t : "";
}
function clamp(v: unknown, def: number, max: number): number {
  const n = typeof v === "number" && Number.isFinite(v) ? Math.floor(v) : def;
  return Math.min(Math.max(n, 1), max);
}
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{2,79}$/;

// Stored-row face: rows written by older versions or hand-edited in
// the DB must never reach the cockpit raw — a lone-surrogate id
// collides with the U+FFFD id after UTF-8 encoding, a future
// created_at tops every timeline forever, an unbounded payload is
// parsed whole. Rebuild each row to producer shape; a row that
// cannot be verified is skipped, never stripped into a collision.
function cleanStored(v: unknown, max: number): string | null {
  return typeof v === "string" && v.length > 0 && v.length <= max &&
    !hasLoneSurrogate(v) ? v : null;
}
function storedTime(v: unknown, now: number): number | null {
  return typeof v === "number" && Number.isFinite(v) && v > 0 &&
    v <= now + 60_000 ? v : null;
}
function storedCount(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) && v > 0
    ? Math.min(Math.floor(v), 1_000_000_000) : 0;
}

export function buildCockpitBackendsBatch11(env: Env): UiBackends {
  const db = env.DB;

  async function ledger(
    session: CockpitSession,
    event: string,
    payload: Record<string, unknown>,
    targetUserId = "",
  ): Promise<string> {
    const id = crypto.randomUUID();
    await db
      .prepare(
        `INSERT INTO admin_events
           (id, actor_id, target_user_id, workspace_id, event, payload, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(id, session.userId, targetUserId, "", event, JSON.stringify(payload), Date.now())
      .run();
    return id;
  }

  // Latest ledger event of a family for one object id, read back from
  // admin_events payload (bounded scan, newest first).
  async function latestLedger(
    eventPrefix: string,
    key: string,
    value: string,
  ): Promise<{ event: string; payload: Record<string, unknown> } | null> {
    const { results } = await db
      .prepare(
        // SQL time window too: JS skipping future rows is not
        // enough — 200 future polluted rows would eat the LIMIT
        // window and hide the true latest ledger state entirely.
        `SELECT event, payload, created_at FROM admin_events
          WHERE event LIKE ? AND created_at > 0 AND created_at <= ?
          ORDER BY created_at DESC, rowid DESC LIMIT 200`,
      )
      .bind(`${eventPrefix}%`, Date.now() + 60_000)
      .all<{ event: string; payload: string; created_at: number }>();
    const now = Date.now();
    for (const r of results ?? []) {
      const event = cleanStored(r?.event, 80);
      if (!event || !event.startsWith(eventPrefix)) continue;
      // A future-dated polluted row must not freeze the order state
      // as "latest" forever; unverifiable time skips the row.
      if (storedTime(r?.created_at, now) === null) continue;
      if (typeof r?.payload !== "string" || r.payload.length > 16_384) continue;
      try {
        const p = JSON.parse(r.payload) as unknown;
        if (p && typeof p === "object" && !Array.isArray(p) &&
          (p as Record<string, unknown>)[key] === value) {
          return { event, payload: p as Record<string, unknown> };
        }
      } catch { /* skip bad payload */ }
    }
    return null;
  }

  const auditLog = (column: string) => async (...args: unknown[]) => {
    const { session } = ctxOf(args);
    const limit = clamp(args[0], 50, 200);
    const { results } = await db
      .prepare(
        // DISTINCT + SQL time window: duplicate membership rows
        // must not multiply events or eat the LIMIT window, and
        // future rows must not hide real audit history (batch5/6
        // join-future-window口径).
        `SELECT DISTINCT ev.id AS id, ev.entry_id AS entry_id,
                ev.actor_id AS actor_id, ev.event AS event,
                ev.created_at AS created_at
           FROM entry_events ev
           JOIN entries e ON e.id = ev.entry_id
           JOIN memberships m ON m.workspace_id = e.workspace_id
          WHERE m.user_id = ? AND ev.created_at > 0 AND ev.created_at <= ?
          ORDER BY ev.created_at DESC
          LIMIT ?`,
      )
      .bind(session.userId, Date.now() + 60_000, limit)
      .all<Record<string, unknown>>();
    const now = Date.now();
    const seen = new Set<string>();
    const events: Record<string, unknown>[] = [];
    for (const r of results ?? []) {
      const id = cleanStored(r?.id, 128);
      const entryId = cleanStored(r?.entry_id, 128);
      const actorId = cleanStored(r?.actor_id, 128);
      const event = cleanStored(r?.event, 80);
      const createdAt = storedTime(r?.created_at, now);
      if (!id || !entryId || !actorId || !event || createdAt === null) continue;
      if (seen.has(id)) continue;
      seen.add(id);
      events.push({
        id, entry_id: entryId, actor_id: actorId, event,
        created_at: createdAt,
      });
    }
    return {
      column,
      events,
      limit,
      payload_included: false,
      scope: "session_workspaces",
      price: null,
    };
  };

  async function readOwnEntry(...args: unknown[]) {
    const { session } = ctxOf(args);
    const id = idStr(args[0], 120);
    if (!id) return { ok: false, reason: "invalid_id", price: null };
    const row = await db
      .prepare(
        // validity: any: direct id fetch, caller sees the row as stored
        `SELECT e.id AS id, e.content AS content, e.source AS source,
                e.workspace_id AS workspace_id, e.created_at AS created_at
           FROM entries e
           JOIN memberships m ON m.workspace_id = e.workspace_id
          WHERE m.user_id = ? AND e.id = ?`,
      )
      .bind(session.userId, id)
      .first<Record<string, unknown>>();
    if (!row) return { ok: false, reason: "not_found_in_scope", price: null };
    const storedId = cleanStored(row.id, 128);
    if (!storedId) return { ok: false, reason: "not_found_in_scope", price: null };
    const stored = stripLoneSurrogates(
      typeof row.content === "string" ? row.content : "",
    );
    return {
      ok: true,
      id: storedId,
      content: sliceWholeChars(stored, 4000),
      truncated: stored.length > 4000,
      source: cleanStored(row.source, 80),
      workspace_id: cleanStored(row.workspace_id, 128),
      created_at: storedTime(row.created_at, Date.now()),
      scope: "session_workspaces",
      price: null,
    };
  }

  const collabWrite = (event: string, needText: boolean) =>
    async (...args: unknown[]) => {
      const { session } = ctxOf(args);
      const channelId = idStr(args[0], 80);
      if (!ID_RE.test(channelId)) {
        return { ok: false, reason: "invalid_channel_id", price: null };
      }
      const text = str(args[1], 500);
      if (needText && !text) return { ok: false, reason: "empty_text", price: null };
      const eventId = await ledger(session, event, {
        channel_id: channelId,
        ...(needText ? { text } : {}),
        realtime: false,
        price: null,
      });
      return { ok: true, channel_id: channelId, event_id: eventId, realtime: false, price: null };
    };

  // Tier gate (掌舵人 2026-12-23): free single-chat only,
  // medium 1 group, advanced 10 groups, counts from the
  // admin-persisted tier config (改群数不发版). Writes need a
  // tier whose quota is above zero; create_group additionally
  // counts already-created groups in the ledger against the
  // quota. Corrupt config fails closed, no invented quota.
  async function matrixTierGate(session: CockpitSession) {
    // A案：开关面优先于管理员配额直通，OFF_RESERVED 时写面全拒。
    if (reservedOffGate("matrix_social")) {
      return {
        refusal: {
          ok: false, reason: "off_reserved", feature: "matrix_social",
          price: null,
        },
        config: null, entitlements: {} as Record<string, boolean>,
      };
    }
    const { config } = await resolveTierConfig(env.DB);
    if (!config) {
      return { refusal: { ok: false, reason: "tier_config_invalid", price: null }, config: null, entitlements: {} as Record<string, boolean> };
    }
    const v = await membershipCanUseMany(env, session, [
      "matrix_social", "iot_connect", "data_interface",
    ]);
    const entitlements = {
      matrix_social: v["matrix_social"]?.allowed === true,
      iot_connect: v["iot_connect"]?.allowed === true,
      data_interface: v["data_interface"]?.allowed === true,
    };
    const probe = decideMatrixGroupCreate({
      role: session.role, entitlements, groups_used: 0, config,
    });
    if (probe.quota <= 0) {
      return {
        refusal: {
          ok: false, reason: "needs_entitlement", feature: "matrix_social",
          tier: probe.tier, group_quota: probe.quota, price: null,
        },
        config, entitlements,
      };
    }
    return { refusal: null, config, entitlements };
  }
  async function matrixGate(session: CockpitSession) {
    return (await matrixTierGate(session)).refusal;
  }
  const matrixWrite = (event: string, needTarget: boolean, needText: boolean) =>
    async (...args: unknown[]) => {
      const { session } = ctxOf(args);
      const gate = await matrixGate(session);
      if (gate) return gate;
      const groupId = idStr(args[0], 80);
      if (!ID_RE.test(groupId)) return { ok: false, reason: "invalid_group_id", price: null };
      const target = idStr(args[1], 120);
      if (needTarget && !target) return { ok: false, reason: "invalid_target", price: null };
      const text = str(args[1], 500);
      if (needText && !text) return { ok: false, reason: "empty_text", price: null };
      const eventId = await ledger(session, event, {
        group_id: groupId,
        ...(needTarget ? { target_user_id: target } : {}),
        ...(needText ? { text } : {}),
        price: null,
      });
      return { ok: true, group_id: groupId, event_id: eventId, price: null };
    };

  const erpTransition = (event: string, adminOnly: boolean) =>
    async (...args: unknown[]) => {
      const { session } = ctxOf(args);
      if (adminOnly && session.role !== "admin") {
        return { ok: false, reason: "admin_only", price: null };
      }
      const orderId = idStr(args[0], 80);
      if (!ID_RE.test(orderId)) return { ok: false, reason: "invalid_order_id", price: null };
      const latest = await latestLedger("erp_order_", "order_id", orderId);
      if (!latest) return { ok: false, reason: "order_not_found", price: null };
      if (["erp_order_approved", "erp_order_rejected"].includes(latest.event)) {
        return { ok: false, reason: "order_terminal", state: latest.event, price: null };
      }
      const eventId = await ledger(session, event, {
        order_id: orderId,
        assignee: str(args[1], 120) || undefined,
        price: null,
      });
      return { ok: true, order_id: orderId, state: event, event_id: eventId, price: null };
    };

  return {
    audit: {
      verify_chain: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const limit = clamp(args[0], 200, 500);
        const { results } = await db
          .prepare(
            `SELECT DISTINCT ev.id AS id, ev.created_at AS created_at
               FROM entry_events ev
               JOIN entries e ON e.id = ev.entry_id
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ? AND ev.created_at > 0 AND ev.created_at <= ?
              ORDER BY ev.created_at DESC
              LIMIT ?`,
          )
          .bind(session.userId, Date.now() + 60_000, limit)
          .all<{ id: string; created_at: number }>();
        const now = Date.now();
        const valid = (results ?? []).flatMap((r) => {
          const id = cleanStored(r?.id, 128);
          const createdAt = storedTime(r?.created_at, now);
          return id && createdAt !== null ? [{ id, created_at: createdAt }] : [];
        });
        const ids = new Set(valid.map((r) => r.id));
        const monotonic = valid.every(
          (r, i: number) => i === 0 || valid[i - 1].created_at >= r.created_at,
        );
        return {
          ok: ids.size === valid.length && monotonic,
          checked: valid.length,
          duplicate_ids: valid.length - ids.size,
          monotonic_desc: monotonic,
          hash_chain: false,
          hash_reason: "no_hash_column_in_entry_events",
          scope: "session_workspaces",
          price: null,
        };
      },
      audit_log: auditLog("audit"),
    },
    auth: {
      register: async (...args: unknown[]) => {
        ctxOf(args);
        return { ok: false, reason: "use_public_auth_face", face: "/cockpit/auth", price: null };
      },
      login: async (...args: unknown[]) => {
        ctxOf(args);
        return { ok: false, reason: "use_public_auth_face", face: "/cockpit/auth", price: null };
      },
      logout: async (...args: unknown[]) => {
        ctxOf(args);
        return { ok: false, reason: "route_owned_cookie", price: null };
      },
      authorize: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const column = idStr(args[0], 80);
        if (!UI_COLUMNS.includes(column)) {
          return { ok: false, allowed: false, reason: "unknown_column", column, price: null };
        }
        // A案：matrix-social 开关面优先，管理员也不直通。
        if (column === "matrix-social" && reservedOffGate("matrix_social")) {
          return { ok: true, allowed: false, column, reason: "off_reserved", price: null };
        }
        if (session.role === "admin") {
          return { ok: true, allowed: true, column, reason: "admin_superset", price: null };
        }
        if (column === "matrix-social" || column === "data-sale") {
          const feature = column === "matrix-social" ? "matrix_social" : "data_sale";
          const verdict = (await membershipCanUseMany(env, session, [feature]))[feature];
          return {
            ok: true,
            allowed: verdict?.allowed === true,
            column,
            reason: verdict?.allowed ? "advanced_entitlement" : "needs_entitlement",
            price: null,
          };
        }
        return { ok: true, allowed: true, column, reason: "basic_free", price: null };
      },
      audit_log: auditLog("auth"),
    },
    backup: {
      keep2_plan: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const row = await db
          .prepare(
            `SELECT COUNT(DISTINCT m.workspace_id) AS workspaces,
                    COUNT(DISTINCT e.id) AS entries
               FROM memberships m
               LEFT JOIN entries e ON e.workspace_id = m.workspace_id
                 AND e.created_at > 0 AND e.created_at <= ?
              WHERE m.user_id = ?`,
          )
          .bind(Date.now() + 60_000, session.userId)
          .first<{ workspaces: number; entries: number }>();
        return {
          ok: true,
          keep_latest: 2,
          workspaces: storedCount(row?.workspaces),
          entries: storedCount(row?.entries),
          r2_package_verified: false,
          deletable: [],
          deletion: "reserved_helmsman_approval",
          plan: "keep_latest_2_encrypted_packages_delete_older_only_after_approval",
          scope: "session_workspaces",
          price: null,
        };
      },
      audit_log: auditLog("backup"),
    },
    "brain-article": {
      read: readOwnEntry,
      audit_log: auditLog("brain-article"),
    },
    "call-placeholder": { audit_log: auditLog("call-placeholder") },
    "collab-chat": {
      create_channel: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const name = str(args[0], 80);
        if (!name) return { ok: false, reason: "invalid_name", price: null };
        const channelId = `ch-${crypto.randomUUID().slice(0, 13)}`;
        const eventId = await ledger(session, "collab_channel_created", {
          channel_id: channelId, name, realtime: false, price: null,
        });
        return { ok: true, channel_id: channelId, name, event_id: eventId, realtime: false, price: null };
      },
      join: collabWrite("collab_channel_joined", false),
      leave: collabWrite("collab_channel_left", false),
      post: collabWrite("collab_channel_posted", true),
      heartbeat: collabWrite("collab_channel_heartbeat", false),
      audit_log: auditLog("collab-chat"),
    },
    collection: { audit_log: auditLog("collection") },
    erp: {
      create: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const title = str(args[0], 120);
        if (!title) return { ok: false, reason: "invalid_title", price: null };
        const orderId = `erp-${crypto.randomUUID().slice(0, 13)}`;
        const eventId = await ledger(session, "erp_order_created", {
          order_id: orderId, title, mode: "semi_auto", price: null,
        });
        return { ok: true, order_id: orderId, state: "erp_order_created", event_id: eventId, price: null };
      },
      assign: erpTransition("erp_order_assigned", false),
      advance: erpTransition("erp_order_advanced", false),
      approve: erpTransition("erp_order_approved", true),
      reject: erpTransition("erp_order_rejected", true),
    },
    // Bus blueprint admin organ (gw.admin.overview): read-only admin
    // overview/health over the admin_events ledger metadata (payload
    // never selected), internal direct via cockpit call; non-admin
    // refused before any DB read, no counts leaked, price null.
    "admin-superset": {
      overview: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role !== "admin") return { ok: false, reason: "admin_only", price: null };
        const limit = clamp(args[0], 50, 200);
        const { results } = await db
          .prepare(
            // Window in SQL: a future row must not poison
            // MAX(created_at)/counts or eat the family LIMIT.
            `SELECT event, COUNT(*) AS n, MAX(created_at) AS latest_at
               FROM admin_events
              WHERE created_at > 0 AND created_at <= ?
              GROUP BY event
              ORDER BY latest_at DESC
              LIMIT ?`,
          )
          .bind(Date.now() + 60_000, limit)
          .all<{ event: string; n: number; latest_at: number }>();
        const now = Date.now();
        const byEvent = new Map<string, { event: string; n: number; latest_at: number | null }>();
        for (const r of results ?? []) {
          const event = cleanStored(r?.event, 80);
          if (!event) continue;
          const prev = byEvent.get(event);
          const latest = storedTime(r?.latest_at, now);
          byEvent.set(event, {
            event,
            n: Math.min((prev?.n ?? 0) + storedCount(r?.n), 1_000_000_000),
            latest_at: Math.max(prev?.latest_at ?? 0, latest ?? 0) || null,
          });
        }
        const families = [...byEvent.values()];
        return {
          ok: true, families,
          total_events: families.reduce((s, r) => s + r.n, 0),
          limit, scope: "admin_panel", payload_included: false, price: null,
        };
      },
      health: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role !== "admin") return { ok: false, reason: "admin_only", price: null };
        const ping = await db.prepare(`SELECT 1 AS ok`).first<{ ok: number }>();
        const row = await db
          .prepare(
            `SELECT COUNT(*) AS n, MAX(created_at) AS latest_at FROM admin_events
              WHERE created_at > 0 AND created_at <= ?`,
          )
          .bind(Date.now() + 60_000)
          .first<{ n: number; latest_at: number | null }>();
        return {
          ok: ping?.ok === 1, db: ping?.ok === 1 ? "up" : "unknown",
          ledger_events: storedCount(row?.n),
          latest_event_at: storedTime(row?.latest_at, Date.now()),
          scope: "admin_panel", price: null,
        };
      },
    },
    guanshi: { audit_log: auditLog("guanshi") },
    health: { audit_log: auditLog("health") },
    junshi: { audit_log: auditLog("junshi") },
    "matrix-social": {
      create_group: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const { refusal, config, entitlements } = await matrixTierGate(session);
        if (refusal || !config) return refusal;
        const name = str(args[0], 80);
        if (!name) return { ok: false, reason: "invalid_name", price: null };
        const row = await db
          .prepare(
            `SELECT COUNT(*) AS n FROM admin_events
              WHERE actor_id = ? AND event = 'matrix_group_created'
                AND created_at > 0 AND created_at <= ?`,
          )
          .bind(session.userId, Date.now() + 60_000)
          .first<{ n: number }>();
        const decision = decideMatrixGroupCreate({
          role: session.role, entitlements,
          groups_used: storedCount(row?.n), config,
        });
        if (!decision.allowed) {
          return {
            ok: false, reason: decision.reason, tier: decision.tier,
            group_quota: decision.quota, groups_used: decision.groups_used,
            price: null,
          };
        }
        const groupId = `grp-${crypto.randomUUID().slice(0, 13)}`;
        const eventId = await ledger(session, "matrix_group_created", {
          group_id: groupId, name, tier: decision.tier,
          group_quota: decision.quota, price: null,
        });
        return {
          ok: true, group_id: groupId, name, event_id: eventId,
          tier: decision.tier, group_quota: decision.quota,
          groups_used: decision.groups_used + 1, price: null,
        };
      },
      add_member: matrixWrite("matrix_member_added", true, false),
      remove_member: matrixWrite("matrix_member_removed", true, false),
      post: matrixWrite("matrix_group_posted", false, true),
    },
    notification: {
      notify: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const rawTarget = typeof args[0] === "string" ? args[0].trim() : "";
        if (rawTarget && !idStr(args[0], 120)) {
          return { ok: false, reason: "invalid_target", price: null };
        }
        const target = idStr(args[0], 120) || session.userId;
        if (target !== session.userId && session.role !== "admin") {
          return { ok: false, reason: "self_only", price: null };
        }
        const text = str(args[1], 500);
        if (!text) return { ok: false, reason: "empty_text", price: null };
        const eventId = await ledger(
          session, "notification_notify", { text, price: null }, target,
        );
        return { ok: true, target_user_id: target, event_id: eventId, price: null };
      },
      ack: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const ackId = idStr(args[0], 120);
        if (!ackId) return { ok: false, reason: "invalid_id", price: null };
        const eventId = await ledger(session, "notification_ack", {
          ack_event_id: ackId, price: null,
        });
        return { ok: true, ack_event_id: ackId, event_id: eventId, price: null };
      },
      set_pref: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const channel = str(args[0], 40);
        if (!["inbox", "push", "off"].includes(channel)) {
          return { ok: false, reason: "invalid_channel", price: null };
        }
        const eventId = await ledger(session, "notification_pref", {
          channel, price: null,
        });
        return { ok: true, channel, event_id: eventId, price: null };
      },
      audit_log: auditLog("notification"),
    },
    "user-data-sovereignty": {
      put: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const workspaceId = idStr(args[0], 120);
        const content = typeof args[1] === "string" && !hasLoneSurrogate(args[1])
          ? sliceWholeChars(args[1], 8000)
          : "";
        if (!workspaceId || !content.trim()) {
          return { ok: false, reason: "invalid_args", price: null };
        }
        const member = await db
          .prepare(
            `SELECT workspace_id FROM memberships WHERE user_id = ? AND workspace_id = ?`,
          )
          .bind(session.userId, workspaceId)
          .first<{ workspace_id: string }>();
        if (!member) return { ok: false, reason: "not_member", price: null };
        const id = crypto.randomUUID();
        await db
          .prepare(
            // versioning: exempt: creates a brand-new entry row, no prior version to snapshot
            `INSERT INTO entries
               (id, content, tags, source, created_at, vector_ids, workspace_id, actor_id)
             VALUES (?, ?, '[]', 'sovereignty_put', ?, '[]', ?, ?)`,
          )
          .bind(id, content, Date.now(), workspaceId, session.userId)
          .run();
        return { ok: true, id, workspace_id: workspaceId, scope: "own_workspace", price: null };
      },
      read_raw: readOwnEntry,
      set_consent: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const scope = str(args[0], 60);
        if (!["aggregate_opt_in", "own_data_export"].includes(scope)) {
          return { ok: false, reason: "invalid_scope", price: null };
        }
        if (typeof args[1] !== "boolean") {
          return { ok: false, reason: "invalid_consent", price: null };
        }
        const eventId = await ledger(session, "sovereignty_consent", {
          scope, consent: args[1], price: null,
        });
        return { ok: true, scope, consent: args[1], event_id: eventId, price: null };
      },
      aggregate: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const { results } = await db
          .prepare(
            // validity: any: per-source counts include expired rows by design
            // COUNT(DISTINCT e.id): duplicate membership rows
            // must not inflate sovereignty totals; future entries
            // do not count yet.
            `SELECT e.source AS source, COUNT(DISTINCT e.id) AS entries
               FROM entries e
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ? AND e.created_at > 0 AND e.created_at <= ?
              GROUP BY e.source
              ORDER BY entries DESC
              LIMIT 10000`,
          )
          .bind(session.userId, Date.now() + 60_000)
          .all<{ source: string; entries: number }>();
        const bySource = new Map<string, number>();
        for (const r of results ?? []) {
          const source = cleanStored(r?.source, 80);
          if (!source) continue;
          bySource.set(source, Math.min(
            (bySource.get(source) ?? 0) + storedCount(r?.entries), 1_000_000_000,
          ));
        }
        const groups = [...bySource].map(([source, entries]) => ({ source, entries }));
        return {
          ok: true,
          groups,
          total_entries: groups.reduce((s, r) => s + r.entries, 0),
          aggregate_shared: false,
          consent_required: true,
          min_group: 50,
          scope: "session_workspaces",
          price: null,
        };
      },
      audit_log: auditLog("user-data-sovereignty"),
    },
  };
}
