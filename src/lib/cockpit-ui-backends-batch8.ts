// Cockpit UI production backends, batch UI注入七 (batch8) — erp +
// data-sale, chosen after the parallel UI注入六 line took
// guanshi/junshi/matrix-social (14/20 -> 17/20) to avoid collision.
// All read-only, scoped to the session user's workspaces via
// memberships; no entry content or event payload leaves here.
// ERP work orders are real: create/assign/advance/approve/reject
// append insert-only admin_events ledger rows (erp_order_*), state
// is the latest row per order; approve/reject admin-only and
// self-approve denied, reserved matters never auto.
// Data-sale catalogue is a metadata readback by source; sellable
// stays honestly false (pricing null / not uploaded, reserved).
import type { Env } from "../env";
import type { CockpitSession } from "./cockpit-gate-core";
import type { UiBackends } from "./cockpit-ui-api-core";
import { buildTaskCenter, TASK_CENTER_FEATURE, type TaskOrder } from "./task-center-core";
import { membershipCanUseMany } from "./cockpit-ui-backends-batch10";
import { hasLoneSurrogate } from "../text/chunk";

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
    const nowMs = Date.now();
    const { results } = await db
      .prepare(
        // validity: current: valid_until filter. Join/future window
        // (batch5/6/7/11/base shape, batch8 was the remaining hole):
        // COUNT(*) over the memberships JOIN doubled entries on
        // duplicate membership rows, future entries counted and
        // poisoned MAX(created_at), a text valid_until compares
        // greater than any integer in SQLite so polluted rows never
        // expired, and 50 polluted source groups ate the LIMIT
        // window hiding real families from the JS rebuild below.
        `SELECT COALESCE(e.source, 'unlabelled') AS source,
                COUNT(DISTINCT e.id) AS entries,
                MAX(e.created_at) AS latest_at
           FROM entries e
           JOIN memberships m ON m.workspace_id = e.workspace_id
          WHERE m.user_id = ?
            AND e.created_at > 0 AND e.created_at <= ?
            AND (e.valid_until IS NULL
                 OR (typeof(e.valid_until) IN ('integer', 'real')
                     AND e.valid_until > ?))
          GROUP BY source
          ORDER BY entries DESC
          LIMIT 500`,
      )
      .bind(userId, nowMs + 60_000, nowMs)
      .all<Record<string, unknown>>();
    // Stored catalogue rows rebuilt to producer shape (entries.source
    // label, COUNT, MAX(created_at) ms): a polluted source label
    // shipped raw before (unbounded / lone surrogate, which UTF-8
    // encoding rewrites to U+FFFD and collides with the replacement
    // label), a future latest_at faked freshness, and a malformed
    // count poisoned total_entries. Unverifiable rows are skipped,
    // never stripped into a colliding family; totals below only
    // ever sum the rebuilt rows. sellable=0 unchanged.
    const now = Date.now();
    const seen = new Set<string>();
    const families: { source: string; entries: number; latest_at: number | null }[] = [];
    for (const r of results ?? []) {
      const source = typeof r?.source === "string" &&
        r.source.length > 0 && r.source.length <= 256 &&
        r.source.trim() === r.source &&
        !/[\u0000-\u001f\u007f]/.test(r.source) &&
        !hasLoneSurrogate(r.source) ? r.source : null;
      if (!source || seen.has(source)) continue;
      if (typeof r.entries !== "number" || !Number.isSafeInteger(r.entries) ||
        r.entries < 0) continue;
      seen.add(source);
      families.push({
        source,
        entries: Math.min(r.entries, 1_000_000_000),
        latest_at: typeof r.latest_at === "number" &&
          Number.isFinite(r.latest_at) && r.latest_at > 0 &&
          r.latest_at <= now + 60_000 ? Math.floor(r.latest_at) : null,
      });
    }
    return families
      .sort((a, b) => b.entries - a.entries || a.source.localeCompare(b.source))
      .slice(0, 50);
  }

  type ErpRow = { id: string; actor_id: string; event: string; payload: string; created_at: number };
  const ERP_NEXT: Record<string, { event: string; from: string[] }> = {
    assign: { event: "erp_order_assigned", from: ["erp_order_created", "erp_order_assigned"] },
    advance: { event: "erp_order_advanced", from: ["erp_order_assigned", "erp_order_advanced"] },
    approve: { event: "erp_order_approved", from: ["erp_order_advanced"] },
    reject: { event: "erp_order_rejected", from: ["erp_order_assigned", "erp_order_advanced"] },
  };
  // Stored-face rebuild (producer shape only): a polluted ledger row
  // (old writer / hand-edited DB) must never impersonate order state.
  // Future/unknown-event rows previously topped ORDER BY created_at
  // DESC LIMIT 1 (a future "approved" row froze the order), payload
  // "null" crashed prev.creator, and title/creator/assignee were
  // echoed unbounded with lone surrogates (UTF-8 rewrites to U+FFFD).
  const ERP_EVENTS = new Set([
    "erp_order_created", "erp_order_assigned", "erp_order_advanced",
    "erp_order_approved", "erp_order_rejected",
  ]);
  const ERP_EVENT_SQL =
    "('erp_order_created','erp_order_assigned','erp_order_advanced'," +
    "'erp_order_approved','erp_order_rejected')";
  const ORDER_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{2,79}$/;
  function cleanStored(v: unknown, max: number): string | null {
    if (typeof v !== "string" || v.length > max || hasLoneSurrogate(v)) return null;
    return v;
  }
  // Identity fields (creator/assignee) are compared against the
  // session userId for visibility and advance rights, so they are
  // never truncated: the old slice(120) assigned the order to the
  // 120-char prefix person, and the stored cap of 120 vs the
  // session identity bound of 256 made a long-id creator's own
  // order vanish from every read face. Producer bound is the
  // session bound (<=256, no whitespace/control/lone surrogate);
  // overlong reads as unverifiable, never as a prefix identity.
  function cleanIdentity(v: unknown, allowEmpty = false): string | null {
    if (typeof v !== "string" || v.length > 256 ||
      v.trim() !== v || /[\s\u0000-\u001f\u007f]/.test(v) ||
      hasLoneSurrogate(v)) return null;
    if (!v && !allowEmpty) return null;
    return v;
  }
  function storedAt(v: unknown, now: number): number | null {
    return typeof v === "number" && Number.isFinite(v) && v > 0 && v <= now + 60_000
      ? Math.floor(v) : null;
  }
  type ErpPayload = {
    order_id: string; title: string; creator: string;
    assignee: string; scheduled_at: number | null;
  };
  function storedErpPayload(raw: unknown, now: number): ErpPayload | null {
    if (typeof raw !== "string" || raw.length > 16_384) return null;
    let p: unknown;
    try { p = JSON.parse(raw); } catch { return null; }
    if (!p || typeof p !== "object" || Array.isArray(p)) return null;
    const o = p as Record<string, unknown>;
    const orderId = cleanStored(o.order_id, 80);
    const title = cleanStored(o.title, 120);
    const creator = cleanIdentity(o.creator);
    const assignee = cleanIdentity(o.assignee, true);
    if (!orderId || !ORDER_ID_RE.test(orderId) || !title ||
      title.trim() !== title || !creator || assignee === null)
      return null;
    const sched = o.scheduled_at;
    return {
      order_id: orderId, title, creator, assignee,
      scheduled_at: typeof sched === "number" && Number.isFinite(sched) &&
        sched > 0 && sched <= now + 366 * 86_400_000 ? Math.floor(sched) : null,
    };
  }
  async function erpLatest(orderId: string):
    Promise<{ row: ErpRow; payload: ErpPayload } | null> {
    const now = Date.now();
    const { results } = await db.prepare(
      `SELECT id, actor_id, event, payload, created_at FROM admin_events
        WHERE event IN ${ERP_EVENT_SQL}
          AND json_valid(payload) AND length(payload) <= 16384
          AND created_at > 0 AND created_at <= ?
          AND json_extract(payload, '$.order_id') = ?
        ORDER BY created_at DESC, rowid DESC LIMIT 200`,
    ).bind(now + 60_000, orderId).all<ErpRow>();
    for (const row of results ?? []) {
      if (!ERP_EVENTS.has(row?.event) || storedAt(row?.created_at, now) === null) continue;
      const payload = storedErpPayload(row.payload, now);
      if (payload && payload.order_id === orderId) return { row, payload };
    }
    return null;
  }
  async function erpAppend(session: CockpitSession, event: string, payload: Record<string, unknown>) {
    const eventId = crypto.randomUUID();
    await db.prepare(
      `INSERT INTO admin_events
         (id, actor_id, target_user_id, workspace_id, event, payload, created_at)
       VALUES (?, ?, ?, '', ?, ?, ?)`,
    ).bind(eventId, session.userId, String(payload.assignee ?? ""), event,
      JSON.stringify(payload), Date.now()).run();
    return eventId;
  }
  function erpTransition(action: string) {
    return async (...args: unknown[]) => {
      const { session } = ctxOf(args);
      const orderId = typeof args[0] === "string" ? args[0].trim() : "";
      if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,79}$/.test(orderId))
        return { ok: false, reason: "工单号不合规" };
      const latest = await erpLatest(orderId);
      if (!latest) return { ok: false, reason: "工单不存在" };
      const prev = latest.payload;
      const creator = prev.creator;
      const assigneePrev = prev.assignee;
      const visible = session.role === "admin" || creator === session.userId || assigneePrev === session.userId;
      if (!visible) return { ok: false, reason: "工单不存在" };
      const spec = ERP_NEXT[action];
      if (!spec.from.includes(latest.row.event))
        return { ok: false, reason: "当前状态不能这样流转" };
      let assignee = assigneePrev;
      if (action === "assign") {
        const rawAssignee = typeof args[1] === "string" ? args[1].trim() : "";
        // Identity is never truncated to a prefix person (see
        // cleanIdentity): overlong/whitespace/lone reads as unnamed.
        assignee = cleanIdentity(rawAssignee) ?? "";
        if (!assignee) return { ok: false, reason: "指派须具名接单人" };
        if (session.role !== "admin" && creator !== session.userId)
          return { ok: false, reason: "只有建单人或管理员能指派" };
      }
      if (action === "advance" && session.role !== "admin" &&
          creator !== session.userId && assigneePrev !== session.userId)
        return { ok: false, reason: "只有建单人、接单人或管理员能推进" };
      if ((action === "approve" || action === "reject") && session.role !== "admin")
        return { ok: false, reason: "批准驳回须管理员" };
      if (action === "approve" && creator === session.userId)
        return { ok: false, reason: "自批禁止" };
      const eventId = await erpAppend(session, spec.event,
        { order_id: orderId, title: prev.title, creator, assignee });
      return { ok: true, state: spec.event, order_id: orderId, event_id: eventId, price: null };
    };
  }

  return {
    erp: {
      create: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const title = typeof args[0] === "string" ? args[0].trim() : "";
        if (!title || title.length > 120 || hasLoneSurrogate(title))
          return { ok: false, reason: "工单标题须1到120字" };
        const orderId = "erp-" + crypto.randomUUID().slice(0, 8);
        const eventId = await erpAppend(session, "erp_order_created",
          { order_id: orderId, title, creator: session.userId, assignee: "" });
        return { ok: true, state: "erp_order_created", order_id: orderId, event_id: eventId, price: null };
      },
      assign: erpTransition("assign"),
      advance: erpTransition("advance"),
      approve: erpTransition("approve"),
      reject: erpTransition("reject"),
      // AI创作中心·任务中心: scheduled/running/awaiting-decision in
      // one face, read from the ERP ledger latest-row-per-order plus
      // notification unread (entry_events + ack ledger) — same single
      // sources, no parallel store. Membership switch task_center
      // decides (admin superset direct); switch off = counts only.
      task_center: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const limit = clampLimit(args[0], 50, 200);
        const { results } = await db.prepare(
          `SELECT event, payload, created_at FROM (
             SELECT *, ROW_NUMBER() OVER (
               PARTITION BY json_extract(payload, '$.order_id')
               ORDER BY created_at DESC, rowid DESC) AS rn
               FROM admin_events
              WHERE event IN ${ERP_EVENT_SQL} AND json_valid(payload)
                AND length(payload) <= 16384
                AND created_at > 0 AND created_at <= ?
                AND (? = 'admin'
                     OR json_extract(payload, '$.creator') = ?
                     OR json_extract(payload, '$.assignee') = ?)
           ) WHERE rn = 1 ORDER BY created_at DESC LIMIT ?`,
        ).bind(Date.now() + 60_000, session.role, session.userId, session.userId, limit)
         .all<{ event: string; payload: string; created_at: number }>();
        const orders: TaskOrder[] = [];
        const seenOrders = new Set<string>();
        const nowMs = Date.now();
        for (const r of results ?? []) {
          const updatedAt = storedAt(r?.created_at, nowMs);
          const p = ERP_EVENTS.has(r?.event) && updatedAt !== null
            ? storedErpPayload(r.payload, nowMs) : null;
          if (!p || seenOrders.has(p.order_id)) continue;
          seenOrders.add(p.order_id);
          orders.push({
            order_id: p.order_id, title: p.title,
            creator: p.creator, assignee: p.assignee,
            state: r.event, updated_at: updatedAt as number,
            scheduled_at: p.scheduled_at,
          });
        }
        // Same join/future shape: duplicate membership rows doubled
        // the unread count, future events counted as unread, and
        // one malformed ack payload made json_extract throw and
        // took the whole task_center face down (batch5 ack guard).
        const unreadRow = await db.prepare(
          `SELECT COUNT(DISTINCT ev.id) AS n FROM entry_events ev
             JOIN entries e ON e.id = ev.entry_id
             JOIN memberships m ON m.workspace_id = e.workspace_id
            WHERE m.user_id = ? AND ev.actor_id != ?
              AND ev.created_at > 0 AND ev.created_at <= ?
              AND NOT EXISTS (SELECT 1 FROM admin_events ack
                               WHERE ack.actor_id = ?
                                 AND ack.event = 'notification_ack'
                                 AND json_valid(ack.payload)
                                 AND length(ack.payload) <= 16384
                                 AND json_extract(ack.payload, '$.ack_event_id') = ev.id)`,
        ).bind(session.userId, session.userId, Date.now() + 60_000, session.userId)
         .first<{ n: number }>();
        const verdict = session.role === "admin"
          ? { allowed: true }
          : (await membershipCanUseMany(env, session, [TASK_CENTER_FEATURE]))[TASK_CENTER_FEATURE];
        // Unread is a count, never materialized: Array.from({length:n})
        // allocated one object per unread row, so a huge inbox (or a
        // polluted count) turned one face read into an unbounded
        // allocation. Report the bounded count directly.
        const unread = typeof unreadRow?.n === "number" &&
          Number.isSafeInteger(unreadRow.n) && unreadRow.n > 0
          ? Math.min(unreadRow.n, 1_000_000_000) : 0;
        return {
          ...buildTaskCenter({
            orders,
            notifications: [],
            switchAllowed: verdict?.allowed === true,
            now: Date.now(),
          }),
          unread_notifications: unread,
          scope: "session_workspaces",
        };
      },
      // Bus blueprint erp organ (gw.erp.overview): read-only overview
      // over the same ERP ledger latest-row-per-order, internal direct
      // via cockpit call; visibility scoped (admin all, else creator
      // or assignee), corrupt rows skipped never faked, price null.
      overview: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const limit = clampLimit(args[0], 50, 200);
        const { results } = await db.prepare(
          `SELECT event, payload, created_at FROM (
             SELECT *, ROW_NUMBER() OVER (
               PARTITION BY json_extract(payload, '$.order_id')
               ORDER BY created_at DESC, rowid DESC) AS rn
               FROM admin_events
              WHERE event IN ${ERP_EVENT_SQL} AND json_valid(payload)
                AND length(payload) <= 16384
                AND created_at > 0 AND created_at <= ?
                AND (? = 'admin'
                     OR json_extract(payload, '$.creator') = ?
                     OR json_extract(payload, '$.assignee') = ?)
           ) WHERE rn = 1 ORDER BY created_at DESC LIMIT ?`,
        ).bind(Date.now() + 60_000, session.role, session.userId, session.userId, limit)
         .all<{ event: string; payload: string; created_at: number }>();
        const orders: Record<string, unknown>[] = [];
        const counts: Record<string, number> = {};
        const seenOrders = new Set<string>();
        const nowMs = Date.now();
        for (const r of results ?? []) {
          const updatedAt = storedAt(r?.created_at, nowMs);
          const pl = ERP_EVENTS.has(r?.event) && updatedAt !== null
            ? storedErpPayload(r.payload, nowMs) : null;
          if (!pl || seenOrders.has(pl.order_id)) continue;
          seenOrders.add(pl.order_id);
          orders.push({
            order_id: pl.order_id, title: pl.title,
            creator: pl.creator, assignee: pl.assignee,
            state: r.event, updated_at: updatedAt,
          });
          counts[r.event] = (counts[r.event] ?? 0) + 1;
        }
        return {
          ok: true, orders, counts, total: orders.length, limit,
          scope: session.role === "admin" ? "admin_panel" : "session_workspaces",
          price: null,
        };
      },
      audit_log: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const limit = clampLimit(args[0], 50, 200);
        const { results } = await db.prepare(
          `SELECT id, actor_id, event, created_at, payload,
                  json_extract(payload, '$.order_id') AS entry_id
             FROM admin_events
            WHERE event IN ${ERP_EVENT_SQL}
              AND json_valid(payload) AND length(payload) <= 16384
              AND created_at > 0 AND created_at <= ?
              AND (? = 'admin' OR actor_id = ?
                   OR json_extract(payload, '$.creator') = ?
                   OR json_extract(payload, '$.assignee') = ?)
            ORDER BY created_at DESC, rowid DESC
            LIMIT ?`,
        ).bind(Date.now() + 60_000, session.role, session.userId, session.userId, session.userId, limit)
         .all<{ id: string; actor_id: string; event: string; created_at: number; payload: string; entry_id: string }>();
        const nowMs = Date.now();
        const seenEvents = new Set<string>();
        const events = (results ?? []).flatMap((r) => {
          const id = cleanStored(r?.id, 128);
          const actorId = cleanStored(r?.actor_id, 128);
          const entryId = cleanStored(r?.entry_id, 80);
          const createdAt = storedAt(r?.created_at, nowMs);
          const payload = storedErpPayload(r?.payload, nowMs);
          if (!id || !actorId || !entryId || !ORDER_ID_RE.test(entryId) ||
              !payload || payload.order_id !== entryId ||
              !ERP_EVENTS.has(r?.event) || createdAt === null || seenEvents.has(id))
            return [];
          seenEvents.add(id);
          return [{ id, actor_id: actorId, event: r.event, created_at: createdAt, entry_id: entryId }];
        });
        return {
          events,
          limit,
          tiers: ["manual", "semi_auto", "full_auto"],
          reserved_never_auto: true,
          self_approve_denied: true,
          write_actions: "connected_ledger",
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
