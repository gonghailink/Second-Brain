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

import { hasLoneSurrogate, sliceWholeChars, stripLoneSurrogates } from "../text/chunk";

type LeftColumnDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

const DAY = 86400000;
const MINI_NODES = 12;

// Stored-row rebuild (污染存量行): counts are producer
// COUNT(*) integers — negative/fractional/non-finite is
// corruption, never a metric the client must reject whole.
function count(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}
function cleanId(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 && v.length <= 128 &&
    v === v.trim() && !hasLoneSurrogate(v) ? v : null;
}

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
  if (!cleanId(accountId)) {
    return { ok: false as const, reason: "invalid_account_id", price: null };
  }
  const since = nowMs - DAY;
  // Join/future window: duplicate membership rows must not
  // multiply node/link/degree counts, and future (or text,
  // which sorts above every integer) created_at rows must
  // not fake fresh_24h/latest activity or eat LIMIT windows
  // hiding real stars — same seal as batch5/6/7/8/9/10/11,
  // base and starmap faces.
  const ceiling = Math.floor(nowMs) + 60000;
  const metricRows = (
    await db
      .prepare(
        // validity: any: node/source counts include expired rows by design
        `SELECT COUNT(DISTINCT e.id) AS nodes,
                COUNT(DISTINCT CASE WHEN e.created_at >= ? THEN e.id END) AS fresh_24h,
                COUNT(DISTINCT e.source) AS sources,
                MAX(e.created_at) AS latest_at
           FROM entries e
           JOIN memberships m ON m.workspace_id = e.workspace_id
          WHERE m.user_id = ?
            AND e.created_at > 0 AND e.created_at <= ?`,
      )
      .bind(since, accountId, ceiling)
      .all<{ nodes: number; fresh_24h: number | null; sources: number; latest_at: number | null }>()
  ).results ?? [];
  const rawM = Array.isArray(metricRows) ? metricRows[0] : undefined;
  const m = rawM && typeof rawM === "object"
    ? rawM : { nodes: 0, fresh_24h: 0, sources: 0, latest_at: null };
  const edgeRows = (
    await db
      .prepare(
        `SELECT COUNT(DISTINCT g.id) AS links FROM edges g
           JOIN memberships m ON m.workspace_id = g.workspace_id
          WHERE m.user_id = ?
            AND g.created_at > 0 AND g.created_at <= ?`,
      )
      .bind(accountId, ceiling)
      .all<{ links: number }>()
  ).results ?? [];
  const links = count(Array.isArray(edgeRows) ? edgeRows[0]?.links : 0);

  const topRows = (
    await db
      .prepare(
        // validity: any: top-degree list, no validity filter by design
        `SELECT e.id AS id, substr(e.content, 1, 60) AS title,
                e.source AS source, e.created_at AS created_at,
                COUNT(DISTINCT g.id) AS degree
           FROM entries e
           JOIN memberships m ON m.workspace_id = e.workspace_id
           LEFT JOIN edges g
             ON (g.source_id = e.id OR g.target_id = e.id) AND g.workspace_id = e.workspace_id
            AND g.created_at > 0 AND g.created_at <= ?
          WHERE m.user_id = ?
            AND e.created_at > 0 AND e.created_at <= ?
          GROUP BY e.id
          ORDER BY degree DESC, e.created_at DESC
          LIMIT ${MINI_NODES}`,
      )
      .bind(ceiling, accountId, ceiling)
      .all<{ id: string; title: string; source: string; created_at: number; degree: number }>()
  ).results ?? [];

  // Bad identity rows skipped whole (never stripped into a
  // colliding id); duplicate ids keep the first, matching
  // the client validator's unique-id rule.
  const seenIds = new Set<string>();
  const cleanTop = (Array.isArray(topRows) ? topRows : []).filter((r) => {
    const id = r && typeof r === "object" ? cleanId(r.id) : null;
    if (!id || seenIds.has(id)) return false;
    seenIds.add(id);
    return true;
  }).slice(0, MINI_NODES);
  const topIds = new Set(cleanTop.map((r) => r.id));
  const rawEdges = cleanTop.length > 1
    ? (
        await db
          .prepare(
            `SELECT DISTINCT g.source_id AS from_id, g.target_id AS to_id,
                    g.weight AS weight
               FROM edges g
               JOIN memberships m ON m.workspace_id = g.workspace_id
              WHERE m.user_id = ?
                AND g.created_at > 0 AND g.created_at <= ?
              ORDER BY g.weight DESC
              LIMIT 200`,
          )
          .bind(accountId, ceiling)
          .all<{ from_id: string; to_id: string; weight: number }>()
      ).results ?? []
    : [];
  const miniEdges = (Array.isArray(rawEdges) ? rawEdges : [])
    .filter((e) => e && typeof e === "object" &&
      topIds.has(e.from_id) && topIds.has(e.to_id) && e.from_id !== e.to_id)
    .map((e) => {
      const w = Number(e.weight);
      return {
        from: e.from_id,
        to: e.to_id,
        weight: Number.isFinite(w) ? Math.min(1, Math.max(0, w)) : 0,
      };
    });

  const maxDegree = Math.max(1, ...cleanTop.map((r) => count(r.degree)));
  const miniNodes = cleanTop.map((r, i) => {
    const ring = cleanTop.length > 1 ? 0.31 : 0;
    const angle = cleanTop.length > 1
      ? ((i - 1) / Math.max(1, cleanTop.length - 1)) * Math.PI * 2 - Math.PI / 2
      : 0;
    const degree = count(r.degree);
    const source = typeof r.source === "string" && r.source.trim().length > 0 &&
      r.source.trim().length <= 64 && !hasLoneSurrogate(r.source)
      ? r.source.trim() : null;
    return {
      id: r.id,
      title_zh: sliceWholeChars(
        stripLoneSurrogates(typeof r.title === "string" ? r.title : "")
          .replace(/\s+/g, " ").trim(), 24) || "知识节点",
      source,
      degree,
      x: i === 0 ? 0.5 : 0.5 + Math.cos(angle) * ring,
      y: i === 0 ? 0.5 : 0.5 + Math.sin(angle) * ring * 0.82,
      r: 4 + (degree / maxDegree) * 8,
      brightness: 0.35 + (degree / maxDegree) * 0.65,
    };
  });

  // Ledger metrics (真账本): account record events, skill
  // registry, ERP work orders. Each read is isolated: a
  // missing table / failed read is named unavailable with
  // value null, never a fabricated zero; a real zero is
  // named empty. 口径明标 in data_state.
  async function ledgerMetric(
    key: string, label: string, sql: string, ceilingBind: unknown,
  ): Promise<{ key: string; label_zh: string; value: number | null; data_state: string }> {
    try {
      const rows = (await db.prepare(sql).bind(accountId, ceilingBind).all<{ n: number }>()).results ?? [];
      const n = count(Array.isArray(rows) ? rows[0]?.n : 0);
      return { key, label_zh: label, value: n, data_state: n > 0 ? "live" : "empty" };
    } catch {
      return { key, label_zh: label, value: null, data_state: "unavailable" };
    }
  }
  const ledgerMetrics = await Promise.all([
    // at is a producer ISO timestamp; a future-dated or
    // non-ISO-shaped row must not count as a ledger event yet.
    ledgerMetric("account_events", "账号账本事件",
      `SELECT COUNT(*) AS n FROM membership_account_record_events
        WHERE account_id = ? AND length(at) BETWEEN 20 AND 32 AND at <= ?`,
      new Date(ceiling).toISOString()),
    ledgerMetric("skills_registered", "已登记技能",
      `SELECT COUNT(*) AS n FROM admin_events
        WHERE target_user_id = ? AND event = 'user_skill_registered'
          AND created_at > 0 AND created_at <= ?`, ceiling),
    ledgerMetric("erp_open_signals", "工单进行信号",
      `SELECT COUNT(*) AS n FROM admin_events
        WHERE target_user_id = ? AND event IN ('erp_order_created','erp_order_assigned')
          AND created_at > 0 AND created_at <= ?`, ceiling),
  ]);

  const nodes = count(m.nodes);
  // Producer shapes: fresh/sources are subsets of nodes;
  // latest is MAX(created_at) over those rows, so it
  // cannot exist with zero nodes or sit in the future
  // (60s clock skew) faking fresh activity.
  const fresh24h = Math.min(count(m.fresh_24h), nodes);
  const sources = Math.min(count(m.sources), nodes);
  const rawLatest = Number(m.latest_at);
  const latestAt = nodes > 0 && Number.isFinite(rawLatest) &&
    rawLatest > 0 && rawLatest <= nowMs + 60000 ? rawLatest : null;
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
