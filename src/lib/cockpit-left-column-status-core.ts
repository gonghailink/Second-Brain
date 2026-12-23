// Left-column status face (控制室左栏状态面 2026-12-23):
// reference layout kept — left column agent metrics +
// knowledge-graph mini map — background/frame hologram.
// Every number is real, scoped to the session user's
// workspaces (memberships join, same scope as collection
// catalogue): knowledge nodes = entries, links = edges,
// 24h growth, distinct sources, latest activity. Mini
// map = top-degree real entries + their real edges,
// deterministic layout. Empty brain shows honest zeros +
// nebula guide flag, never fake metrics. Session-scoped;
// admin may audit a target. price=null, not deployed.

type LeftColumnDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

const DAY = 86400000;
const MINI_NODES = 12;

export async function planCockpitLeftColumnStatus(
  db: LeftColumnDb,
  session: { userId: string; role: string },
  targetUserId?: string,
  nowMs: number = Date.now(),
) {
  const accountId = targetUserId || session.userId;
  if (session.role !== "admin" && accountId !== session.userId) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null };
  }
  if (!Number.isFinite(nowMs) || nowMs <= 0) {
    return { ok: false as const, reason: "invalid_now", price: null };
  }
  const since = nowMs - DAY;
  const metricRows = (
    await db
      .prepare(
        // validity: any: node/source counts include expired rows by design
        `SELECT COUNT(*) AS nodes,
                SUM(CASE WHEN e.created_at >= ? THEN 1 ELSE 0 END) AS fresh_24h,
                COUNT(DISTINCT e.source) AS sources,
                MAX(e.created_at) AS latest_at
           FROM entries e
           JOIN memberships m ON m.workspace_id = e.workspace_id
          WHERE m.user_id = ?`,
      )
      .bind(since, accountId)
      .all<{ nodes: number; fresh_24h: number | null; sources: number; latest_at: number | null }>()
  ).results ?? [];
  const m = metricRows[0] ?? { nodes: 0, fresh_24h: 0, sources: 0, latest_at: null };
  const edgeRows = (
    await db
      .prepare(
        `SELECT COUNT(*) AS links FROM edges g
           JOIN memberships m ON m.workspace_id = g.workspace_id
          WHERE m.user_id = ?`,
      )
      .bind(accountId)
      .all<{ links: number }>()
  ).results ?? [];
  const links = edgeRows[0]?.links ?? 0;

  const topRows = (
    await db
      .prepare(
        // validity: any: top-degree list, no validity filter by design
        `SELECT e.id AS id, substr(e.content, 1, 60) AS title,
                e.source AS source, e.created_at AS created_at,
                COUNT(g.id) AS degree
           FROM entries e
           JOIN memberships m ON m.workspace_id = e.workspace_id
           LEFT JOIN edges g
             ON (g.source_id = e.id OR g.target_id = e.id) AND g.workspace_id = e.workspace_id
          WHERE m.user_id = ?
          GROUP BY e.id
          ORDER BY degree DESC, e.created_at DESC
          LIMIT ${MINI_NODES}`,
      )
      .bind(accountId)
      .all<{ id: string; title: string; source: string; created_at: number; degree: number }>()
  ).results ?? [];

  const topIds = new Set(topRows.map((r) => r.id));
  const rawEdges = topRows.length > 1
    ? (
        await db
          .prepare(
            `SELECT g.source_id AS from_id, g.target_id AS to_id,
                    g.weight AS weight
               FROM edges g
               JOIN memberships m ON m.workspace_id = g.workspace_id
              WHERE m.user_id = ?
              ORDER BY g.weight DESC
              LIMIT 200`,
          )
          .bind(accountId)
          .all<{ from_id: string; to_id: string; weight: number }>()
      ).results ?? []
    : [];
  const miniEdges = rawEdges
    .filter((e) => topIds.has(e.from_id) && topIds.has(e.to_id) && e.from_id !== e.to_id)
    .map((e) => ({
      from: e.from_id,
      to: e.to_id,
      weight: Math.min(1, Math.max(0, Number(e.weight) || 0)),
    }));

  const maxDegree = Math.max(1, ...topRows.map((r) => r.degree));
  const miniNodes = topRows.map((r, i) => {
    const ring = topRows.length > 1 ? 0.31 : 0;
    const angle = topRows.length > 1
      ? ((i - 1) / Math.max(1, topRows.length - 1)) * Math.PI * 2 - Math.PI / 2
      : 0;
    return {
      id: r.id,
      title_zh: (r.title || "").replace(/\s+/g, " ").trim().slice(0, 24) || "知识节点",
      source: r.source,
      degree: r.degree,
      x: i === 0 ? 0.5 : 0.5 + Math.cos(angle) * ring,
      y: i === 0 ? 0.5 : 0.5 + Math.sin(angle) * ring * 0.82,
      r: 4 + (r.degree / maxDegree) * 8,
      brightness: 0.35 + (r.degree / maxDegree) * 0.65,
    };
  });

  // Ledger metrics (真账本): account record events, skill
  // registry, ERP work orders. Each read is isolated: a
  // missing table / failed read is named unavailable with
  // value null, never a fabricated zero; a real zero is
  // named empty. 口径明标 in data_state.
  async function ledgerMetric(
    key: string, label: string, sql: string,
  ): Promise<{ key: string; label_zh: string; value: number | null; data_state: string }> {
    try {
      const rows = (await db.prepare(sql).bind(accountId).all<{ n: number }>()).results ?? [];
      const n = Number(rows[0]?.n) || 0;
      return { key, label_zh: label, value: n, data_state: n > 0 ? "live" : "empty" };
    } catch {
      return { key, label_zh: label, value: null, data_state: "unavailable" };
    }
  }
  const ledgerMetrics = await Promise.all([
    ledgerMetric("account_events", "账号账本事件",
      `SELECT COUNT(*) AS n FROM membership_account_record_events WHERE account_id = ?`),
    ledgerMetric("skills_registered", "已登记技能",
      `SELECT COUNT(*) AS n FROM admin_events WHERE target_user_id = ? AND event = 'user_skill_registered'`),
    ledgerMetric("erp_open_signals", "工单进行信号",
      `SELECT COUNT(*) AS n FROM admin_events WHERE target_user_id = ? AND event IN ('erp_order_created','erp_order_assigned')`),
  ]);

  const nodes = Number(m.nodes) || 0;
  const fresh24h = Number(m.fresh_24h) || 0;
  const sources = Number(m.sources) || 0;
  const latestAt = m.latest_at === null ? null : Number(m.latest_at);
  return {
    ok: true as const,
    account_id: accountId,
    scope: session.role === "admin" && accountId !== session.userId
      ? "admin_panel" : "session_workspaces",
    metrics: [
      { key: "knowledge_nodes", label_zh: "知识节点", value: nodes, data_state: nodes > 0 ? "live" : "empty" },
      { key: "knowledge_links", label_zh: "知识连线", value: links, data_state: links > 0 ? "live" : "empty" },
      { key: "fresh_24h", label_zh: "24小时新增", value: fresh24h, data_state: fresh24h > 0 ? "live" : "empty" },
      { key: "sources", label_zh: "数据来源", value: sources, data_state: sources > 0 ? "live" : "empty" },
      ...ledgerMetrics,
    ],
    ledger_unavailable: ledgerMetrics.filter((x) => x.data_state === "unavailable").map((x) => x.key),
    latest_activity_at: latestAt,
    latest_activity_age_ms: latestAt === null ? null : Math.max(0, nowMs - latestAt),
    empty: nodes === 0,
    nebula_guide: nodes === 0,
    mini_graph: {
      nodes: miniNodes,
      node_count: miniNodes.length,
      edges: miniEdges,
      edge_count: miniEdges.length,
    },
    summary_zh: nodes === 0
      ? "左栏状态 · 知识库还空着 · 星云等你点亮第一颗星"
      : `左栏状态 · 知识节点 ${nodes} · 连线 ${links} · 24小时新增 ${fresh24h} · 来源 ${sources}`,
    price: null,
    purchasable: false,
  };
}
