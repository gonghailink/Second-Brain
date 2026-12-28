// Cockpit search entry core — 搜索入口 + 严格校验 (James
// 2026-12-13 搜索走国际化路线: 取消国内搜索引擎及国内相关,
// nexus-search 只用国际引擎与国际站点, 国内全剔; 语义引擎
// 吃透一切数据、跨语言, 目录卡/API 直连优先、官方咬合才下
// 结论). Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until Commander
// acceptance. Not deployed, no real search, 示例数不冒充真数.
export const SEARCH_MODE_IDS = ["semantic", "keyword", "hybrid"] as const;
export type SearchModeId = (typeof SEARCH_MODE_IDS)[number];

export const SEARCH_MODE_LABELS_ZH: Record<SearchModeId, string> = {
  "semantic": "语义搜索",
  "keyword": "关键词搜索",
  "hybrid": "混合搜索",
};

export const SEARCH_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  query_max_len_min: 1, query_max_len_max: 512,
  result_count_min: 0, result_count_max: 99999,
  history_count_min: 0, history_count_max: 999,
  columns_min: 1, columns_max: 3,
} as const;

/** 搜索范围恒国际, 国内引擎全剔 (James 2026-12-13 定). */
export const SEARCH_SCOPE = "international-only";

export interface SearchModeEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface SearchEntryClaim {
  enabled: boolean;
  primary_mode: string;
  modes: SearchModeEntry[];
  scope: string;
  domestic_engines: boolean;
  show_history: boolean;
  show_suggestions: boolean;
  query_max_len: number;
  result_count: number;
  history_count: number;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface SearchEntryVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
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
  "enabled", "primary_mode", "modes", "scope", "domestic_engines",
  "show_history", "show_suggestions", "query_max_len",
  "result_count", "history_count", "columns",
  "facade_ready", "accepted", "purchasable", "price", "sellable",
]);
const ENTRY_KEYS = new Set([
  "id", "label_zh", "available", "badge_count",
]);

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
}

/** 严格校验搜索入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled/
 *  show_history/show_suggestions 严格 boolean; primary_mode 恒
 *  "semantic" (语义优先, 关键词冒充主入口拒); modes 恰三项
 *  顺序/中文标签钉死, available 严格 boolean 且语义恒可用
 *  (主入口关着冒充能搜拒), badge_count 整数 0..999; scope
 *  恒 "international-only", domestic_engines 恒严格 false
 *  (国内引擎全剔, 声称接入拒); query_max_len 整数 1..512;
 *  result_count 整数 0..99999, history_count 整数 0..999 且
 *  藏历史时恒 0 (藏着还带历史计数冒充拒); columns 整数
 *  1..3; 字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false; price 恒
 *  null. Fail-closed, 不抛错. */
export function validateSearchEntryClaim(input: unknown): SearchEntryVerdict {
  const defects: string[] = [];
  const done = (): SearchEntryVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    sellable: 0,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  for (const k of ["enabled", "show_history", "show_suggestions"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("primary_mode" in rec && rec.primary_mode !== "semantic") {
    defects.push("primary-mode-not-semantic");
  }
  if ("scope" in rec && rec.scope !== SEARCH_SCOPE) {
    defects.push("scope-not-international-only");
  }
  if ("domestic_engines" in rec && rec.domestic_engines !== false) {
    defects.push("domestic-engines-claimed");
  }
  if ("query_max_len" in rec &&
      !isIntIn(rec.query_max_len,
        SEARCH_ENTRY_LIMITS.query_max_len_min,
        SEARCH_ENTRY_LIMITS.query_max_len_max)) {
    defects.push("query-max-len-out-of-range");
  }
  if ("result_count" in rec &&
      !isIntIn(rec.result_count,
        SEARCH_ENTRY_LIMITS.result_count_min,
        SEARCH_ENTRY_LIMITS.result_count_max)) {
    defects.push("result-count-out-of-range");
  }
  let historyOk = false;
  if ("history_count" in rec) {
    historyOk = isIntIn(rec.history_count,
      SEARCH_ENTRY_LIMITS.history_count_min,
      SEARCH_ENTRY_LIMITS.history_count_max);
    if (!historyOk) defects.push("history-count-out-of-range");
  }
  if (historyOk && rec.show_history === false &&
      (rec.history_count as number) > 0) {
    defects.push("history-count-while-hidden");
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        SEARCH_ENTRY_LIMITS.columns_min,
        SEARCH_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("modes" in rec) {
    const modes = rec.modes;
    if (!Array.isArray(modes) || modes.length !== SEARCH_MODE_IDS.length) {
      defects.push("modes-not-three");
    } else {
      modes.forEach((entry, i) => {
        const wantId = SEARCH_MODE_IDS[i];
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
            e.label_zh !== SEARCH_MODE_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "semantic" && e.available === false) {
          defects.push("semantic-entry-unavailable");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              SEARCH_ENTRY_LIMITS.badge_count_min,
              SEARCH_ENTRY_LIMITS.badge_count_max)) {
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
  if ("sellable" in rec && rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  return done();
}

/** 当前默认声明: 语义主入口可用、关键词/混合可用, 国际范围,
 *  国内引擎关, 历史/建议开, 查询上限 256, 结果/历史计数恒 0
 *  起 (示例不冒充真数), 一列. */
export function currentSearchEntryClaim(): SearchEntryClaim {
  return {
    enabled: true,
    primary_mode: "semantic",
    modes: SEARCH_MODE_IDS.map((id) => ({
      id,
      label_zh: SEARCH_MODE_LABELS_ZH[id],
      available: true,
      badge_count: 0,
    })),
    scope: SEARCH_SCOPE,
    domestic_engines: false,
    show_history: true,
    show_suggestions: true,
    query_max_len: 256,
    result_count: 0,
    history_count: 0,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 搜索入口布局: 合法且 enabled 时按列切分可用模式 id 行
 *  (未开通模式不冒充可点); 不合法/disabled 返回空数组. */
export function searchEntryLayout(claim: unknown): string[][] {
  if (!validateSearchEntryClaim(claim).ok) return [];
  const c = claim as SearchEntryClaim;
  if (!c.enabled) return [];
  const usable = c.modes.filter((m) => m.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 搜索入口摘要: 合法启用才出主模式/范围串, 非法/disabled 空串. */
export function searchEntrySummary(claim: unknown): string {
  if (!validateSearchEntryClaim(claim).ok) return "";
  const c = claim as SearchEntryClaim;
  if (!c.enabled) return "";
  return `搜索入口 · ${SEARCH_MODE_LABELS_ZH.semantic}优先 · 国际范围` +
    (c.show_history ? " · 带历史" : "");
}

/** 规划搜索入口: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitSearchEntry(opts: {
  showHistory?: boolean; showSuggestions?: boolean;
  queryMaxLen?: number; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "showHistory", "showSuggestions", "queryMaxLen", "columns",
    "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  for (const k of ["showHistory", "showSuggestions", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: SearchEntryClaim = {
    ...currentSearchEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.showHistory !== undefined
      ? { show_history: opts.showHistory } : {}),
    ...(opts.showSuggestions !== undefined
      ? { show_suggestions: opts.showSuggestions } : {}),
    ...(opts.queryMaxLen !== undefined
      ? { query_max_len: opts.queryMaxLen } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateSearchEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: searchEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? searchEntrySummary(claim)
      : "搜索入口静止（减少动态）",
  };
}
