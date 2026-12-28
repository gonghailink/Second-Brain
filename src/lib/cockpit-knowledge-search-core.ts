// Knowledge search (搜索胶囊真搜索 2026-12-23): the top-center
// search pill queries the user's OWN knowledge entries for real
// (entries single source, own workspace only via memberships) —
// title hits rank above tag hits above body hits, snippet shows
// the matched context, click opens that entry (same open action
// as touching its star). No fake results: empty query and
// no-hit are named honest states. price=null, not deployed.
import { hasLoneSurrogate, sliceWholeChars, sliceWholeRange } from "../text/chunk";
type Db = { prepare(sql: string): { bind(...a: unknown[]): { all<T>(): Promise<{ results?: T[] }> } } };
export const KB_SEARCH_CAP = 20;
const SCAN_CAP = 400;
function stripLone(v: string): string {
  let out = "";
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = v.charCodeAt(i + 1);
      if (n >= 0xdc00 && n <= 0xdfff) { out += v[i] + v[i + 1]; i++; }
    } else if (!(c >= 0xdc00 && c <= 0xdfff)) out += v[i];
  }
  return out;
}
function titleLine(content: string): string {
  const line = (content || "").split("\n").map((s) => s.trim()).find((s) => s.length > 0) ?? "";
  return sliceWholeChars(stripLone(line.replace(/^#+\s*/, "")), 80) || "Untitled knowledge";
}
// Stored-row rebuild: tags column is producer-written JSON string
// array. Unbounded parse over up to 400 rows and String(x) casts
// turned polluted elements (null/object/number) into fake tags
// ("null", "[object Object]") that matched tokens, boosted rank
// and rendered as real tags. Only bounded string elements count.
function parseTags(raw: unknown): string[] {
  if (typeof raw !== "string" || raw.length > 16_384) return [];
  try {
    const t = JSON.parse(raw) as unknown;
    if (!Array.isArray(t)) return [];
    return t.filter((x): x is string => typeof x === "string")
      .map((x) => x.trim())
      .filter((x) => x.length > 0 && x.length <= 64 && !hasLoneSurrogate(x))
      .slice(0, 12);
  } catch { return []; }
}
// Stored created_at must be a verifiable past instant: future or
// NaN/string times sorted polluted rows to the top forever.
function storedTime(v: unknown, now: number): number | null {
  return typeof v === "number" && Number.isFinite(v) && v > 0 &&
    v <= now + 60_000 ? Math.floor(v) : null;
}
function snippet(content: string, tokens: string[]): string {
  const flat = stripLone((content || "").replace(/\s+/g, " ").trim());
  const low = flat.toLowerCase();
  let i = -1, len = 0;
  for (const t of tokens) { const j = low.indexOf(t); if (j >= 0 && (i < 0 || j < i)) { i = j; len = t.length; } }
  if (i < 0) return sliceWholeChars(flat, 120);
  const start = Math.max(0, i - 40);
  return (start > 0 ? "…" : "") + sliceWholeRange(flat, start, i + len + 80);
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
  if (typeof query === "string" && hasLoneSurrogate(query))
    return { ok: false as const, reason: "query_lone_surrogate", price: null };
  const q = sliceWholeChars((query ?? "").trim(), 128);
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
  const safeNow = Number.isFinite(nowMs) && nowMs > 0
    ? Math.floor(nowMs) : Date.now();
  const binds: unknown[] = [session.userId, safeNow, safeNow + 60_000];
  for (const t of tokens) { const pat = likePattern(t); binds.push(pat, pat); }
  const rows = (await db.prepare(
    // validity: current: valid_until filter. DISTINCT + SQL time
    // window: duplicate membership rows doubled hits and ate the
    // SCAN_CAP window (JS dedup runs after), future rows topped
    // ORDER BY created_at DESC and hid true hits, and a text
    // valid_until sorts above every integer in SQLite type order
    // so polluted rows never expired.
    `SELECT DISTINCT e.id,e.content,e.tags,e.created_at FROM entries e
     JOIN memberships m ON m.workspace_id=e.workspace_id
     WHERE m.user_id=? AND (e.valid_until IS NULL OR
       (typeof(e.valid_until) IN ('integer','real') AND e.valid_until>?))
       AND e.created_at>0 AND e.created_at<=? AND ${where}
     ORDER BY e.created_at DESC LIMIT ${SCAN_CAP}`).bind(...binds)
    .all<{ id: string; content: string; tags: string; created_at: number }>()).results ?? [];
  const now = safeNow;
  const seen = new Set<string>();
  const scored = rows.flatMap((e) => {
    if (typeof e?.id !== "string" || !e.id || e.id.length > 128 || hasLoneSurrogate(e.id)) return [];
    if (seen.has(e.id)) return [];
    // Non-string content crashed titleLine/snippet (.split on a
    // number/object) and took the whole face down; unverifiable
    // time must not top the ranking. Bounded scan window keeps
    // 400 polluted mega-rows from unbounded string work.
    if (typeof e.content !== "string") return [];
    const createdAt = storedTime(e.created_at, now);
    if (createdAt === null) return [];
    seen.add(e.id);
    const content = sliceWholeChars(e.content, 131_072);
    const title = titleLine(content);
    const tags = parseTags(e.tags);
    const titleLow = title.toLowerCase(), bodyLow = content.toLowerCase();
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
      snippet: snippet(content, tokens), created_at: createdAt,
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

// --- strict validation core (liudi merge-push3 union) ---
// Cockpit knowledge search core — 知识搜索面 + 严格校验
// (2026-12-24 最新界面右栏 CHARTS 知识节点/知识链接示例数
// 须标示例, 真大脑数据未接线不冒充真数; 大脑只留核心手工
// 文章, 聊天/订阅不沉淀; 来源回溯官方咬合才下结论).
// Pure logic, no bindings, no real search. Facade NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const KNOWLEDGE_SECTION_IDS = [
  "knowledge-nodes", "knowledge-links",
  "knowledge-graph", "source-trace",
] as const;
export type KnowledgeSectionId = (typeof KNOWLEDGE_SECTION_IDS)[number];

export const KNOWLEDGE_SECTION_LABELS_ZH: Record<KnowledgeSectionId, string> = {
  "knowledge-nodes": "知识节点",
  "knowledge-links": "知识链接",
  "knowledge-graph": "知识图谱",
  "source-trace": "来源回溯",
};

export const KNOWLEDGE_SEARCH_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  node_count_min: 0, node_count_max: 999999,
  link_count_min: 0, link_count_max: 999999,
  result_count_min: 0, result_count_max: 99999,
  query_max_len_min: 1, query_max_len_max: 512,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真大脑未接线, real-brain 冒充拒. */
export const KNOWLEDGE_DATA_SOURCE = "example";

export interface KnowledgeSectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface KnowledgeSearchClaim {
  enabled: boolean;
  active_section: string;
  sections: KnowledgeSectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  show_sources: boolean;
  node_count: number;
  link_count: number;
  result_count: number;
  query_max_len: number;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface KnowledgeSearchVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
}

const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function foldKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}

const ALLOWED_KEYS = new Set([
  "enabled", "active_section", "sections", "data_source",
  "example_data", "show_example_label", "show_sources",
  "node_count", "link_count", "result_count",
  "query_max_len", "columns",
  "facade_ready", "accepted", "purchasable", "price",
]);
const ENTRY_KEYS = new Set(["id", "label_zh", "locked", "badge_count"]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, lo: number, hi: number): boolean {
  return isFiniteNumber(v) && Number.isInteger(v) && v >= lo && v <= hi;
}

function checkKeys(
  rec: Record<string, unknown>,
  allowed: Set<string>,
  defects: string[],
  prefix: string,
): void {
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-key:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
  for (const s of Object.getOwnPropertySymbols(rec)) {
    defects.push(`${prefix}bad-key:${String(s)}`);
  }
}

/** 严格校验知识搜索声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/show_sources/locked
 *  严格 boolean; sections 恰四节顺序/中文标签钉死,
 *  badge_count 整数 0..999; active_section 四节白名单大小写
 *  敏感且不得为锁定节; data_source 恒 example (real-brain
 *  未接线冒充真数拒); example_data 恒严格 true 且
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  node/link 整数 0..999999 且无节点不许有链接;
 *  result_count 整数 0..99999 且关面时恒 0;
 *  query_max_len 整数 1..512; columns 整数 1..2;
 *  字符串数/NaN/Infinity/boolean/小数冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false; price 恒
 *  null. Fail-closed, 不抛错. */
export function validateKnowledgeSearchClaim(
  input: unknown,
): KnowledgeSearchVerdict {
  const defects: string[] = [];
  const done = (): KnowledgeSearchVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  for (const k of ["enabled", "example_data",
    "show_example_label", "show_sources"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== KNOWLEDGE_DATA_SOURCE) {
    defects.push("data-source-not-example");
  }
  if ("example_data" in rec && rec.example_data !== true) {
    defects.push("example-data-not-labelled");
  }
  if ("show_example_label" in rec && rec.show_example_label !== true) {
    defects.push("example-label-hidden");
  }
  let nodeOk = false;
  if ("node_count" in rec) {
    nodeOk = isIntIn(rec.node_count,
      KNOWLEDGE_SEARCH_LIMITS.node_count_min,
      KNOWLEDGE_SEARCH_LIMITS.node_count_max);
    if (!nodeOk) defects.push("node-count-out-of-range");
  }
  let linkOk = false;
  if ("link_count" in rec) {
    linkOk = isIntIn(rec.link_count,
      KNOWLEDGE_SEARCH_LIMITS.link_count_min,
      KNOWLEDGE_SEARCH_LIMITS.link_count_max);
    if (!linkOk) defects.push("link-count-out-of-range");
  }
  if (nodeOk && linkOk && rec.node_count === 0 &&
      (rec.link_count as number) > 0) {
    defects.push("links-without-nodes");
  }
  let resultOk = false;
  if ("result_count" in rec) {
    resultOk = isIntIn(rec.result_count,
      KNOWLEDGE_SEARCH_LIMITS.result_count_min,
      KNOWLEDGE_SEARCH_LIMITS.result_count_max);
    if (!resultOk) defects.push("result-count-out-of-range");
  }
  if (resultOk && rec.enabled === false &&
      (rec.result_count as number) > 0) {
    defects.push("result-count-while-disabled");
  }
  if ("query_max_len" in rec &&
      !isIntIn(rec.query_max_len,
        KNOWLEDGE_SEARCH_LIMITS.query_max_len_min,
        KNOWLEDGE_SEARCH_LIMITS.query_max_len_max)) {
    defects.push("query-max-len-out-of-range");
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        KNOWLEDGE_SEARCH_LIMITS.columns_min,
        KNOWLEDGE_SEARCH_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (KNOWLEDGE_SECTION_IDS as readonly string[]).includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== KNOWLEDGE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = KNOWLEDGE_SECTION_IDS[i];
        if (typeof entry !== "object" || entry === null ||
            Array.isArray(entry)) {
          defects.push(`entry-not-object:${i}`);
          return;
        }
        const e = entry as Record<string, unknown>;
        checkKeys(e, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in e && e.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in e &&
            e.label_zh !== KNOWLEDGE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              KNOWLEDGE_SEARCH_LIMITS.badge_count_min,
              KNOWLEDGE_SEARCH_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
        }
      });
    }
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if ("accepted" in rec && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if ("purchasable" in rec && rec.purchasable !== false) {
    defects.push("purchasable-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前默认声明: 知识节点为当前节、前两节开放后两节灰锁,
 *  示例数据明标, 节点/链接/结果计数恒 0 起 (示例不冒充
 *  真数, 界面 1,284/3,517 不入账). */
export function currentKnowledgeSearchClaim(): KnowledgeSearchClaim {
  return {
    enabled: true,
    active_section: "knowledge-nodes",
    sections: KNOWLEDGE_SECTION_IDS.map((id, i) => ({
      id,
      label_zh: KNOWLEDGE_SECTION_LABELS_ZH[id],
      locked: i >= 2,
      badge_count: 0,
    })),
    data_source: KNOWLEDGE_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    show_sources: true,
    node_count: 0,
    link_count: 0,
    result_count: 0,
    query_max_len: 256,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 知识搜索布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁节不冒充可点); 不合法/disabled 返回空数组. */
export function knowledgeSearchLayout(claim: unknown): string[][] {
  if (!validateKnowledgeSearchClaim(claim).ok) return [];
  const c = claim as KnowledgeSearchClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 知识搜索摘要: 合法启用才出当前节/计数串 (恒带示例字样,
 *  空结果明标暂无), 非法/disabled 空串. */
export function knowledgeSearchSummary(claim: unknown): string {
  if (!validateKnowledgeSearchClaim(claim).ok) return "";
  const c = claim as KnowledgeSearchClaim;
  if (!c.enabled) return "";
  const label =
    KNOWLEDGE_SECTION_LABELS_ZH[c.active_section as KnowledgeSectionId];
  const results = c.result_count > 0
    ? `结果 ${c.result_count}` : "暂无结果";
  return `知识搜索 · ${label} · 示例节点 ${c.node_count} · ` +
    `示例链接 ${c.link_count} · ${results}`;
}

/** 规划知识搜索: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitKnowledgeSearch(opts: {
  nodeCount?: number; linkCount?: number;
  showSources?: boolean; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "nodeCount", "linkCount", "showSources",
    "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  for (const k of ["showSources", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: KnowledgeSearchClaim = {
    ...currentKnowledgeSearchClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.nodeCount !== undefined ? { node_count: opts.nodeCount } : {}),
    ...(opts.linkCount !== undefined ? { link_count: opts.linkCount } : {}),
    ...(opts.showSources !== undefined
      ? { show_sources: opts.showSources } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateKnowledgeSearchClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: knowledgeSearchLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? knowledgeSearchSummary(claim)
      : "知识搜索静止（减少动态）",
  };
}
