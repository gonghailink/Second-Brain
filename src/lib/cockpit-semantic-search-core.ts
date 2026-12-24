// Cockpit semantic search core — 语义搜索面 + 严格校验
// (James 2026-12-16/17 语义引擎要吃透一切数据、跨语言;
// 搜索国际化、国内全剔 2026-12-13; 目录卡/API 直连优先、
// 官方咬合才下结论; 阈值 0.40 只是样机口径、winner 未定、
// 覆盖真数未动, 示例数不冒充真数). Pure logic, no bindings,
// no real search. Facade NOT finished: facade_ready pinned
// strictly false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const SEMANTIC_SECTION_IDS = [
  "semantic-understanding", "cross-language",
  "catalog-card", "official-check",
] as const;
export type SemanticSectionId = (typeof SEMANTIC_SECTION_IDS)[number];

export const SEMANTIC_SECTION_LABELS_ZH: Record<SemanticSectionId, string> = {
  "semantic-understanding": "语义理解",
  "cross-language": "跨语言检索",
  "catalog-card": "目录卡",
  "official-check": "官方咬合",
};

export const SEMANTIC_SEARCH_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  threshold_min: 0, threshold_max: 1,
  top_k_min: 1, top_k_max: 50,
  result_count_min: 0, result_count_max: 99999,
  covered_categories_min: 0, covered_categories_max: 68,
  query_max_len_min: 1, query_max_len_max: 512,
  columns_min: 1, columns_max: 2,
} as const;

/** 类别总数口径 68, 覆盖真数未动 (默认 0, 不冒充已覆盖). */
export const SEMANTIC_TOTAL_CATEGORIES = 68;
/** 样机阈值口径 0.40, 不是 winner 定版. */
export const SEMANTIC_PROTOTYPE_THRESHOLD = 0.4;
export const SEMANTIC_SEARCH_SCOPE = "international-only";

