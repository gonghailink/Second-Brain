// Knowledge search (搜索胶囊真搜索 2026-12-23): the top-center
// search pill queries the user's OWN knowledge entries for real
// (entries single source, own workspace only via memberships) —
// title hits rank above tag hits above body hits, snippet shows
// the matched context, click opens that entry (same open action
// as touching its star). No fake results: empty query and
// no-hit are named honest states. price=null, not deployed.
type Db = { prepare(sql: string): { bind(...a: unknown[]): { all<T>(): Promise<{ results?: T[] }> } } };
export const KB_SEARCH_CAP = 20;
const SCAN_CAP = 400;
function titleLine(content: string): string {
  const line = (content || "").split("\n").map((s) => s.trim()).find((s) => s.length > 0) ?? "";
  return line.replace(/^#+\s*/, "").slice(0, 80) || "Untitled knowledge";
}
function parseTags(raw: string): string[] {
  try { const t = JSON.parse(raw); return Array.isArray(t) ? t.map((x) => String(x).trim()).filter(Boolean).slice(0, 12) : []; }
  catch { return []; }
}
function snippet(content: string, q: string): string {
  const flat = (content || "").replace(/\s+/g, " ").trim();
  const i = flat.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return flat.slice(0, 120);
  const start = Math.max(0, i - 40);
  return (start > 0 ? "…" : "") + flat.slice(start, i + q.length + 80);
}
export async function planKnowledgeSearch(
  db: Db, session: { userId: string; role: string },
  query?: unknown, limit?: unknown, nowMs: number = Date.now()) {
  if (query !== undefined && typeof query !== "string")
    return { ok: false as const, reason: "query_must_be_string", price: null };
  const q = (query ?? "").trim().slice(0, 128);
  const cap = limit === undefined ? KB_SEARCH_CAP
    : (typeof limit === "number" && Number.isInteger(limit) && limit >= 1 && limit <= KB_SEARCH_CAP)
      ? limit : null;
  if (cap === null) return { ok: false as const, reason: "limit_out_of_range", price: null };
  if (!q) return {
    ok: true as const, price: null, purchasable: false, query: "",
    state: "empty_query" as const, result_count: 0, results: [],
    hint_en: "Type to search your knowledge brain",
  };
  const rows = (await db.prepare(
    `SELECT e.id,e.content,e.tags,e.created_at FROM entries e
     JOIN memberships m ON m.workspace_id=e.workspace_id
     WHERE m.user_id=? AND (e.valid_until IS NULL OR e.valid_until>?)
     ORDER BY e.created_at DESC LIMIT ${SCAN_CAP}`).bind(session.userId, nowMs)
    .all<{ id: string; content: string; tags: string; created_at: number }>()).results ?? [];
  const ql = q.toLowerCase();
  const scored = rows.flatMap((e) => {
    const title = titleLine(e.content);
    const tags = parseTags(e.tags);
    const inTitle = title.toLowerCase().includes(ql);
    const inTags = tags.some((t) => t.toLowerCase().includes(ql));
    const inBody = (e.content || "").toLowerCase().includes(ql);
    if (!inTitle && !inTags && !inBody) return [];
    const score = (inTitle ? 100 : 0) + (inTags ? 40 : 0) + (inBody ? 10 : 0);
    return [{
      entry_id: e.id, title, tags, score,
      match: inTitle ? "title" : inTags ? "tag" : "body",
      snippet: snippet(e.content, q), created_at: e.created_at,
      open: { entry_id: e.id, title, action: "open_knowledge_entry" as const },
    }];
  }).sort((a, b) => b.score - a.score || b.created_at - a.created_at);
  const results = scored.slice(0, cap);
  return {
    ok: true as const, price: null, purchasable: false, query: q,
    state: results.length ? "hits" as const : "no_hits" as const,
    result_count: results.length, total_matched: scored.length,
    scanned: rows.length, results,
    hint_en: results.length ? "" : "No knowledge matched — try another word",
  };
}
