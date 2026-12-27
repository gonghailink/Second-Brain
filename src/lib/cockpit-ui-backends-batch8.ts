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
import { hasLoneSurrogate, sliceWholeChars } from "../text/chunk";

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
        // validity: current: valid_until filter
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

  type ErpRow = { id: string; actor_id: string; event: string; payload: string; created_at: number };
  const ERP_NEXT: Record<string, { event: string; from: string[] }> = {
    assign: { event: "erp_order_assigned", from: ["erp_order_created", "erp_order_assigned"] },
    advance: { event: "erp_order_advanced", from: ["erp_order_assigned", "erp_order_advanced"] },
    approve: { event: "erp_order_approved", from: ["erp_order_advanced"] },
    reject: { event: "erp_order_rejected", from: ["erp_order_assigned", "erp_order_advanced"] },
  };
  async function erpLatest(orderId: string): Promise<ErpRow | null> {
    return db.prepare(
      `SELECT id, actor_id, event, payload, created_at FROM admin_events
        WHERE event LIKE 'erp_order_%'
          AND json_extract(payload, '$.order_id') = ?
        ORDER BY created_at DESC, rowid DESC LIMIT 1`,
    ).bind(orderId).first<ErpRow>();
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
      let prev: Record<string, unknown> = {};
      try { prev = JSON.parse(latest.payload); } catch { return { ok: false, reason: "工单账本损坏，已拦截" }; }
      const creator = String(prev.creator ?? "");
      const assigneePrev = String(prev.assignee ?? "");
      const visible = session.role === "admin" || creator === session.userId || assigneePrev === session.userId;
      if (!visible) return { ok: false, reason: "工单不存在" };
      const spec = ERP_NEXT[action];
      if (!spec.from.includes(latest.event))
        return { ok: false, reason: "当前状态不能这样流转" };
      let assignee = assigneePrev;
      if (action === "assign") {
        const rawAssignee = typeof args[1] === "string" ? args[1].trim() : "";
        assignee = hasLoneSurrogate(rawAssignee) ? "" : sliceWholeChars(rawAssignee, 120);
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
        { order_id: orderId, title: prev.title ?? "", creator, assignee });
      return { ok: true, state: spec.event, order_id: orderId, event_id: eventId, price: null };
    };
  }

  return {
    erp: {
      create: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const title = typeof args[0] === "string" ? args[0].trim() : "";
        if (!title || title.length > 120)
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
              WHERE event LIKE 'erp_order_%' AND json_valid(payload)
                AND (? = 'admin'
                     OR json_extract(payload, '$.creator') = ?
                     OR json_extract(payload, '$.assignee') = ?)
           ) WHERE rn = 1 ORDER BY created_at DESC LIMIT ?`,
        ).bind(session.role, session.userId, session.userId, limit)
         .all<{ event: string; payload: string; created_at: number }>();
        const orders: TaskOrder[] = [];
        for (const r of results ?? []) {
          try {
            const p = JSON.parse(r.payload) as Record<string, unknown>;
            orders.push({
              order_id: String(p.order_id ?? ""), title: String(p.title ?? ""),
              creator: String(p.creator ?? ""), assignee: String(p.assignee ?? ""),
              state: r.event, updated_at: r.created_at,
              scheduled_at: typeof p.scheduled_at === "number" ? p.scheduled_at : null,
            });
          } catch { /* corrupt ledger row skipped, never faked */ }
        }
        const unreadRow = await db.prepare(
          `SELECT COUNT(*) AS n FROM entry_events ev
             JOIN entries e ON e.id = ev.entry_id
             JOIN memberships m ON m.workspace_id = e.workspace_id
            WHERE m.user_id = ? AND ev.actor_id != ?
              AND NOT EXISTS (SELECT 1 FROM admin_events ack
                               WHERE ack.actor_id = ?
                                 AND ack.event = 'notification_ack'
                                 AND json_extract(ack.payload, '$.ack_event_id') = ev.id)`,
        ).bind(session.userId, session.userId, session.userId)
         .first<{ n: number }>();
        const verdict = session.role === "admin"
          ? { allowed: true }
          : (await membershipCanUseMany(env, session, [TASK_CENTER_FEATURE]))[TASK_CENTER_FEATURE];
        return {
          ...buildTaskCenter({
            orders,
            notifications: Array.from({ length: unreadRow?.n ?? 0 },
              (_, i) => ({ id: `unread-${i}`, event: "unread", created_at: 0, read: false })),
            switchAllowed: verdict?.allowed === true,
            now: Date.now(),
          }),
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
              WHERE event LIKE 'erp_order_%' AND json_valid(payload)
                AND (? = 'admin'
                     OR json_extract(payload, '$.creator') = ?
                     OR json_extract(payload, '$.assignee') = ?)
           ) WHERE rn = 1 ORDER BY created_at DESC LIMIT ?`,
        ).bind(session.role, session.userId, session.userId, limit)
         .all<{ event: string; payload: string; created_at: number }>();
        const orders: Record<string, unknown>[] = [];
        const counts: Record<string, number> = {};
        for (const r of results ?? []) {
          try {
            const pl = JSON.parse(r.payload) as Record<string, unknown>;
            const orderId = String(pl.order_id ?? "");
            if (!orderId) continue;
            orders.push({
              order_id: orderId, title: String(pl.title ?? ""),
              creator: String(pl.creator ?? ""), assignee: String(pl.assignee ?? ""),
              state: r.event, updated_at: r.created_at,
            });
            counts[r.event] = (counts[r.event] ?? 0) + 1;
          } catch { /* corrupt ledger row skipped, never faked */ }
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
          `SELECT id, actor_id, event, created_at,
                  json_extract(payload, '$.order_id') AS entry_id
             FROM admin_events
            WHERE event LIKE 'erp_order_%'
              AND (? = 'admin' OR actor_id = ?
                   OR json_extract(payload, '$.creator') = ?
                   OR json_extract(payload, '$.assignee') = ?)
            ORDER BY created_at DESC, rowid DESC
            LIMIT ?`,
        ).bind(session.role, session.userId, session.userId, session.userId, limit)
         .all<{ id: string; actor_id: string; event: string; created_at: number; entry_id: string }>();
        return {
          events: results,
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
