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
function snippet(content: string, tokens: string[]): string {
  const flat = (content || "").replace(/\s+/g, " ").trim();
  const low = flat.toLowerCase();
  let i = -1, len = 0;
  for (const t of tokens) { const j = low.indexOf(t); if (j >= 0 && (i < 0 || j < i)) { i = j; len = t.length; } }
  if (i < 0) return flat.slice(0, 120);
  const start = Math.max(0, i - 40);
  return (start > 0 ? "…" : "") + flat.slice(start, i + len + 80);
}
// Multi-token AND: every token must hit title/tag/body somewhere,
// so "八维 方法" finds entries carrying both, not either.
export function searchTokens(q: string): string[] {
  return [...new Set(q.toLowerCase().split(/\s+/).filter(Boolean))].slice(0, 8);
}
function likePattern(token: string): string {
  return "%" + token.replace(/[\\%_]/g, (c) => "\\" + c) + "%";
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
  const tokens = searchTokens(q);
  // SQL prefilter over ALL own entries (not just recent 400):
  // each token must LIKE-hit content or tags; JS re-checks exact
  // token semantics + ranks. LIKE wildcards in user input escaped.
  const where = tokens.map(() =>
    "(LOWER(e.content) LIKE ? ESCAPE '\\' OR LOWER(e.tags) LIKE ? ESCAPE '\\')").join(" AND ");
  const binds: unknown[] = [session.userId, nowMs];
  for (const t of tokens) { const pat = likePattern(t); binds.push(pat, pat); }
  const rows = (await db.prepare(
    // validity: current: valid_until filter
    `SELECT e.id,e.content,e.tags,e.created_at FROM entries e
     JOIN memberships m ON m.workspace_id=e.workspace_id
     WHERE m.user_id=? AND (e.valid_until IS NULL OR e.valid_until>?) AND ${where}
     ORDER BY e.created_at DESC LIMIT ${SCAN_CAP}`).bind(...binds)
    .all<{ id: string; content: string; tags: string; created_at: number }>()).results ?? [];
  const scored = rows.flatMap((e) => {
    const title = titleLine(e.content);
    const tags = parseTags(e.tags);
    const titleLow = title.toLowerCase(), bodyLow = (e.content || "").toLowerCase();
    const tagsLow = tags.map((t) => t.toLowerCase());
    let score = 0, best = "body";
    for (const t of tokens) {
      const inTitle = titleLow.includes(t);
      const inTags = tagsLow.some((x) => x.includes(t));
      const inBody = bodyLow.includes(t);
      if (!inTitle && !inTags && !inBody) return [];
      score += (inTitle ? 100 : 0) + (inTags ? 40 : 0) + (inBody ? 10 : 0);
      if (inTitle) best = "title"; else if (inTags && best !== "title") best = "tag";
    }
    return [{
      entry_id: e.id, title, tags, score, match: best,
      snippet: snippet(e.content, tokens), created_at: e.created_at,
      open: { entry_id: e.id, title, action: "open_knowledge_entry" as const },
    }];
  }).sort((a, b) => b.score - a.score || b.created_at - a.created_at);
  const results = scored.slice(0, cap);
  return {
    ok: true as const, price: null, purchasable: false, query: q,
    state: results.length ? "hits" as const : "no_hits" as const, tokens,
    result_count: results.length, total_matched: scored.length,
    scanned: rows.length, results,
    hint_en: results.length ? "" : "No knowledge matched — try another word",
  };
}