export interface SemanticSectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface SemanticSearchClaim {
  enabled: boolean;
  active_section: string;
  sections: SemanticSectionEntry[];
  scope: string;
  domestic_engines: boolean;
  show_sources: boolean;
  show_scores: boolean;
  threshold: number;
  top_k: number;
  result_count: number;
  covered_categories: number;
  total_categories: number;
  winner: string | null;
  query_max_len: number;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface SemanticSearchVerdict {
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
  "enabled", "active_section", "sections", "scope",
  "domestic_engines", "show_sources", "show_scores",
  "threshold", "top_k", "result_count", "covered_categories",
  "total_categories", "winner", "query_max_len", "columns",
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

/** 严格校验语义搜索声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/show_sources/show_scores/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999; active_section 四节白名单大小写敏感且不得为锁定节
 *  (锁着的节不冒充正在用); scope 恒 international-only,
 *  domestic_engines 恒严格 false (国内全剔); threshold 有限数
 *  0..1 (样机 0.40 不冒充定版 winner); top_k 整数 1..50;
 *  result_count 整数 0..99999 且关面时恒 0; covered_categories
 *  整数 0..68, total_categories 恒 68; winner 恒 null
 *  (未定版冒充胜出拒); query_max_len 整数 1..512; columns
 *  整数 1..2; 字符串数/NaN/Infinity/boolean/小数冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false; price 恒
 *  null. Fail-closed, 不抛错. */
export function validateSemanticSearchClaim(
  input: unknown,
): SemanticSearchVerdict {
  const defects: string[] = [];
  const done = (): SemanticSearchVerdict => ({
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
  for (const k of ["enabled", "show_sources", "show_scores"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("scope" in rec && rec.scope !== SEMANTIC_SEARCH_SCOPE) {
    defects.push("scope-not-international-only");
  }
  if ("domestic_engines" in rec && rec.domestic_engines !== false) {
    defects.push("domestic-engines-claimed");
  }
  if ("threshold" in rec &&
      !(isFiniteNumber(rec.threshold) &&
        rec.threshold >= SEMANTIC_SEARCH_LIMITS.threshold_min &&
        rec.threshold <= SEMANTIC_SEARCH_LIMITS.threshold_max)) {
    defects.push("threshold-out-of-range");
  }
  if ("top_k" in rec &&
      !isIntIn(rec.top_k,
        SEMANTIC_SEARCH_LIMITS.top_k_min,
        SEMANTIC_SEARCH_LIMITS.top_k_max)) {
    defects.push("top-k-out-of-range");
  }
  let resultOk = false;
  if ("result_count" in rec) {
    resultOk = isIntIn(rec.result_count,
      SEMANTIC_SEARCH_LIMITS.result_count_min,
      SEMANTIC_SEARCH_LIMITS.result_count_max);
    if (!resultOk) defects.push("result-count-out-of-range");
  }
  if (resultOk && rec.enabled === false &&
      (rec.result_count as number) > 0) {
    defects.push("result-count-while-disabled");
  }
  if ("covered_categories" in rec &&
      !isIntIn(rec.covered_categories,
        SEMANTIC_SEARCH_LIMITS.covered_categories_min,
        SEMANTIC_SEARCH_LIMITS.covered_categories_max)) {
    defects.push("covered-categories-out-of-range");
  }
  if ("total_categories" in rec &&
      rec.total_categories !== SEMANTIC_TOTAL_CATEGORIES) {
    defects.push("total-categories-not-68");
  }
  if ("winner" in rec && rec.winner !== null) {
    defects.push("winner-claimed");
  }
  if ("query_max_len" in rec &&
      !isIntIn(rec.query_max_len,
        SEMANTIC_SEARCH_LIMITS.query_max_len_min,
        SEMANTIC_SEARCH_LIMITS.query_max_len_max)) {
    defects.push("query-max-len-out-of-range");
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        SEMANTIC_SEARCH_LIMITS.columns_min,
        SEMANTIC_SEARCH_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (SEMANTIC_SECTION_IDS as readonly string[]).includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== SEMANTIC_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = SEMANTIC_SECTION_IDS[i];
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
            e.label_zh !== SEMANTIC_SECTION_LABELS_ZH[wantId]) {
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
              SEMANTIC_SEARCH_LIMITS.badge_count_min,
              SEMANTIC_SEARCH_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 语义理解为当前节、前两节开放后两节灰锁,
 *  国际范围国内关, 来源/分数显示开, 样机阈值 0.40, top_k 10,
 *  结果/覆盖计数恒 0 起 (示例不冒充真数), winner null. */
export function currentSemanticSearchClaim(): SemanticSearchClaim {
  return {
    enabled: true,
    active_section: "semantic-understanding",
    sections: SEMANTIC_SECTION_IDS.map((id, i) => ({
      id,
      label_zh: SEMANTIC_SECTION_LABELS_ZH[id],
      locked: i >= 2,
      badge_count: 0,
    })),
    scope: SEMANTIC_SEARCH_SCOPE,
    domestic_engines: false,
    show_sources: true,
    show_scores: true,
    threshold: SEMANTIC_PROTOTYPE_THRESHOLD,
    top_k: 10,
    result_count: 0,
    covered_categories: 0,
    total_categories: SEMANTIC_TOTAL_CATEGORIES,
    winner: null,
    query_max_len: 256,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 语义搜索布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁节不冒充可点); 不合法/disabled 返回空数组. */
export function semanticSearchLayout(claim: unknown): string[][] {
  if (!validateSemanticSearchClaim(claim).ok) return [];
  const c = claim as SemanticSearchClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 语义搜索摘要: 合法启用才出当前节/覆盖串 (覆盖明标真数
 *  口径, 空结果明标暂无), 非法/disabled 空串. */
export function semanticSearchSummary(claim: unknown): string {
  if (!validateSemanticSearchClaim(claim).ok) return "";
  const c = claim as SemanticSearchClaim;
  if (!c.enabled) return "";
  const label =
    SEMANTIC_SECTION_LABELS_ZH[c.active_section as SemanticSectionId];
  const results = c.result_count > 0
    ? `结果 ${c.result_count}` : "暂无结果";
  return `语义搜索 · ${label} · 覆盖 ${c.covered_categories}/` +
    `${c.total_categories} · ${results}`;
}

/** 规划语义搜索: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitSemanticSearch(opts: {
  threshold?: number; topK?: number; showSources?: boolean;
  showScores?: boolean; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "threshold", "topK", "showSources", "showScores",
    "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  for (const k of ["showSources", "showScores", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: SemanticSearchClaim = {
    ...currentSemanticSearchClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.threshold !== undefined ? { threshold: opts.threshold } : {}),
    ...(opts.topK !== undefined ? { top_k: opts.topK } : {}),
    ...(opts.showSources !== undefined
      ? { show_sources: opts.showSources } : {}),
    ...(opts.showScores !== undefined
      ? { show_scores: opts.showScores } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateSemanticSearchClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: semanticSearchLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? semanticSearchSummary(claim)
      : "语义搜索静止（减少动态）",
  };
}
